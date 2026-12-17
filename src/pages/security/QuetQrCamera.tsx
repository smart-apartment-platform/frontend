import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Alert } from '../../components/ui';
import '../../styles/security.css';

/**
 * Mở camera sau (nếu có), đọc QR ~4 lần/giây. Trong một phiên camera, mỗi mã chỉ báo MỘT lần
 * (báo lại khi đọc được mã KHÁC, hoặc sau khi tắt/mở camera) để một lần giơ điện thoại không
 * thành nhiều lượt quét. Bỏ qua khung hình khi `paused` (đang chờ kết quả quét trước).
 * Tắt hẳn camera khi rời component (cùng cách QuetMatPage).
 */
const MAX_WIDTH = 1280;

// BarcodeDetector (Chrome/Edge/Safari mới) đọc QR nhòe/nhỏ tốt hơn hẳn jsQR; không có thì dùng jsQR.
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
const NativeDetector = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;

export function QuetQrCamera({ onCode, paused, direction, resetKey }: { onCode: (code: string) => void; paused: boolean; direction: string; resetKey: number }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastRef = useRef('');
  const onCodeRef = useRef(onCode);
  const pausedRef = useRef(paused);
  const directionRef = useRef(direction);
  useEffect(() => { onCodeRef.current = onCode; pausedRef.current = paused; directionRef.current = direction; });
  // KhachTab tăng resetKey khi một lần quét kết thúc bằng lỗi: cho phép quét lại cùng mã.
  useEffect(() => { lastRef.current = ''; }, [resetKey]);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    let busy = false;
    let native: Detector | null = null;
    try { native = NativeDetector ? new NativeDetector({ formats: ['qr_code'] }) : null; } catch { native = null; }
    lastRef.current = '';

    // [PL2 T07 - Trần Đoàn Khỏe] Tránh gửi lặp mã QR khi camera vẫn nhìn thấy mã.
    const report = (data: string) => {
      // Ví dụ IN:ABC lặp trên nhiều khung hình chỉ được báo một lần. OUT:ABC được tính là lượt khác.
      const key = `${directionRef.current}:${data}`;
      if (key === lastRef.current) return;
      lastRef.current = key;
      // Chuyển mã đọc được cho KhachTab.scan để kiểm tra quyền qua cổng như khi bảo vệ nhập tay.
      onCodeRef.current(data);
    };

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Trình duyệt không cho mở camera (cần localhost hoặc HTTPS). Hãy gõ mã.');
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then(s => {
        if (cancelled) { s.getTracks().forEach(t => t.stop()); return; }
        stream = s;
        if (videoRef.current) { videoRef.current.srcObject = s; void videoRef.current.play(); }
        timer = window.setInterval(() => {
          const video = videoRef.current, canvas = canvasRef.current;
          // busy tránh giải mã hai khung cùng lúc. pausedRef tạm dừng quét khi KhachTab đang kiểm tra mã.
          if (busy || pausedRef.current || !video || !canvas || video.readyState < 2 || !video.videoWidth) return;
          if (native) {
            busy = true;
            native.detect(video)
              .then(codes => { const data = codes.find(c => c.rawValue)?.rawValue; if (data && !cancelled && !pausedRef.current) report(data); })
              .catch(() => { native = null; }) // lỗi detector: chuyển hẳn sang jsQR
              .finally(() => { busy = false; });
            return;
          }
          // Khi dùng jsQR, thu nhỏ khung quá rộng theo cùng tỉ lệ hai chiều để giảm số điểm ảnh cần đọc.
          const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const found = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
          if (found?.data) report(found.data);
        }, 250);
      })
      .catch(() => { if (!cancelled) setError('Không mở được camera. Hãy cấp quyền hoặc gõ mã.'); });

    return () => { cancelled = true; window.clearInterval(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, []);

  if (error) return <div className="mt-2"><Alert tone="warning">{error}</Alert></div>;
  return <div className="mt-2">
    <video ref={videoRef} muted playsInline className="qr-video" />
    <canvas ref={canvasRef} hidden />
  </div>;
}
