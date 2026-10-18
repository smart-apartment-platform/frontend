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
  const activeRef = useRef(active);
  const beepRef = useRef<() => void>(() => undefined);
  activeRef.current = active;
  const [blocked, setBlocked] = useState(false);

  const getCtx = useCallback(() => {
    if (!ctxRef.current) {
      const created = new AudioContext();
      // Người dùng tương tác xong thì context tự chạy: gỡ nút "Bật âm thanh" ngay.
      // Đang kêu còi mà vừa chạy được thì phát ngay, khỏi chờ nhịp 1,5 giây kế tiếp.
      created.onstatechange = () => {
        if (created.state !== 'running') return;
        setBlocked(false);
        if (activeRef.current) beepRef.current();
      };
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

    let recheck: number | undefined;
    const beep = () => {
      if (ctx.state !== 'running') {
        // resume() có thể treo (không resolve, không reject) đến khi có tương tác nên không dựa vào
        // nó. AudioContext mới tạo cũng báo 'suspended' thoáng chốc dù được phép: chỉ coi là bị
        // chặn nếu sau ~300 ms vẫn chưa chạy.
        void ctx.resume().catch(() => undefined);
        window.clearTimeout(recheck);
        recheck = window.setTimeout(() => { if (ctx.state !== 'running') setBlocked(true); }, 300);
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

    beepRef.current = beep;
    beep();
    const timer = window.setInterval(beep, 1500);
    return () => { window.clearInterval(timer); window.clearTimeout(recheck); beepRef.current = () => undefined; };
  }, [active, getCtx]);

  const enable = useCallback(() => {
    const ctx = getCtx();
    void ctx.resume().then(() => setBlocked(ctx.state !== 'running'));
  }, [getCtx]);

  return { blocked, enable };
}
