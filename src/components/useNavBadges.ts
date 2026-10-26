import { useEffect, useState } from 'react';
import { residentPortalApi } from '../api/residentPortal';
import { visitorsApi } from '../api/visitors';
import { phiCuaToiApi } from '../api/phiCuaToi';
import { managerApi } from '../api/manager';
import { emergencyApi } from '../api/emergency';
import { accessApi } from '../api/access';
import { alertsApi } from '../api/alerts';
import { parcelsApi } from '../api/parcels';
import { changeRequestsApi } from '../api/changeRequests';
import { startTicker } from './emergency/pollTicker';

const POLL_MS = 15000;
/** Đợi trang tải dữ liệu chính trước rồi mới đếm, để không cùng lúc chạm giới hạn 10 req/s của gateway. */
const START_DELAY_MS = 1500;
/** Trang vừa xử lý xong việc (vd. đọc hết thông báo) bắn sự kiện này để menu đếm lại ngay. */
export const NAV_BADGES_REFRESH = 'srp:nav-badges-refresh';

type Counter = () => Promise<number>;

function todayRange() {
  const s = new Date(); s.setHours(0, 0, 0, 0);
  const e = new Date(); e.setHours(23, 59, 59, 999);
  return { from: s.toISOString(), to: e.toISOString() };
}

/** Nguồn đếm "việc mới cần làm" theo vai trò, khóa là đường dẫn mục menu. */
function countersFor(roles: string[]): Record<string, Counter> {
  const c: Record<string, Counter> = {};
  if (roles.includes('RESIDENT')) {
    c['/resident/notifications'] = async () => (await residentPortalApi.overview()).unreadNotifications;
    c['/resident/visitors'] = async () => (await visitorsApi.mine())
      .filter(v => v.createdBy === 'BAO_VE' && v.status === 'CHO_DUYET' && !v.expired).length;
    c['/resident/parcels'] = async () => (await parcelsApi.list({ status: ['WAITING'] }, 0, 1)).total;
    c['/phi-cua-toi'] = async () => {
      const [unpaid, overdue] = await Promise.all([
        phiCuaToiApi.danhSach({ status: 'UNPAID', size: 1 }),
        phiCuaToiApi.danhSach({ status: 'OVERDUE', size: 1 }),
      ]);
      return unpaid.page.total + overdue.page.total;
    };
  }
  if (roles.includes('MANAGER')) {
    // Mỗi khu của trang Điều hành giờ là một mục con riêng; nhóm "Vận hành" thu gọn thì cộng lại.
    c['/operations/khach'] = async () => (await visitorsApi.list({ status: 'CHO_DUYET', createdBy: 'CU_DAN' }, 0, 1)).total;
    c['/operations/yeu-cau'] = async () => (await managerApi.requests()).filter(r => r.status === 'NEW').length;
    c['/operations/dat-cho'] = async () => (await managerApi.bookings()).filter(b => b.status === 'PENDING').length;
    c['/operations/doi-thong-tin'] = async () => (await changeRequestsApi.list('PENDING')).length;
  }
  if (roles.includes('SECURITY')) {
    // Cảnh báo cổng chưa xử lý; còn được làm mới ngay khi có bản tin realtime (AlertToasts).
    c['/security/canh-bao'] = async () => (await alertsApi.demMoi()).soLuong;
    c['/security/khach'] = async () =>
      (await visitorsApi.list({ status: 'CHO_DUYET', createdBy: 'BAO_VE', ...todayRange() }, 0, 1)).total;
    // Đơn REQUESTED = cư dân đang xuống lấy, bảo vệ cần chuẩn bị hàng (spec 2026-10-04 mục 6.1).
    c['/security/giao-hang'] = async () => (await parcelsApi.list({ status: ['REQUESTED'] }, 0, 1)).total;
    c['/security/su-co'] = async () => (await accessApi.incidents())
      .filter(i => i.status === 'OPEN' || i.status === 'INVESTIGATING').length;
  }
  if (roles.includes('MANAGER') || roles.includes('SECURITY')) {
    c['/emergencies'] = async () => (await emergencyApi.active()).length;
  }
  return c;
}

/**
 * Số đỏ cạnh mục menu trái. Poll 15 giây (chưa có WebSocket) và đếm lại mỗi khi đổi trang,
 * để vừa xử lý xong một việc quay ra là số giảm ngay. Nguồn nào lỗi thì giữ số cũ của nguồn
 * đó — một API chết không được làm mất số của các mục khác.
 */
export function useNavBadges(roles: string[], pathname: string): Record<string, number> {
  const [badges, setBadges] = useState<Record<string, number>>({});
  const rolesKey = roles.join(',');

  useEffect(() => {
    const counters = countersFor(rolesKey ? rolesKey.split(',') : []);
    const entries = Object.entries(counters);
    if (entries.length === 0) return;
    let alive = true;
    let running = false;
    const load = async () => {
      if (running) return;
      running = true;
      try {
        const results = await Promise.allSettled(entries.map(([, count]) => count()));
        if (!alive) return;
        setBadges(prev => {
          const next = { ...prev };
          results.forEach((r, i) => { if (r.status === 'fulfilled') next[entries[i][0]] = r.value; });
          return next;
        });
      } finally { running = false; }
    };
    const startTimer = window.setTimeout(() => void load(), START_DELAY_MS);
    const stop = startTicker(POLL_MS, () => void load());
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    const onRefresh = () => void load();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(NAV_BADGES_REFRESH, onRefresh);
    return () => { alive = false; window.clearTimeout(startTimer); stop(); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener(NAV_BADGES_REFRESH, onRefresh); };
  }, [rolesKey, pathname]);

  return badges;
}
