import { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { ALERT_LABEL, alertSubject, type SecurityAlert } from '../../api/alerts';
import { REALTIME_ALERT_NEW, REALTIME_ALERT_UPDATE } from '../../realtime/realtime';
import { useRealtime } from '../../realtime/useRealtime';
import { NAV_BADGES_REFRESH } from '../useNavBadges';

const HIEN_MS = 8000;
const TOI_DA = 3;

/**
 * Toast góc phải dưới khi có cảnh báo MỚI (soLan = 1) — lần gộp lặp lại không bật toast nữa
 * để một người lạ đứng trước camera không xả hàng loạt. Mọi bản tin cảnh báo đều yêu cầu
 * menu đếm lại huy hiệu.
 */
export function AlertToasts() {
  const [items, setItems] = useState<SecurityAlert[]>([]);

  const dong = (id: string) => setItems(cur => cur.filter(a => a.id !== id));

  useRealtime(REALTIME_ALERT_NEW, (data) => {
    window.dispatchEvent(new Event(NAV_BADGES_REFRESH));
    const a = data as SecurityAlert;
    if (a.soLan !== 1) return;
    setItems(cur => [a, ...cur.filter(x => x.id !== a.id)].slice(0, TOI_DA));
    window.setTimeout(() => dong(a.id), HIEN_MS);
  });
  useRealtime(REALTIME_ALERT_UPDATE, () => window.dispatchEvent(new Event(NAV_BADGES_REFRESH)));

  // Vùng thông báo luôn gắn để trình đọc màn hình nhận ra khi có toast mới.
  return (
    <div role="status" aria-live="polite" style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 1000, display: 'grid', gap: 8, width: 'min(360px, calc(100vw - 32px))' }}>
      {items.map(a => {
        const mau = a.mucDo === 'CAO' ? 'var(--danger-color)' : 'var(--warning-color)';
        return (
          <div key={a.id} className="glass-panel" style={{ padding: '.75rem .9rem', borderLeft: `4px solid ${mau}`, display: 'flex', gap: '.6rem', alignItems: 'flex-start' }}>
            <ShieldAlert className="w-5 h-5" style={{ color: mau, flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ color: mau }}>{ALERT_LABEL[a.loai]}</b>
              <div style={{ fontSize: '.85rem' }}>{alertSubject(a)}{a.canHo ? ` · ${a.canHo}` : ''}</div>
              <small style={{ color: 'var(--text-muted)' }}>{a.cong ?? 'Không rõ cổng'} · {new Date(a.lanCuoi).toLocaleTimeString('vi-VN')}</small>
            </div>
            <button className="btn-icon" aria-label="Đóng" onClick={() => dong(a.id)}><X className="w-4 h-4" /></button>
          </div>
        );
      })}
    </div>
  );
}
