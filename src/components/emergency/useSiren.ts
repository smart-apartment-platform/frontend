import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Còi hai tông lặp mỗi 1,5 giây khi `active`, tự tạo bằng Web Audio — không cần file âm thanh.
 *
 * Trình duyệt chặn phát âm thanh khi người dùng chưa tương tác với trang (ví dụ bảo vệ F5 rồi
 * để đó). Khi đó AudioContext kẹt ở `suspended`: trả `blocked = true` để banner hiện nút
 * "Bật âm thanh cảnh báo" — `enable()` gọi trong sự kiện click nên được phép `resume()`.
 */
export function useSiren(active: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!active) { setBlocked(false); return; }
    const ctx = ctxRef.current ?? (ctxRef.current = new AudioContext());

    const beep = () => {
      if (ctx.state !== 'running') {
        void ctx.resume().catch(() => undefined).finally(() => setBlocked(ctx.state !== 'running'));
        return;
      }
      setBlocked(false);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.setValueAtTime(660, t + 0.35);
      gain.gain.setValueAtTime(0.12, t);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    };

    beep();
    const timer = window.setInterval(beep, 1500);
    return () => window.clearInterval(timer);
  }, [active]);

  const enable = useCallback(() => {
    const ctx = ctxRef.current ?? (ctxRef.current = new AudioContext());
    void ctx.resume().then(() => setBlocked(false));
  }, []);

  return { blocked, enable };
}
