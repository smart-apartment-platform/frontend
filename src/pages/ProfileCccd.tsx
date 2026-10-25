import { AlertTriangle, CheckCircle2, Clock, RefreshCw, ShieldCheck, Upload, XCircle } from 'lucide-react';
import type { ResidentProfile, VerificationStatus } from '../api/residents';
import { Panel } from '../components/ui';
import { formatDate, mapGioiTinh } from './profileCccdHelpers';

/** Khối con của tab "Xác thực CCCD" trong ProfilePage — tách ra cho file chính dễ đọc. */

const TRANG_THAI: Record<VerificationStatus, { icon: React.ReactNode; label: string; tone: 'success' | 'warning' | 'danger' }> = {
  NOT_VERIFIED: { icon: <AlertTriangle className="w-5 h-5" />, label: 'Chưa xác thực thông tin', tone: 'warning' },
  PENDING_VERIFICATION: { icon: <Clock className="w-5 h-5" />, label: 'Đang xác thực', tone: 'warning' },
  VERIFIED: { icon: <CheckCircle2 className="w-5 h-5" />, label: 'Đã xác thực', tone: 'success' },
  VERIFICATION_FAILED: { icon: <XCircle className="w-5 h-5" />, label: 'Xác thực thất bại', tone: 'danger' },
};

/** Nhãn trạng thái xác thực với màu và icon tương ứng. */
export function TrangThaiXacThuc({ status }: { status: VerificationStatus }) {
  const { icon, label, tone } = TRANG_THAI[status] ?? TRANG_THAI.NOT_VERIFIED;
  return <div className={`hs-verify ${tone}`}>{icon} {label}</div>;
}

/** Dòng hiển thị label + value trong bảng thông tin. */
export function ThongTinDong({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="hs-kv-line">
      <span>{label}</span>
      <span>{value ?? <span className="text-muted">—</span>}</span>
    </div>
  );
}

/** Ô chọn và xem trước một mặt của CCCD. */
export function CccdImagePicker({ id, label, hint, preview, onClick }: {
  id: string; label: string; hint: string; preview: string | null; onClick: () => void;
}) {
  return (
    <button id={id} type="button" className={`hs-picker ${preview ? 'has-image' : ''}`} onClick={onClick}>
      {preview ? <img src={preview} alt={`Ảnh ${label}`} /> : <Upload className="w-9 h-9 text-muted" />}
      <strong className="text-sm">{label}</strong>
      <span className="text-xs text-muted">{hint}</span>
      <span className="text-xs text-accent font-semibold">{preview ? 'Bấm để đổi ảnh' : 'Bấm để chọn ảnh'}</span>
    </button>
  );
}

/** Trường văn bản OCR có thể chỉnh sửa trước khi gửi xác nhận. */
export function TruongVanBanOcr({ label, value, onChange }: { label: string; value?: string | null; onChange: (value: string) => void }) {
  return (
    <label className="hs-kv-line">
      <span className="hs-kv-label-pad">{label}</span>
      <textarea
        className="form-input"
        rows={2}
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        placeholder="Chưa nhận diện được"
        aria-label={label}
      />
    </label>
  );
}

/** Panel thông tin CCCD đã xác thực thành công. */
export function ThongTinCccdDaXacThuc({ profile, onReverify }: { profile: ResidentProfile; onReverify?: () => void }) {
  return (
    <Panel title="Thông tin CCCD đã xác thực" icon={<ShieldCheck className="w-4 h-4 text-success" />}>
      <div className="stack-sm">
        <ThongTinDong label="Họ và tên" value={profile.fullName} />
        <ThongTinDong label="Ngày sinh" value={formatDate(profile.dateOfBirth)} />
        <ThongTinDong label="Giới tính" value={mapGioiTinh(profile.gender)} />
        <ThongTinDong label="Quốc tịch" value={profile.nationality} />
        <ThongTinDong label="Quê quán" value={profile.hometown} />
        <ThongTinDong label="Nơi thường trú" value={profile.address} />
        <ThongTinDong label="Ngày cấp" value={formatDate(profile.issueDate)} />
        {profile.expiryDate && <ThongTinDong label="Ngày hết hạn" value={formatDate(profile.expiryDate)} />}
      </div>
      {onReverify && (
        <button type="button" className="btn btn-secondary btn-block mt-6" onClick={onReverify}>
          <RefreshCw className="w-4 h-4" /> Bổ sung ảnh hai mặt CCCD
        </button>
      )}
    </Panel>
  );
}
