import { useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import type { SecurityOutlet } from './shared';
import { useTrongCa } from '../../auth/useTrongCa';
import { NgoaiCaBanner } from '../../components/NgoaiCaBanner';

/**
 * Khung chung của nhóm "Kiểm soát ra vào". Không tự gọi API: mỗi tab tự lấy dữ liệu của
 * mình và nạp lại khi `refreshKey` đổi (nút Làm mới, hoặc mỗi 30 giây khi bật tự cập nhật).
 */
export function SecurityLayout() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [notice, setNotice] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  const { chiXem } = useTrongCa();
  const { pathname } = useLocation();
  useEffect(() => { setNotice(null); }, [pathname]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => { setNotice(null); setRefreshKey(k => k + 1); }, 30_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh]);

  const notify = useCallback<SecurityOutlet['notify']>((text, kind = 'ok') => setNotice(text ? { text, kind } : null), []);
  const context = useMemo<SecurityOutlet>(() => ({ refreshKey, notify, chiXem }), [refreshKey, notify, chiXem]);

  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div><h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '.25rem' }}>Kiểm soát ra vào & sự cố</h1><p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Màn hình làm việc của bảo vệ: kiểm tra người ra vào, lưu nhật ký và xử lý sự cố tại chốt.</p></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '.8rem', flexWrap: 'wrap' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '.4rem', color: 'var(--text-muted)', fontSize: '.8rem', cursor: 'pointer' }}><input type="checkbox" checked={autoRefresh} onChange={event => setAutoRefresh(event.target.checked)} /> Tự cập nhật 30 giây</label>
        <button className="btn btn-secondary" onClick={() => { setNotice(null); setRefreshKey(k => k + 1); }}><RefreshCw className="w-4 h-4" /> Làm mới</button>
      </div>
    </div>
    {chiXem && <NgoaiCaBanner />}
    {notice?.kind === 'ok' && <div style={{ color: 'var(--success-color)', display: 'flex', alignItems: 'center', gap: '.5rem' }}><CheckCircle2 className="w-4 h-4" />{notice.text}</div>}
    {notice?.kind === 'error' && <div role="alert" style={{ color: 'var(--danger-color)' }}>{notice.text}</div>}
    <Outlet context={context} />
  </div>;
}
