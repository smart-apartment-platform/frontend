import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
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

/**
 * Hộp thoại dùng chung. Trước đây mỗi trang tự viết một bản Modal; bản này gom lại và thêm
 * phần còn thiếu: role="dialog", Esc để đóng, khóa cuộn trang nền, đưa focus vào hộp thoại
 * và trả focus về chỗ cũ khi đóng. Trên màn hình hẹp hộp thoại thành bottom sheet (xem CSS).
 */
export function Modal({ title, icon, onClose, children, footer, width = 520, bare }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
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
    return () => { document.body.style.overflow = cuCu; window.removeEventListener('keydown', onKey); truoc?.focus?.(); };
  }, []);

  return createPortal(
    <div className="modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} tabIndex={-1} style={{ maxWidth: width }}>
        {title && (
          <div className="modal-header">
            {icon}
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="btn-icon modal-close" onClick={onClose} aria-label="Đóng"><X className="w-5 h-5" /></button>
          </div>
        )}
        {bare ? children : <div className="modal-body">{children}</div>}
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
