import { useState } from 'react';
import { Star } from 'lucide-react';
import { AuthenticatedImage } from './AuthenticatedImage';
import { AuthenticatedVideo } from './AuthenticatedVideo';
import type { RequestAttachment, RequestHistoryEntry } from '../api/residentPortal';

const TRANG_THAI: Record<string, string> = { NEW: 'Mới tạo', PROCESSING: 'Đang xử lý', DONE: 'Đã hoàn tất', CANCELLED: 'Đã hủy' };
const VAI_TRO: Record<string, string> = { RESIDENT: 'Cư dân', MANAGER: 'Ban quản lý', ADMIN: 'Quản trị' };

/** Danh sách ảnh/video đính kèm; video chỉ tải khi bấm để khỏi kéo tới 50 MB mỗi lần mở trang. */
export function DinhKemPhanAnh({ items }: { items: RequestAttachment[] }) {
  const [dangPhat, setDangPhat] = useState<string | null>(null);
  if (!items.length) return null;
  return (
    <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginTop: '.5rem' }}>
      {items.map((a, i) => a.kind === 'IMAGE'
        ? <AuthenticatedImage key={a.url} src={a.url} alt={`Ảnh đính kèm ${i + 1}`} loading="lazy" style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 'var(--radius-md)' }} />
        : dangPhat === a.url
          ? <AuthenticatedVideo key={a.url} src={a.url} style={{ maxWidth: 260, maxHeight: 180, borderRadius: 'var(--radius-md)' }} />
          : <button key={a.url} type="button" className="btn btn-secondary" onClick={() => setDangPhat(a.url)}>Phát video {i + 1}</button>)}
    </div>
  );
}

export function DongThoiGianPhanAnh({ history }: { history: RequestHistoryEntry[] }) {
  if (!history.length) return null;
  return (
    <ol style={{ listStyle: 'none', margin: '.5rem 0 0', padding: '0 0 0 .75rem', borderLeft: '2px solid var(--surface-border)', display: 'grid', gap: '.4rem' }}>
      {history.map((h, i) => (
        <li key={i} style={{ fontSize: '.8rem' }}>
          <b>{TRANG_THAI[h.status] ?? h.status}</b>
          <span style={{ color: 'var(--text-muted)' }}> · {new Date(h.createdAt).toLocaleString('vi-VN')}{h.actorRole ? ` · ${VAI_TRO[h.actorRole] ?? h.actorRole}` : ''}</span>
          {h.note && <div style={{ color: 'var(--text-secondary)' }}>{h.note}</div>}
        </li>
      ))}
    </ol>
  );
}

export function SaoDanhGia({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <span role={onChange ? 'radiogroup' : undefined} aria-label="Đánh giá" style={{ display: 'inline-flex', gap: '.15rem' }}>
      {[1, 2, 3, 4, 5].map(n => {
        const sao = <Star className="w-4 h-4" style={{ color: n <= value ? 'var(--warning-color)' : 'var(--text-muted)', fill: n <= value ? 'var(--warning-color)' : 'none' }} />;
        return onChange
          ? <button key={n} type="button" aria-label={`${n} sao`} onClick={() => onChange(n)} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>{sao}</button>
          : <span key={n}>{sao}</span>;
      })}
    </span>
  );
}
