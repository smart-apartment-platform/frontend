import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { m } from 'motion/react';
import { X } from 'lucide-react';

type ModalProps = {
  title?: React.ReactNode;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  /** Nút cuối hộp thoại (Hủy / Lưu…). Bỏ trống thì không vẽ thanh footer. */
  footer?: React.ReactNode;
  width?: number;
  /** true = không bọc children trong .modal-body (tự lo padding và cuộn). */
  bare?: boolean;
};

/** Nhịp chung cho hộp thoại (Modal, confirm): mở nhanh, đóng còn nhanh hơn. */
const EASE_OUT = [0.215, 0.61, 0.355, 1] as const;
const DONG_MS = 140;

/**
 * Hiệu ứng đóng. Nơi gọi tự gỡ Modal (`{open && <Modal …/>}`, 31 chỗ), nên AnimatePresence bên
 * trong không kịp chạy exit; bọc AnimatePresence ở từng nơi gọi thì phải sửa cả 31 chỗ, còn hoãn
 * onClose tới khi chạy xong thì đổi thời điểm cập nhật state của trang (confirm resolve muộn…).
 * Thay vào đó: lúc bị gỡ, chụp một bản sao DOM tĩnh (inert, không bắt chuột) rồi cho nó mờ dần.
 * onClose vẫn chạy ngay như cũ.
 */
function moDanKhiGo(node: HTMLElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ban = node.cloneNode(true) as HTMLElement;
  ban.setAttribute('aria-hidden', 'true');
  ban.setAttribute('inert', '');
  ban.removeAttribute('id');
  ban.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  ban.style.pointerEvents = 'none';
  document.body.appendChild(ban);
  const hop = ban.querySelector<HTMLElement>('.modal');
  hop?.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(6px) scale(.98)' }], { duration: DONG_MS, easing: 'ease-in', fill: 'forwards' });
  ban.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DONG_MS, easing: 'ease-in', fill: 'forwards' }).finished
    .catch(() => undefined).finally(() => ban.remove());
}

/**
 * Hộp thoại dùng chung. Trước đây mỗi trang tự viết một bản Modal; bản này gom lại và thêm
 * phần còn thiếu: role="dialog", Esc để đóng, khóa cuộn trang nền, đưa focus vào hộp thoại
 * và trả focus về chỗ cũ khi đóng. Trên màn hình hẹp hộp thoại thành bottom sheet (xem CSS).
 */
export function Modal({ title, icon, onClose, children, footer, width = 520, bare }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Giữ onClose mới nhất mà không gắn lại listener: trang thường truyền arrow function mới mỗi lần render.
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const truoc = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    const cuCu = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    const dauTien = ref.current?.querySelector<HTMLElement>('[autofocus], input:not([type=hidden]), select, textarea, button:not(.modal-close)');
    (dauTien ?? ref.current)?.focus();
    const overlay = overlayRef.current;
    return () => {
      document.body.style.overflow = cuCu; window.removeEventListener('keydown', onKey); truoc?.focus?.();
      // StrictMode (dev) chạy cleanup giả khi node vẫn còn trong DOM → bỏ qua; chỉ gỡ thật mới mờ dần.
      if (overlay) queueMicrotask(() => { if (!overlay.isConnected) moDanKhiGo(overlay); });
    };
  }, []);

  return createPortal(
    <m.div ref={overlayRef} className="modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
      <m.div ref={ref} className="modal" role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} tabIndex={-1} style={{ maxWidth: width }}
        initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.2, ease: EASE_OUT }}>
        {title && (
          <div className="modal-header">
            {icon}
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="btn-icon modal-close" onClick={onClose} aria-label="Đóng"><X className="w-5 h-5" /></button>
          </div>
        )}
        {bare ? children : <div className="modal-body">{children}</div>}
        {footer && <div className="modal-footer">{footer}</div>}
      </m.div>
    </m.div>,
    document.body,
  );
}
