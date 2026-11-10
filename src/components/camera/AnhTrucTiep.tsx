import { useEffect, useRef, useState } from 'react';
import { VideoOff } from 'lucide-react';
import '../../styles/security.css';
import { phatGo2rtc } from './phatGo2rtc';

const THU_LAI_MS = 3000;
const DUNG_HINH_MS = 5000;

/**
 * Video trực tiếp của một camera RTSP qua go2rtc (plan 2026-10-19 C7): phát fMP4 qua WebSocket
 * + MSE (H.264 chuyển thẳng, không mã hóa lại — xem phatGo2rtc) bằng thẻ <video>, CHỈ khi khung đang nằm trong màn
 * hình và tab trình duyệt đang mở — ra khỏi màn hình là gỡ thẻ, go2rtc đóng kết nối.
 *
 * Trước đây tải `frame.jpeg` mỗi giây nên chỉ được ~1 khung/giây. Mất luồng (camera khởi
 * động lại, go2rtc chưa có luồng) thì hiện "Không có tín hiệu" và tự thử lại sau 3 giây.
 */
/** `height` null: giữ khung 16:9 của `.camera-stage` (khung lớn ở trang Quét mặt). */
export function AnhTrucTiep({ cameraId, height = 180 }: { cameraId: string; height?: number | null }) {
  const khungRef = useRef<HTMLDivElement>(null);
  const [dangHien, setDangHien] = useState(false);
  const [tabMo, setTabMo] = useState(() => !document.hidden);
  const [dangPhat, setDangPhat] = useState(false);
  const [matTinHieu, setMatTinHieu] = useState(false);
  /** Đổi key để gắn lại thẻ <video> = mở kết nối mới tới go2rtc. */
  const [lan, setLan] = useState(0);

  useEffect(() => {
    const el = khungRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setDangHien(true); return; }
    const io = new IntersectionObserver(([e]) => setDangHien(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const doi = () => setTabMo(!document.hidden);
    document.addEventListener('visibilitychange', doi);
    return () => document.removeEventListener('visibilitychange', doi);
  }, []);

  useEffect(() => {
    if (!matTinHieu) return;
    const t = window.setTimeout(() => { setMatTinHieu(false); setLan(n => n + 1); }, THU_LAI_MS);
    return () => window.clearTimeout(t);
  }, [matTinHieu]);

  const phat = dangHien && tabMo && !matTinHieu;
  useEffect(() => { if (!phat) setDangPhat(false); }, [phat]);

  // Camera rớt giữa chừng thì luồng MP4 chỉ ngừng đổ dữ liệu: thẻ <video> đứng ở khung cuối,
  // không báo error/ended. Hình không chạy tiếp quá 5 giây = mất luồng, gắn lại để kết nối mới.
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!phat) return;
    let truoc = -1;
    let dungTu = Date.now();
    const t = window.setInterval(() => {
      const v = videoRef.current;
      if (!v) return;
      if (v.currentTime !== truoc) { truoc = v.currentTime; dungTu = Date.now(); return; }
      if (Date.now() - dungTu > DUNG_HINH_MS) { setDangPhat(false); setMatTinHieu(true); }
    }, 1000);
    return () => window.clearInterval(t);
  }, [phat, lan]);

  // Nối luồng qua WebSocket (không chiếm 6 kết nối HTTP/origin của trình duyệt — xem phatGo2rtc).
  useEffect(() => {
    const v = videoRef.current;
    if (!phat || !v) return;
    return phatGo2rtc(v, cameraId, () => { setDangPhat(false); setMatTinHieu(true); });
  }, [phat, lan, cameraId]);

  return <div ref={khungRef} className={`camera-stage${height == null ? '' : ' live-frame'}`} style={height == null ? undefined : { height }}>
    {phat && <video key={`${cameraId}-${lan}`} ref={videoRef}
      autoPlay muted playsInline aria-label="Video trực tiếp từ camera"
      // React không ghi thuộc tính `muted` ra DOM nên Chrome chặn autoPlay: tự tắt tiếng + play.
      onCanPlay={e => { e.currentTarget.muted = true; void e.currentTarget.play().catch(() => {}); }}
      // Luồng trực tiếp: chậm hơn 1,5 giây thì phát nhanh 15% cho đuổi kịp, dưới 0,6 giây thì về
      // tốc độ thường. KHÔNG tua (currentTime): mỗi lần tua Chrome giải mã lại từ khung gốc,
      // đo được ~3000 lần tua/25 giây — hình đứng một khung mà độ trễ vẫn kẹt 3 giây.
      onTimeUpdate={e => {
        const v = e.currentTarget;
        const tre = (v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0) - v.currentTime;
        if (tre > 1.5) v.playbackRate = 1.15;
        else if (tre < 0.6) v.playbackRate = 1;
      }}
      onPlaying={() => setDangPhat(true)}
      onError={() => { setDangPhat(false); setMatTinHieu(true); }}
      onEnded={() => { setDangPhat(false); setMatTinHieu(true); }} />}
    {!dangPhat && <div className={`camera-overlay ${matTinHieu ? 'is-danger' : ''}`} role="status">
      <VideoOff className="w-6 h-6" />
      {matTinHieu ? 'Không có tín hiệu' : 'Đang kết nối camera...'}
    </div>}
  </div>;
}
