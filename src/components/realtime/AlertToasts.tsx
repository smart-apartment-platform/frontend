import { useLayoutEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { ALERT_LABEL, alertSubject, type SecurityAlert } from '../../api/alerts';
import { REALTIME_ALERT_NEW, REALTIME_ALERT_UPDATE } from '../../realtime/realtime';
import { useRealtime } from '../../realtime/useRealtime';
import { NAV_BADGES_REFRESH } from '../useNavBadges';
import '../../styles/security.css';

const HIEN_MS = 8000;
const TOI_DA = 3;

/**
 * Toast góc phải TRÊN (dưới header, tránh chồng lên toast dùng chung ở góc phải dưới) khi có cảnh báo MỚI (soLan = 1) — lần gộp lặp lại không bật toast nữa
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

  // Banner khẩn cấp đỏ nằm trên header và có nút "Tiếp nhận" ở mép phải — toast phải nằm
  // dưới cả hai, không được che nút đó. Đo lại mỗi khi có toast mới.
  const [top, setTop] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    if (items.length === 0) return;
    const day = Math.max(...['.top-header', '.emergency-stack'].map(sel => document.querySelector(sel)?.getBoundingClientRect().bottom ?? 0));
    setTop(day > 0 ? Math.min(day, window.innerHeight / 2) + 12 : undefined);
  }, [items.length]);

  // Vùng thông báo luôn gắn để trình đọc màn hình nhận ra khi có toast mới.
  return (
    <div className="alert-toasts" role="status" aria-live="polite" style={top ? { top } : undefined}>
      {items.map(a => (
        <div key={a.id} className={`toast ${a.mucDo === 'CAO' ? 'danger' : 'warning'}`}>
          <ShieldAlert className="w-5 h-5" aria-hidden />
          <span>
            <span className="toast-title">{ALERT_LABEL[a.loai]}</span>
            {alertSubject(a)}{a.canHo ? ` · ${a.canHo}` : ''}
            <span className="sec-sub">{a.cong ?? 'Không rõ cổng'} · {new Date(a.lanCuoi).toLocaleTimeString('vi-VN')}</span>
          </span>
          <button type="button" className="btn-icon" aria-label="Đóng cảnh báo" onClick={() => dong(a.id)}><X className="w-4 h-4" /></button>
        </div>
      ))}
    </div>
  );
}
