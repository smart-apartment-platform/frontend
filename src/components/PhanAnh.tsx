import { useState } from 'react';
import { Star } from 'lucide-react';
import { AuthenticatedImage } from './AuthenticatedImage';
import { AuthenticatedVideo } from './AuthenticatedVideo';
import type { RequestAttachment, RequestHistoryEntry } from '../api/residentPortal';
import '../styles/cu-dan.css';

const TRANG_THAI: Record<string, string> = { NEW: 'Mới tạo', PROCESSING: 'Đang xử lý', DONE: 'Đã hoàn tất', CANCELLED: 'Đã hủy' };
const VAI_TRO: Record<string, string> = { RESIDENT: 'Cư dân', MANAGER: 'Ban quản lý', ADMIN: 'Quản trị', SECURITY: 'Bảo vệ' };

/** Danh sách ảnh/video đính kèm; video chỉ tải khi bấm để khỏi kéo tới 50 MB mỗi lần mở trang. */
export function DinhKemPhanAnh({ items }: { items: RequestAttachment[] }) {
  const [dangPhat, setDangPhat] = useState<string | null>(null);
  if (!items.length) return null;
  return (
    <div className="row gap-1 mt-2">
      {items.map((a, i) => a.kind === 'IMAGE'
        ? <AuthenticatedImage key={a.url} src={a.url} alt={`Ảnh đính kèm ${i + 1}`} loading="lazy" className="cd-attach-img" />
        : dangPhat === a.url
          ? <AuthenticatedVideo key={a.url} src={a.url} className="cd-attach-video" />
          : <button key={a.url} type="button" className="btn btn-secondary btn-sm" onClick={() => setDangPhat(a.url)}>Phát video {i + 1}</button>)}
    </div>
  );
}

export function DongThoiGianPhanAnh({ history }: { history: RequestHistoryEntry[] }) {
  if (!history.length) return null;
  return (
    <ol className="cd-timeline">
      {history.map((h, i) => (
        <li key={i}>
          <b>{TRANG_THAI[h.status] ?? h.status}</b>
          <span className="text-muted"> · {new Date(h.createdAt).toLocaleString('vi-VN')}{h.actorRole ? ` · ${VAI_TRO[h.actorRole] ?? h.actorRole}` : ''}</span>
          {h.note && <div className="text-secondary">{h.note}</div>}
        </li>
      ))}
    </ol>
  );
}

export function SaoDanhGia({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <span role={onChange ? 'radiogroup' : undefined} aria-label="Đánh giá" className="cd-stars">
      {[1, 2, 3, 4, 5].map(n => {
        const sao = <Star className={`w-4 h-4 cd-star ${n <= value ? 'on' : ''}`} />;
        return onChange
          ? <button key={n} type="button" aria-label={`${n} sao`} role="radio" aria-checked={n === value} onClick={() => onChange(n)}>{sao}</button>
          : <span key={n}>{sao}</span>;
      })}
    </span>
  );
}
