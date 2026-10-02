import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

/**
 * Mở camera sau (nếu có), đọc QR ~4 lần/giây. Gọi onCode MỘT lần cho mỗi mã; cùng mã đọc
 * lại trong 3 giây bị bỏ qua để một lần giơ điện thoại không thành nhiều lượt quét.
 * Tắt hẳn camera khi rời component (cùng cách QuetMatPage).
 */
export function QuetQrCamera({ onCode }: { onCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const onCodeRef = useRef(onCode);
  useEffect(() => { onCodeRef.current = onCode; });
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer = 0;

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Trình duyệt không cho mở camera (cần localhost hoặc HTTPS). Hãy gõ mã.');
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(s => {
        if (cancelled) { s.getTracks().forEach(t => t.stop()); return; }
        stream = s;
        if (videoRef.current) { videoRef.current.srcObject = s; void videoRef.current.play(); }
        timer = window.setInterval(() => {
          const video = videoRef.current, canvas = canvasRef.current;
          if (!video || !canvas || video.readyState < 2) return;
          canvas.width = video.videoWidth; canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(video, 0, 0);
          const found = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
          if (!found?.data) return;
          const now = Date.now();
          if (found.data === lastRef.current.code && now - lastRef.current.at < 3000) return;
          lastRef.current = { code: found.data, at: now };
          onCodeRef.current(found.data);
        }, 250);
      })
      .catch(() => { if (!cancelled) setError('Không mở được camera. Hãy cấp quyền hoặc gõ mã.'); });

    return () => { cancelled = true; window.clearInterval(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, []);

  if (error) return <p role="alert" style={{ color: 'var(--warning-color)', fontSize: '.85rem', marginTop: '.75rem' }}>{error}</p>;
  return <div style={{ marginTop: '.75rem' }}>
    <video ref={videoRef} muted playsInline style={{ width: '100%', maxWidth: 420, borderRadius: 'var(--radius-md)', background: '#000' }} />
    <canvas ref={canvasRef} style={{ display: 'none' }} />
  </div>;
}
