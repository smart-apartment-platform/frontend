import { useSearchParams } from 'react-router-dom';
import { ImageOff } from 'lucide-react';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { Alert, EmptyState, LoadingState, PageHeader } from '../components/ui';
import '../styles/ho-so.css';

/** Đích của link "Xem ảnh" trong file Excel: ảnh qua gateway cần token nên phải mở trong app. */
export function XemAnhPage() {
  const [params] = useSearchParams();
  const u = params.get('u') ?? '';
  // Chỉ mở ảnh đã tải lên hệ thống — không cho trang này thành công cụ tải URL bất kỳ kèm token.
  const hopLe = /^\/api\/v1\/residence\/files\/[A-Za-z0-9-]+\.(jpe?g|png|webp|heic|heif)$/i.test(u);
  return (
    <div className="fade-in stack">
      <PageHeader title="Xem ảnh" subtitle="Ảnh đính kèm mở từ báo cáo Excel" />
      {hopLe
        ? <div className="xem-anh"><AuthenticatedImage
            src={u}
            alt="Ảnh tuần tra"
            placeholder={<LoadingState label="Đang tải ảnh…" />}
            fallback={<Alert tone="danger" title="Không tải được ảnh">Ảnh có thể đã bị xóa hoặc bạn không có quyền xem.</Alert>}
          /></div>
        : <EmptyState icon={<ImageOff className="w-6 h-6" />} title="Đường dẫn ảnh không hợp lệ" description="Hãy mở lại ảnh bằng link “Xem ảnh” trong file Excel." />}
    </div>
  );
}
