import { AlertTriangle, ShieldAlert } from 'lucide-react';
import type { BanGiao } from '../../api/patrol';
import { nhanCa } from './tuan';
import { AuthenticatedImage } from '../../components/AuthenticatedImage';
import '../../styles/tuan-tra.css';

const gio = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';

/** Nội dung một biên bản bàn giao (chụp lại lúc giao). */
export function BanGiaoChiTiet({ bg }: { bg: BanGiao }) {
  const n = bg.noiDung;
  const vanDe = n.vanDe ?? [];
  const suCoMo = n.suCoMo ?? [];
  return (
    <div className="stack-sm">
      <div>
        <b>{bg.khuVuc}</b> · {nhanCa(bg.caTruc)} {bg.ngay} · Giao bởi <b>{bg.nguoiGiao}</b> lúc {gio(bg.giaoLuc)}
      </div>
      <div>Tuần tra: <b className="tabular">{n.daKiemTra}/{n.tongDiem}</b> điểm đã kiểm tra</div>
      {bg.ghiChu && <div className="tt-pre">Ghi chú: {bg.ghiChu}</div>}
      {vanDe.length > 0 && (
        <div className="stack-sm">
          <div className="row gap-2 text-warning font-semibold">
            <AlertTriangle className="w-4 h-4" /> {vanDe.length} điểm có vấn đề
          </div>
          {vanDe.map((v, i) => (
            <div key={i} className="row nowrap items-start">
              {v.anhUrl && <AuthenticatedImage src={v.anhUrl} alt={`Ảnh ${v.diem}`} className="tt-thumb-lg" />}
              <span><b>{v.diem}</b>{v.ghiChu ? ` — ${v.ghiChu}` : ''}</span>
            </div>
          ))}
        </div>
      )}
      {suCoMo.length > 0 && (
        <div className="stack-sm">
          <div className="row gap-2 text-danger font-semibold">
            <ShieldAlert className="w-4 h-4" /> {suCoMo.length} sự cố đang mở
          </div>
          {suCoMo.map(s => <div key={s.id} className="text-sm">• {s.tieuDe} ({s.mucDo}) — {s.viTri}</div>)}
        </div>
      )}
      {vanDe.length === 0 && suCoMo.length === 0 && <div className="text-muted">Không có vấn đề hay sự cố đang mở.</div>}
    </div>
  );
}
