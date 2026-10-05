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
  const resumingRef = useRef(false);
  const [blocked, setBlocked] = useState(false);

  const getCtx = useCallback(() => {
    if (!ctxRef.current) {
      const created = new AudioContext();
      // Người dùng tương tác xong thì context tự chạy: gỡ nút "Bật âm thanh" ngay.
      created.onstatechange = () => { if (created.state === 'running') setBlocked(false); };
      ctxRef.current = created;
    }
    return ctxRef.current;
  }, []);

  // Đóng AudioContext khi hook bị gỡ để không rò tài nguyên âm thanh.
  useEffect(() => () => {
    const ctx = ctxRef.current;
    if (ctx) ctx.onstatechange = null;
    void ctx?.close().catch(() => undefined);
    ctxRef.current = null;
  }, []);

  useEffect(() => {
    if (!active) { setBlocked(false); return; }
    const ctx = getCtx();

    const beep = () => {
      if (ctx.state !== 'running') {
        // resume() bị treo (không resolve, không reject) đến khi có tương tác nên không dựa vào nó
        // để biết bị chặn; cờ resumingRef tránh chồng thêm một resume treo mỗi 1,5 giây.
        setBlocked(true);
        if (!resumingRef.current) {
          resumingRef.current = true;
          void ctx.resume().catch(() => undefined).finally(() => { resumingRef.current = false; });
        }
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
  }, [active, getCtx]);

  const enable = useCallback(() => {
    const ctx = getCtx();
    void ctx.resume().then(() => setBlocked(ctx.state !== 'running'));
  }, [getCtx]);

  return { blocked, enable };
}
