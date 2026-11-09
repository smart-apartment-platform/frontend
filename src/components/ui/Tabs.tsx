import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';

export type TabItem<T extends string> = { id: T; label: React.ReactNode };

type TabsProps<T extends string> = {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Lớp thêm cho thanh tab (vd. `m-0`, `tt-tabs`). */
  className?: string;
  'aria-label'?: string;
};

/**
 * Thanh tab dùng chung, kiểu animate-ui Tabs: gạch chân trượt sang tab vừa chọn.
 * Markup giữ nguyên lớp cũ (div.tabs[role=tablist] > button.tab[role=tab]) nên CSS riêng của
 * từng trang vẫn áp dụng. Gạch chân đo vị trí tab bằng offsetLeft/offsetWidth và trượt bằng
 * `x`/`width` thay vì layoutId: layoutId cần gói domMax (nặng hơn ~50KB chưa nén) và dễ lệch
 * trong thanh cuộn ngang `.tabs { overflow-x: auto }`.
 */
export function Tabs<T extends string>({ items, value, onChange, className = '', 'aria-label': ariaLabel }: TabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const [vach, setVach] = useState<{ x: number; w: number } | null>(null);
  const giam = useReducedMotion();

  const doRef = useRef(() => {});
  doRef.current = () => {
    const el = listRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!el) { setVach(null); return; }
    const x = el.offsetLeft, w = el.offsetWidth;
    setVach(p => (p && p.x === x && p.w === w ? p : { x, w }));
  };
  // Nhãn tab đổi độ rộng (vd. số đếm tải xong) → đo lại sau mỗi lần render; setVach bỏ qua nếu không đổi.
  useLayoutEffect(() => doRef.current());
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const ro = new ResizeObserver(() => doRef.current());
    ro.observe(list);
    void document.fonts?.ready.then(() => doRef.current());
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={listRef} className={`tabs tabs-animated ${className}`} role="tablist" aria-label={ariaLabel}>
      {items.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id}
          className={`tab ${value === t.id ? 'active' : ''}`} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
      {vach && (
        <m.span className="tabs-indicator" aria-hidden="true" initial={false}
          animate={{ x: vach.x, width: vach.w }}
          transition={giam ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 38 }} />
      )}
    </div>
  );
}
