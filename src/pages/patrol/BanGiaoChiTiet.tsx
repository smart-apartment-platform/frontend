import { AlertTriangle, ShieldAlert } from 'lucide-react';
import type { BanGiao } from '../../api/patrol';
import { nhanCa } from './tuan';
import { AuthenticatedImage } from '../../components/AuthenticatedImage';

const gio = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';

/** Nội dung một biên bản bàn giao (chụp lại lúc giao). */
export function BanGiaoChiTiet({ bg }: { bg: BanGiao }) {
  const n = bg.noiDung;
  const vanDe = n.vanDe ?? [];
  const suCoMo = n.suCoMo ?? [];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '.6rem' }}>
      <div>
        <b>{bg.khuVuc}</b> · {nhanCa(bg.caTruc)} {bg.ngay} · Giao bởi <b>{bg.nguoiGiao}</b> lúc {gio(bg.giaoLuc)}
      </div>
      <div>Tuần tra: <b>{n.daKiemTra}/{n.tongDiem}</b> điểm đã kiểm tra</div>
      {bg.ghiChu && <div style={{ whiteSpace: 'pre-wrap' }}>Ghi chú: {bg.ghiChu}</div>}
      {vanDe.length > 0 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.35rem', color: 'var(--warning-color)' }}>
            <AlertTriangle className="w-4 h-4" /> {vanDe.length} điểm có vấn đề
          </div>
          {vanDe.map((v, i) => (
            <div key={i} style={{ display: 'flex', gap: '.6rem', alignItems: 'flex-start', marginTop: '.35rem' }}>
              {v.anhUrl && <AuthenticatedImage src={v.anhUrl} alt={`Ảnh ${v.diem}`} style={{ width: 80, height: 60, objectFit: 'cover', borderRadius: 4 }} />}
              <span><b>{v.diem}</b>{v.ghiChu ? ` — ${v.ghiChu}` : ''}</span>
            </div>
          ))}
        </div>
      )}
      {suCoMo.length > 0 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.35rem', color: 'var(--danger-color)' }}>
            <ShieldAlert className="w-4 h-4" /> {suCoMo.length} sự cố đang mở
          </div>
          {suCoMo.map(s => <div key={s.id} style={{ marginTop: '.25rem' }}>• {s.tieuDe} ({s.mucDo}) — {s.viTri}</div>)}
        </div>
      )}
      {vanDe.length === 0 && suCoMo.length === 0 && <div style={{ color: 'var(--text-muted)' }}>Không có vấn đề hay sự cố đang mở.</div>}
    </div>
  );
}
