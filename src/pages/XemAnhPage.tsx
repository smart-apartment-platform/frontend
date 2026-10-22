import { useSearchParams } from 'react-router-dom';
import { AuthenticatedImage } from '../components/AuthenticatedImage';

/** Đích của link "Xem ảnh" trong file Excel: ảnh qua gateway cần token nên phải mở trong app. */
export function XemAnhPage() {
  const [params] = useSearchParams();
  const u = params.get('u') ?? '';
  // Chỉ mở ảnh đã tải lên hệ thống — không cho trang này thành công cụ tải URL bất kỳ kèm token.
  const hopLe = /^\/api\/v1\/residence\/files\/[A-Za-z0-9-]+\.(jpe?g|png|webp|heic|heif)$/i.test(u);
  return (
    <div className="fade-in" style={{ display: 'flex', justifyContent: 'center', padding: '1rem' }}>
      {hopLe
        ? <AuthenticatedImage src={u} alt="Ảnh tuần tra" style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 'var(--radius-md)' }} />
        : <p style={{ color: 'var(--text-muted)' }}>Đường dẫn ảnh không hợp lệ.</p>}
    </div>
  );
}
