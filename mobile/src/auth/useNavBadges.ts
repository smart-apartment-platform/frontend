import { useEffect, useState } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import { residentPortalApi } from '../api/residentPortal';
import { visitorsApi } from '../api/visitors';
import { phiCuaToiApi } from '../api/phiCuaToi';
import { managerApi } from '../api/manager';
import { emergencyApi } from '../api/emergency';
import { accessApi } from '../api/access';
import { alertsApi } from '../api/alerts';
import { parcelsApi } from '../api/parcels';
import { changeRequestsApi } from '../api/changeRequests';

const POLL_MS = 15_000;
const START_DELAY_MS = 1_500;
/** Sự kiện nội bộ để badge cập nhật ngay sau khi một màn xử lý xong việc. */
export const NAV_BADGES_REFRESH = 'srp:nav-badges-refresh';

export function emitNavBadgesRefresh() {
  DeviceEventEmitter.emit(NAV_BADGES_REFRESH);
}

function todayRange() {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date();
  to.setHours(23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

type Counter = () => Promise<number>;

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
    c['/operations/khach'] = async () => (await visitorsApi.list({ status: 'CHO_DUYET', createdBy: 'CU_DAN' }, 0, 1)).total;
    c['/operations/yeu-cau'] = async () => (await managerApi.requests()).filter(r => r.status === 'NEW').length;
    c['/operations/dat-cho'] = async () => (await managerApi.bookings()).filter(b => b.status === 'PENDING').length;
    c['/operations/doi-thong-tin'] = async () => (await changeRequestsApi.list('PENDING')).length;
  }
  if (roles.includes('SECURITY')) {
    c['/security/canh-bao'] = async () => (await alertsApi.demMoi()).soLuong;
    c['/security/khach'] = async () =>
      (await visitorsApi.list({ status: 'CHO_DUYET', createdBy: 'BAO_VE', ...todayRange() }, 0, 1)).total;
    c['/security/giao-hang'] = async () => (await parcelsApi.list({ status: ['REQUESTED'] }, 0, 1)).total;
    c['/security/su-co'] = async () => (await accessApi.incidents())
      .filter(i => i.status === 'OPEN' || i.status === 'INVESTIGATING').length;
  }
  if (roles.includes('MANAGER') || roles.includes('SECURITY')) {
    c['/emergencies'] = async () => (await emergencyApi.active()).length;
  }
  return c;
}

/** Bộ đếm việc cần xử lý trên menu mobile; nguồn duy nhất là API backend thật. */
export function useNavBadges(roles: string[]): Record<string, number> {
  const [badges, setBadges] = useState<Record<string, number>>({});
  const rolesKey = roles.join(',');

  useEffect(() => {
    const entries = Object.entries(countersFor(rolesKey ? rolesKey.split(',') : []));
    if (!entries.length) return;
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
          results.forEach((result, index) => {
            // API lỗi không được xóa số cũ của mục khác, giống web.
            if (result.status === 'fulfilled') next[entries[index][0]] = result.value;
          });
          return next;
        });
      } finally {
        running = false;
      }
    };
    const refreshSubscription = DeviceEventEmitter.addListener(NAV_BADGES_REFRESH, () => void load());
    const appStateSubscription = AppState.addEventListener('change', state => {
      if (state === 'active') void load();
    });
    const timer = setTimeout(() => void load(), START_DELAY_MS);
    const interval = setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      refreshSubscription.remove();
      appStateSubscription.remove();
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [rolesKey]);

  return badges;
}
