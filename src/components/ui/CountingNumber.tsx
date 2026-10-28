import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { dinhDang, type DinhDang } from './countingFormat';

/**
 * Số đếm dần tới giá trị mới (kiểu animate-ui CountingNumber), giữ nguyên định dạng gốc.
 * React vẫn render chuỗi gốc; hiệu ứng chỉ sửa nodeValue của chính text node đó từng khung hình
 * (không re-render) và luôn trả về đúng chuỗi gốc khi xong. Đổi giá trị thì đếm tiếp từ số đang hiện.
 */
/** `value` nên được useMemo theo giá trị gốc (xem StatCard) để effect chỉ chạy khi số đổi. */
export function CountingNumber({ value, text }: { value: DinhDang; text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const truocDo = useRef(0);
  const giam = useReducedMotion();

  useEffect(() => {
    const node = ref.current?.firstChild;
    const tu = truocDo.current;
    if (!node || giam || tu === value.so) { truocDo.current = value.so; if (node) node.nodeValue = text; return; }
    // rAF tự viết thay cho animate() của motion: animate() kéo thêm ~6KB gzip chỉ để đếm số.
    const bd = performance.now(), MS = 600;
    let raf = requestAnimationFrame(function buoc(now) {
      const p = Math.min((now - bd) / MS, 1), e = 1 - (1 - p) ** 3; // easeOutCubic
      const v = tu + (value.so - tu) * e;
      truocDo.current = v;
      if (p < 1) { node.nodeValue = dinhDang(v, value); raf = requestAnimationFrame(buoc); }
      else { truocDo.current = value.so; node.nodeValue = text; }
    });
    return () => cancelAnimationFrame(raf);
  }, [value, text, giam]);

  return <span ref={ref}>{text}</span>;
}
