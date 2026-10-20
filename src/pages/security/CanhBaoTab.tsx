import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { ALERT_LABEL, alertSubject, alertsApi, type SecurityAlert } from '../../api/alerts';
import { REALTIME_ALERT_NEW, REALTIME_ALERT_UPDATE } from '../../realtime/realtime';
import { useRealtime } from '../../realtime/useRealtime';
import { NAV_BADGES_REFRESH } from '../../components/useNavBadges';
import { errorText, h2Style, panelStyle, timeText, useSecurityOutlet } from './shared';

/**
 * Cảnh báo máy sinh tại cổng (spec 2026-10-06 mục 8). Danh sách MOI cập nhật tại chỗ theo
 * bản tin realtime; nối lại WebSocket hoặc bấm Làm mới thì tải lại toàn bộ.
 */
export function CanhBaoTab() {
  const { refreshKey, notify, chiXem } = useSecurityOutlet();
  const [items, setItems] = useState<SecurityAlert[]>([]);
  const [ghiChu, setGhiChu] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setItems(await alertsApi.list('MOI')); }
    catch (err) { notify(errorText(err), 'error'); }
  }, [notify]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey
  useEffect(() => { void load(); }, [refreshKey]);

  useRealtime(REALTIME_ALERT_NEW, (data) => {
    const a = data as SecurityAlert;
    setItems(cur => [a, ...cur.filter(x => x.id !== a.id)]);
  }, () => void load());
  useRealtime(REALTIME_ALERT_UPDATE, (data) => {
    const a = data as SecurityAlert;
    if (a.trangThai !== 'MOI') setItems(cur => cur.filter(x => x.id !== a.id));
  });

  async function chot(a: SecurityAlert, cach: 'xuLy' | 'chuyenSuCo') {
    setBusy(a.id);
    try {
      await (cach === 'xuLy' ? alertsApi.xuLy(a.id, ghiChu[a.id] ?? '') : alertsApi.chuyenSuCo(a.id, ghiChu[a.id] ?? ''));
      setItems(cur => cur.filter(x => x.id !== a.id));
      window.dispatchEvent(new Event(NAV_BADGES_REFRESH));
      notify(cach === 'xuLy' ? 'Đã đánh dấu xử lý cảnh báo.' : 'Đã chuyển cảnh báo thành sự cố.');
    } catch (err) {
      notify(errorText(err), 'error');
      void load();
    } finally { setBusy(null); }
  }

  return <section className="glass-panel" style={panelStyle}>
    <h2 style={h2Style}><ShieldAlert className="w-4 h-4" style={{ color: 'var(--danger-color)' }} /> Cảnh báo chưa xử lý</h2>
    <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', marginBottom: '1rem' }}>Hệ thống tự sinh khi từ chối ở cổng: người lạ, xe chưa đăng ký, không đủ quyền. Lặp lại trong 60 giây được gộp thành một dòng.</p>
    {items.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Không có cảnh báo mới.</p>}
    <div style={{ display: 'grid', gap: '.75rem' }}>
      {items.map(a => {
        const mau = a.mucDo === 'CAO' ? 'var(--danger-color)' : 'var(--warning-color)';
        return <div key={a.id} style={{ borderLeft: `4px solid ${mau}`, padding: '.7rem .9rem', background: 'var(--surface-color)', borderRadius: 8, display: 'grid', gap: '.45rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', flexWrap: 'wrap' }}>
            <b style={{ color: mau }}>{ALERT_LABEL[a.loai]}{a.soLan > 1 ? ` · ${a.soLan} lần` : ''}</b>
            <small style={{ color: 'var(--text-muted)' }}>{a.cong ?? 'Không rõ cổng'} · {timeText(a.lanCuoi)}</small>
          </div>
          <div style={{ fontSize: '.875rem' }}>{alertSubject(a)}{a.canHo ? ` · ${a.canHo}` : ''} — {a.moTa}</div>
          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
            <input className="form-input" style={{ flex: '1 1 200px' }} placeholder="Ghi chú (không bắt buộc)" value={ghiChu[a.id] ?? ''} onChange={e => setGhiChu(g => ({ ...g, [a.id]: e.target.value }))} />
            <button className="btn btn-secondary" disabled={busy === a.id || chiXem} onClick={() => void chot(a, 'xuLy')}>Đã xử lý</button>
            <button className="btn btn-secondary" disabled={busy === a.id || chiXem} onClick={() => void chot(a, 'chuyenSuCo')}>Chuyển thành sự cố</button>
          </div>
        </div>;
      })}
    </div>
  </section>;
}
