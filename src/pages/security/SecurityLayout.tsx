import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { Alert, PageHeader, useToast } from '../../components/ui';
import type { SecurityOutlet } from './shared';
import { useTrongCa } from '../../auth/useTrongCa';
import { useQuyen } from '../../auth/useQuyen';
import type { MaQuyen } from '../../auth/quyen';
import { NgoaiCaBanner } from '../../components/NgoaiCaBanner';
import '../../styles/security.css';

/** Quyền thao tác của từng tab — ban quản lý có một trong số đó thì tab không còn là "chỉ xem". */
const QUYEN_TAB: Record<string, MaQuyen[]> = {
  'canh-bao': ['INCIDENT_HANDLE'],
  'su-co': ['INCIDENT_HANDLE'],
  cua: ['DOOR_CONTROL', 'CAMERA_MANAGE'],
  'giao-hang': ['PARCEL_HANDLE'],
};

/**
 * Khung chung của nhóm "Kiểm soát ra vào". Không tự gọi API: mỗi tab tự lấy dữ liệu của
 * mình và nạp lại khi `refreshKey` đổi (nút Làm mới, hoặc mỗi 30 giây khi bật tự cập nhật).
 * Thông điệp của các tab (`notify`) hiện bằng toast dùng chung.
 */
export function SecurityLayout() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const toast = useToast();
  // Tab Giao hàng/Khách poll 5 giây: mất mạng thì cùng một lỗi lặp lại — lỗi trùng chỉ hiện lại sau 10 giây.
  const lastRef = useRef({ text: '', at: 0 });

  // [PL2 T13 - Trần Đoàn Khỏe] Chia sẻ thông tin ca trực và chế độ chỉ xem giữa các tab.
  const { chiXem, banQuanLy, ngoaiCa } = useTrongCa();
  const { co } = useQuyen();
  const tab = useLocation().pathname.split('/')[2] ?? '';
  // Kiểm tra quyền theo tab đang mở để quyết định có hiện thông báo chỉ xem cho Ban quản lý hay không.
  const quanLyChiXem = banQuanLy && !(QUYEN_TAB[tab] ?? []).some(co);

  useEffect(() => {
    if (!autoRefresh) return;
    // Khi bật tự làm mới, tăng refreshKey mỗi 30 giây để tab đang mở tải lại dữ liệu.
    const timer = window.setInterval(() => setRefreshKey(k => k + 1), 30_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh]);

  const notify = useCallback<SecurityOutlet['notify']>((text, kind = 'ok') => {
    if (!text) return;
    if (kind !== 'error') { toast.success(text); return; }
    const now = Date.now();
    // Gộp các lỗi giống nhau trong 10 giây để tránh hiện liên tục khi nhiều yêu cầu cùng thất bại.
    if (lastRef.current.text === text && now - lastRef.current.at < 10_000) return;
    lastRef.current = { text, at: now };
    toast.error(text);
  }, [toast]);
  // Các tab con đọc thông tin ca trực và hàm thông báo qua Outlet để dùng chung trong khu vực bảo vệ.
  const context = useMemo<SecurityOutlet>(() => ({ refreshKey, notify, chiXem, ngoaiCa }), [refreshKey, notify, chiXem, ngoaiCa]);

  return <div className="fade-in stack-lg">
    <PageHeader
      icon={<ShieldCheck className="w-5 h-5" />}
      title={banQuanLy ? 'An ninh & ra vào' : 'Kiểm soát ra vào & sự cố'}
      subtitle={banQuanLy
        ? 'Theo dõi cảnh báo AI tại cổng, sự cố an ninh và lịch sử ra vào.'
        : 'Kiểm tra người ra vào, lưu nhật ký và xử lý sự cố tại chốt.'}
      actions={<>
        <label className="row sec-tight text-sm text-muted">
          <input type="checkbox" checked={autoRefresh} onChange={event => setAutoRefresh(event.target.checked)} /> Tự cập nhật 30 giây
        </label>
        <button className="btn btn-secondary" onClick={() => setRefreshKey(k => k + 1)}><RefreshCw className="w-4 h-4" /> Làm mới</button>
      </>}
    />
    {quanLyChiXem
      ? <Alert tone="info" title="Chế độ xem của ban quản lý">Cảnh báo, sự cố và lịch sử ra vào hiển thị để theo dõi; việc xử lý do bảo vệ tại chốt thực hiện.</Alert>
      : ngoaiCa && <NgoaiCaBanner />}
    <Outlet context={context} />
  </div>;
}
