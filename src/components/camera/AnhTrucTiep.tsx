import { useEffect, useRef, useState } from 'react';
import { VideoOff } from 'lucide-react';

const CHU_KY_MS = 1000;

/**
 * Ảnh trực tiếp của một camera RTSP qua go2rtc (plan 2026-10-19 C7): tải `frame.jpeg`
 * mỗi giây, CHỈ khi khung đang nằm trong màn hình và tab trình duyệt đang mở.
 *
 * Tải bằng fetch rồi gắn object URL thay vì đổi thẳng `src` của <img>: khung mới chỉ thay
 * khung cũ khi đã tải xong, nên không nháy trắng; lỗi thì giữ thông báo "Không có tín hiệu"
 * và vẫn thử lại ở chu kỳ sau (camera có thể vừa khởi động lại).
 */
export function AnhTrucTiep({ cameraId, height = 180 }: { cameraId: string; height?: number }) {
  const khungRef = useRef<HTMLDivElement>(null);
  const [dangHien, setDangHien] = useState(false);
  const [anh, setAnh] = useState<string | null>(null);
  const [matTinHieu, setMatTinHieu] = useState(false);

  useEffect(() => {
    const el = khungRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setDangHien(true); return; }
    const io = new IntersectionObserver(([e]) => setDangHien(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!dangHien) return;
    let huy = false;
    let timer: number | undefined;
    let ctrl: AbortController | null = null;

    const hen = () => { if (!huy) timer = window.setTimeout(tai, CHU_KY_MS); };
    async function tai() {
      if (document.hidden) { hen(); return; }
      ctrl = new AbortController();
      try {
        const res = await fetch(`/go2rtc/api/frame.jpeg?src=${encodeURIComponent(cameraId)}&t=${Date.now()}`, { signal: ctrl.signal, cache: 'no-store' });
        // Proxy thiếu hoặc go2rtc chưa có luồng có thể trả trang HTML / lỗi — chỉ nhận ảnh thật.
        if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('image/')) throw new Error('khong co anh');
        const url = URL.createObjectURL(await res.blob());
        if (huy) { URL.revokeObjectURL(url); return; }
        setAnh(cu => { if (cu) URL.revokeObjectURL(cu); return url; });
        setMatTinHieu(false);
      } catch {
        if (huy) return;
        setMatTinHieu(true);
      }
      hen();
    }
    void tai();
    return () => { huy = true; window.clearTimeout(timer); ctrl?.abort(); };
  }, [dangHien, cameraId]);

  // Thu hồi object URL cuối cùng khi gỡ component.
  const anhRef = useRef(anh);
  anhRef.current = anh;
  useEffect(() => () => { if (anhRef.current) URL.revokeObjectURL(anhRef.current); }, []);

  return <div ref={khungRef} style={{ position: 'relative', height, borderRadius: 'var(--radius-md)', overflow: 'hidden', background: '#0b0f14', border: '1px solid var(--surface-border)' }}>
    {anh && !matTinHieu && <img src={anh} alt="Ảnh trực tiếp từ camera" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />}
    {(matTinHieu || !anh) && <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '.35rem', color: matTinHieu ? 'var(--danger-color)' : 'var(--text-muted)', fontSize: '.8rem' }}>
      <VideoOff className="w-6 h-6" />
      {matTinHieu ? 'Không có tín hiệu' : 'Đang tải ảnh...'}
    </div>}
  </div>;
}
