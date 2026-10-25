import { CheckCircle2, Sun, XCircle } from 'lucide-react';
import { NGUONG_DO_SANG } from '../api/faces';
import { Alert } from './ui';
import { laSo, moTaKhoangCachYaw, soTho, type AnhChup, type Buoc, type PhanHoiChup } from './khuonMatBuoc';

/* Khối hiển thị con của DangKyKhuonMat — chỉ nhận dữ liệu qua props, không giữ logic camera/chụp. */

/** Thanh độ sáng đo tại chỗ — hiện TRƯỚC khi bấm chụp, không phải sau khi gửi. */
export function ThanhDoSang({ doSang, quaToi }: { doSang: number | null; quaToi: boolean }) {
  return (
    <div className="stack-sm">
      <div>
        <div className="fk-meter-head">
          <span className="row gap-1 text-secondary"><Sun className="w-4 h-4" /> Độ sáng vùng giữa khung hình</span>
          <span className={`font-semibold tabular ${quaToi ? 'text-danger' : 'text-success'}`}>
            {doSang === null ? '—' : doSang.toFixed(2)} <span className="text-muted font-medium">/ ngưỡng {NGUONG_DO_SANG}</span>
          </span>
        </div>
        <div className="fk-meter" role="meter" aria-label="Độ sáng" aria-valuemin={0} aria-valuemax={1} aria-valuenow={doSang ?? 0}>
          <div className={`fk-meter-fill ${quaToi ? 'dark' : ''}`} style={{ width: `${Math.min(100, (doSang ?? 0) * 100)}%` }} />
          {/* Vạch ngưỡng: nhìn là biết còn thiếu bao nhiêu */}
          <div className="fk-meter-mark" style={{ left: `${NGUONG_DO_SANG * 100}%` }} />
        </div>
      </div>
      {quaToi && <Alert tone="warning">Quá tối — bật thêm đèn hoặc quay về phía nguồn sáng.</Alert>}
    </div>
  );
}

/** Kết quả soi thử tấm vừa chụp. */
export function KetQuaSoiThu({ phanHoi, yawChinhDien }: { phanHoi: PhanHoiChup; yawChinhDien: number | null }) {
  return (
    <div className="fade-in">
      <Alert tone={phanHoi.dat ? 'success' : 'danger'}>
        <div className="font-semibold">{phanHoi.thongBao}</div>
        {/* Còn cách mốc bao xa: người dùng nhìn số nhích dần là biết phải quay thêm bao nhiêu */}
        {!phanHoi.dat && laSo(phanHoi.yaw) && (
          <p className="fk-raw">{moTaKhoangCachYaw(phanHoi.goc, phanHoi.yaw, yawChinhDien)}</p>
        )}
        {/* Số thô để hiệu chỉnh ngưỡng góc — ngưỡng hiện còn là tạm, đừng ẩn đi */}
        <p className="fk-raw">
          yaw {soTho(phanHoi.yaw)} · angle {phanHoi.angle ?? '—'} · brightness {soTho(phanHoi.brightness)} · quality {soTho(phanHoi.quality)}
        </p>
      </Alert>
    </div>
  );
}

/** Một dòng bước chụp: bấm vào để chụp lại bước đó, nút X để xóa ảnh của bước. */
export function BuocChup({ buoc, so, anh, dangLam, lyDo, onChon, onXoa }: {
  buoc: Buoc; so: number; anh: AnhChup | null; dangLam: boolean; lyDo?: string;
  onChon: () => void; onXoa: () => void;
}) {
  const IconGoc = buoc.Icon;
  return (
    <div className="fk-step-wrap">
      <button
        type="button"
        className={`fk-step ${dangLam ? 'current' : ''} ${lyDo ? 'rejected' : ''}`}
        aria-current={dangLam ? 'step' : undefined}
        onClick={onChon}
      >
        {anh ? (
          <img src={anh.url} alt={`Ảnh góc ${buoc.nhan}`} className={`fk-thumb ${lyDo ? 'rejected' : ''}`} />
        ) : (
          <span className="fk-thumb-empty"><IconGoc className="w-6 h-6" /></span>
        )}
        <span className="flex-1">
          <span className="fk-step-title">Bước {so} · {buoc.nhan}</span>
          <span className="fk-step-sub">
            {anh
              ? `Đã đạt — yaw ${soTho(anh.yaw)}${dangLam ? ' · bấm Chụp để làm lại' : ' · bấm để chụp lại'}`
              : dangLam ? 'Đang làm bước này' : 'Chưa chụp'}
          </span>
          {lyDo && <span className="fk-step-sub text-danger">{lyDo}</span>}
        </span>
        {anh ? <CheckCircle2 className="w-5 h-5 fk-step-check" /> : <span className="fk-step-check" />}
      </button>
      {anh && (
        <button
          type="button"
          className="btn-icon fk-step-remove"
          title={`Xóa ảnh bước ${so}`}
          aria-label={`Xóa ảnh bước ${so}`}
          onClick={onXoa}
        >
          <XCircle className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
