import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';

const CHON = '.btn-icon[aria-label], [data-tooltip]';
const TRE_MS = 400;     // hover: chờ chút rồi mới hiện (title gốc của trình duyệt chờ ~1s)
const AM_MAY_MS = 300;  // vừa tắt tooltip trong 300ms thì tooltip kế hiện ngay (warm-up kiểu animate-ui)
const LE = 6;           // khoảng cách tới nút
const MEP = 4;          // chừa mép màn hình

type Dang = { el: HTMLElement; text: string; id: number };

function noiDung(el: HTMLElement) {
  // title (nếu có) thường là nhãn ngắn dành cho mắt; aria-label có thể dài hơn ("Xóa tài khoản abc").
  return (el.dataset.tooltip || el.getAttribute('title') || el.getAttribute('aria-label') || '').trim();
}

/**
 * Gắn một lần ở gốc app. Lắng nghe ủy quyền (delegated) trên document: rê chuột hoặc focus bằng
 * bàn phím vào `.btn-icon[aria-label]` hay `[data-tooltip="…"]` thì hiện tooltip có hiệu ứng
 * (kiểu animate-ui Tooltip: phóng nhẹ + mờ dần), canh giữa phía trên, tràn mép thì lật xuống dưới.
 * Phần tử có `title` thì tạm cất title sang data-tooltip-title lúc đang hiện để không ra hai tooltip.
 * Chạm (touch) không hiện.
 */
export function TooltipLayer() {
  const [dang, setDang] = useState<Dang | null>(null);
  const [viTri, setViTri] = useState<{ x: number; y: number; duoi: boolean } | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let hen = 0, tatLuc = 0, dem = 0;
    let hienTai: HTMLElement | null = null;

    const traTitle = (el: HTMLElement) => {
      const t = el.getAttribute('data-tooltip-title');
      if (t !== null) { el.setAttribute('title', t); el.removeAttribute('data-tooltip-title'); }
    };
    const an = () => {
      window.clearTimeout(hen);
      if (hienTai) { traTitle(hienTai); hienTai = null; tatLuc = Date.now(); }
      setDang(null);
    };
    const hien = (el: HTMLElement, ngay: boolean) => {
      if (el === hienTai) return;
      an();
      const text = noiDung(el);
      if (!text) return;
      hienTai = el;
      const t = el.getAttribute('title');
      if (t !== null) { el.setAttribute('data-tooltip-title', t); el.removeAttribute('title'); }
      const mo = () => { if (hienTai === el && el.isConnected) setDang({ el, text, id: ++dem }); };
      if (ngay || Date.now() - tatLuc < AM_MAY_MS) mo(); else hen = window.setTimeout(mo, TRE_MS);
    };
    const tim = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>(CHON) : null);

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const el = tim(e.target);
      if (el) hien(el, false); else if (hienTai) an();
    };
    const onOut = (e: PointerEvent) => { if (hienTai && !hienTai.contains(e.relatedTarget as Node | null)) an(); };
    const onFocusIn = (e: FocusEvent) => {
      const el = tim(e.target);
      // Chỉ focus bằng bàn phím; focus do bấm chuột đã có hover lo.
      if (el && el === e.target && el.matches(':focus-visible')) hien(el, true);
    };
    const onFocusOut = (e: FocusEvent) => { if (hienTai && e.target === hienTai) an(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && hienTai) an(); };

    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('pointerdown', an, true);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', an, true);
    window.addEventListener('blur', an);
    return () => {
      an();
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('pointerdown', an, true);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', an, true);
      window.removeEventListener('blur', an);
    };
  }, []);

  // Đo sau khi vẽ (chưa paint) để biết kích thước tooltip rồi canh: giữa phía trên, lật xuống nếu chạm mép trên, kẹp hai bên.
  useLayoutEffect(() => {
    const tip = tipRef.current;
    // Lúc tắt giữ nguyên vị trí cũ để tooltip mờ đi tại chỗ.
    if (!dang || !tip) return;
    const r = dang.el.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const duoi = r.top - h - LE < MEP;
    const y = duoi ? Math.min(r.bottom + LE, window.innerHeight - h - MEP) : r.top - h - LE;
    const x = Math.min(Math.max(r.left + r.width / 2 - w / 2, MEP), window.innerWidth - w - MEP);
    setViTri({ x: Math.round(x), y: Math.round(y), duoi });
  }, [dang]);

  return createPortal(
    <AnimatePresence>
      {dang && (
        <m.div key={dang.id} ref={tipRef} className="ui-tooltip" role="tooltip"
          style={{ left: viTri?.x ?? 0, top: viTri?.y ?? 0, visibility: viTri ? 'visible' : 'hidden', transformOrigin: viTri?.duoi ? 'top center' : 'bottom center' }}
          initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.1 } }}
          transition={{ type: 'spring', stiffness: 500, damping: 32, opacity: { duration: 0.12 } }}>
          {dang.text}
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
