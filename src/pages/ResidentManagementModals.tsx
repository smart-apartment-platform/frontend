import { useState, useEffect } from 'react';
import { residentsApi, type Resident, type TemporaryResidenceReadiness } from '../api/residents';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { filesApi } from '../api/files';
import { doiLoi } from './residentErrors';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { Modal, Alert, Field } from '../components/ui';
import { PasswordPolicyHint } from '../components/PasswordPolicyHint';
import { loiMatKhau } from '../components/passwordPolicy';
import { RefreshCw, Save, CheckCircle2, Camera as CameraIcon, ClipboardCheck, UserCheck, KeyRound, Eye, EyeOff, Shuffle } from 'lucide-react';
import { ngayDiaPhuong } from '../utils/ngay';
import { goiYTenDangNhap, matKhauNgauNhien } from './taiKhoanCuDan';

const VERIFY_TEXT: Record<string, { label: string; cls: string }> = {
  VERIFIED: { label: 'Đã xác thực', cls: 'text-success' },
  NOT_VERIFIED: { label: 'Chưa xác thực', cls: 'text-muted' },
};

/* ─────────── Form thêm / sửa hồ sơ ─────────── */
export function ResidentFormModal({ resident, onClose, onSave }: { resident?: Resident; onClose: () => void; onSave: (r: Resident) => void; }) {
  const isEdit = !!resident;
  const [form, setForm] = useState({
    name: resident?.name ?? '', block: resident?.block ?? '', apartment: resident?.apartment ?? '',
    phone: resident?.phone ?? '', email: resident?.email ?? '',
    idCard: resident?.idCard ?? '', gender: resident?.gender ?? 'MALE' as Resident['gender'],
    status: resident?.status ?? 'ACTIVE' as Resident['status'],
    joinDate: resident?.joinDate ?? ngayDiaPhuong(),
    avatar: resident?.avatar ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [apartmentsLoading, setApartmentsLoading] = useState(true);
  const [loi, setLoi] = useState('');
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    let mounted = true;
    apartmentsApi.list()
      .then(data => { if (mounted) setApartments(data); })
      .catch(err => { if (mounted) setLoi(`Không tải được danh sách tòa/căn hộ: ${doiLoi(err)}`); })
      .finally(() => { if (mounted) setApartmentsLoading(false); });
    return () => { mounted = false; };
  }, []);

  const blockOptions = Array.from(new Set([
    ...apartments.map(apartment => apartment.block),
    ...(form.block ? [form.block] : []),
  ])).filter(Boolean).sort();
  // Ví dụ khi chọn tòa A, danh sách căn chỉ còn những căn thuộc tòa A.
  const apartmentOptions = apartments.filter(apartment => apartment.block === form.block);
  const currentApartmentIsMissing = !!form.apartment && !apartmentOptions.some(apartment => apartment.number === form.apartment);

  function apartmentStatus(status: Apartment['status']) {
    return status === 'OCCUPIED' ? 'Đang có người' : status === 'MAINTENANCE' ? 'Bảo trì' : 'Còn trống';
  }

  // [PL2 T04 - Trần Đoàn Khỏe] Lưu hồ sơ cư dân từ biểu mẫu.
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoi('');
    try {
      // Chờ API trả về hồ sơ có ID rồi chuyển cho handleSave ở trang danh sách qua hàm onSave.
      onSave(isEdit
        ? await residentsApi.update(resident!.id, form)
        : await residentsApi.create(form));
      onClose();
    } catch (err) {
      // Trùng CCCD, sai định dạng số điện thoại, thiếu quyền ghi… đều rơi vào đây.
      setLoi(doiLoi(err));
    } finally { setSaving(false); }
  };

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setLoi('');
    try {
      // Tải ảnh riêng trước. Trường avatar trong hồ sơ chỉ lưu đường dẫn do dịch vụ tệp trả về.
      const url = await filesApi.upload(file);
      set('avatar', url);
    } catch (err) {
      setLoi(doiLoi(err));
    } finally {
      setUploading(false);
    }
  };

  const verify = resident && (VERIFY_TEXT[resident.verificationStatus] ?? { label: 'Đang xử lý', cls: 'text-warning' });

  return (
    <Modal
      title={isEdit ? 'Chỉnh sửa hồ sơ' : 'Thêm cư dân mới'}
      onClose={onClose}
      width={640}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
        <button type="submit" form="resident-form" className="btn btn-primary" disabled={saving}>
          {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? 'Cập nhật' : 'Thêm mới'}</>}
        </button>
      </>}
    >
      <form id="resident-form" onSubmit={handleSubmit} className="stack">
        <div className="row items-start">
          <label className="ql-avatar-upload" aria-label="Tải ảnh đại diện lên">
            {form.avatar
              ? <AuthenticatedImage src={form.avatar} alt="Ảnh đại diện" />
              : <span className="ql-avatar-empty"><CameraIcon className="w-8 h-8" /></span>}
            <input type="file" accept="image/*" className="ql-file-input" disabled={uploading}
              onChange={e => void handleUpload(e.target.files?.[0])} />
            {uploading && <span className="ql-avatar-busy"><RefreshCw className="w-5 h-5 spin" /></span>}
          </label>
          <Field label="Link ảnh đại diện (URL)" htmlFor="res-avatar" hint="Hoặc bấm vào ô ảnh bên trái để tải ảnh lên." className="flex-1 m-0">
            <input id="res-avatar" className="form-input" type="text" placeholder="https://..." value={form.avatar} onChange={e => set('avatar', e.target.value)} disabled={uploading} />
          </Field>
        </div>

        <div className="form-grid">
          <Field label="Họ và tên" htmlFor="res-name" required className="span-2">
            <input id="res-name" className="form-input" type="text" value={form.name} onChange={e => set('name', e.target.value)} required />
          </Field>
          <Field label="Tòa nhà" htmlFor="res-block" required>
            <select
              id="res-block"
              className="form-input"
              value={form.block}
              onChange={e => setForm(current => ({ ...current, block: e.target.value, apartment: '' }))}
              required
              disabled={apartmentsLoading || !blockOptions.length}
            >
              <option value="">{apartmentsLoading ? 'Đang tải danh sách tòa…' : 'Chọn tòa nhà'}</option>
              {blockOptions.map(block => <option key={block} value={block}>Tòa {block}</option>)}
            </select>
          </Field>
          <Field label="Căn hộ" htmlFor="res-apartment" required>
            <select
              id="res-apartment"
              className="form-input"
              value={form.apartment}
              onChange={e => set('apartment', e.target.value)}
              required
              disabled={apartmentsLoading || !form.block || (!apartmentOptions.length && !currentApartmentIsMissing)}
            >
              <option value="">
                {apartmentsLoading ? 'Đang tải danh sách căn hộ…' : form.block ? 'Chọn căn hộ' : 'Chọn tòa nhà trước'}
              </option>
              {apartmentOptions.map(apartment => (
                <option key={apartment.id} value={apartment.number}>
                  {apartment.number} · {apartmentStatus(apartment.status)}
                </option>
              ))}
              {currentApartmentIsMissing && <option value={form.apartment}>{form.apartment} · Đang lưu</option>}
            </select>
          </Field>
          <Field label="Số điện thoại" htmlFor="res-phone" required>
            <input id="res-phone" className="form-input" type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} required />
          </Field>
          <Field label="Email" htmlFor="res-email">
            <input id="res-email" className="form-input" type="email" value={form.email} onChange={e => set('email', e.target.value)} />
          </Field>
          <Field label="CCCD / CMND" htmlFor="res-idcard" required>
            <input id="res-idcard" className="form-input" type="text" value={form.idCard} onChange={e => set('idCard', e.target.value)} required />
          </Field>
          <Field label="Ngày vào cư trú" htmlFor="res-join" required>
            <input id="res-join" className="form-input" type="date" value={form.joinDate} onChange={e => set('joinDate', e.target.value)} required />
          </Field>
          <Field label="Giới tính" htmlFor="res-gender">
            <select id="res-gender" className="form-input" value={form.gender} onChange={e => set('gender', e.target.value)}>
              <option value="MALE">Nam</option>
              <option value="FEMALE">Nữ</option>
            </select>
          </Field>
          <Field label="Trạng thái cư trú" htmlFor="res-status">
            <select id="res-status" className="form-input" value={form.status} onChange={e => set('status', e.target.value)}>
              <option value="ACTIVE">Đang cư trú</option>
              <option value="MOVED_OUT">Đã chuyển đi</option>
            </select>
          </Field>
        </div>

        {resident && verify && (
          <div className="ql-subtle-box">
            <div className="row font-semibold text-sm mb-4"><CheckCircle2 className="w-4 h-4 text-accent" /> Thông tin xác thực CCCD</div>
            <dl className="kv-grid m-0">
              <div><dt>Trạng thái</dt><dd className={verify.cls}>{verify.label}</dd></div>
              {resident.verificationStatus === 'VERIFIED' && (
                <>
                  <div><dt>Ngày sinh</dt><dd>{resident.dateOfBirth || '-'}</dd></div>
                  <div><dt>Quốc tịch</dt><dd>{resident.nationality || '-'}</dd></div>
                  <div><dt>Ngày cấp</dt><dd>{resident.issueDate || '-'}</dd></div>
                  <div><dt>Ngày hết hạn</dt><dd>{resident.expiryDate || '-'}</dd></div>
                  <div className="span-2"><dt>Địa chỉ</dt><dd>{resident.address || '-'}</dd></div>
                </>
              )}
            </dl>
          </div>
        )}

        {loi && <Alert tone="danger">{loi}</Alert>}
      </form>
    </Modal>
  );
}

/* ─────────── Đăng ký tạm trú ─────────── */
export function TemporaryResidenceModal({
  resident,
  onClose,
  onSubmit,
  saving,
}: {
  resident: TemporaryResidenceReadiness;
  onClose: () => void;
  onSubmit: (moveInDate: string) => void;
  saving: boolean;
}) {
  const [moveInDate, setMoveInDate] = useState(() => ngayDiaPhuong());

  return (
    <Modal
      title="Đăng ký tạm trú cho cư dân"
      onClose={onClose}
      width={520}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
        <button type="submit" form="temp-residence-form" className="btn btn-primary" disabled={saving || !moveInDate}>
          {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang ghi nhận...</> : <><ClipboardCheck className="w-4 h-4" /> Ghi nhận tạm trú</>}
        </button>
      </>}
    >
      <form id="temp-residence-form" className="stack" onSubmit={e => { e.preventDefault(); onSubmit(moveInDate); }}>
        <div className="alert alert-success">
          <UserCheck />
          <div className="alert-body">
            <div className="alert-title">Hồ sơ đã đủ điều kiện</div>
            <span className="text-secondary">{resident.residentName} · Tòa {resident.block} · Căn {resident.apartment}</span>
          </div>
        </div>
        <Field label="Ngày bắt đầu tạm trú" htmlFor="temp-move-in" required hint="Ngày này được ghi vào sổ tạm trú nội bộ của ban quản lý." className="m-0">
          <input id="temp-move-in" className="form-input" type="date" value={moveInDate} onChange={e => setMoveInDate(e.target.value)} required />
        </Field>
        <div className="ql-subtle-box text-sm text-muted">
          Nếu căn hộ đã có sổ đang hoạt động, hệ thống sẽ thêm cư dân vào sổ đó; nếu chưa có, hệ thống sẽ tạo sổ mới cho căn hộ.
        </div>
      </form>
    </Modal>
  );
}

/* ─────────── Tạo tài khoản đăng nhập cho cư dân ─────────── */
export function TaoTaiKhoanModal({ resident, onClose, onDone }: { resident: Resident; onClose: () => void; onDone: (r: Resident, username: string) => void; }) {
  const [username, setUsername] = useState(() => goiYTenDangNhap(resident.name));
  const [password, setPassword] = useState('');
  const [hienMatKhau, setHienMatKhau] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loi, setLoi] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Báo sớm lỗi mật khẩu; backend vẫn kiểm lại.
    const loiMk = loiMatKhau(password, username);
    if (loiMk) { setLoi(loiMk); return; }
    setSaving(true);
    setLoi('');
    try {
      onDone(await residentsApi.taoTaiKhoan(resident.id, username.trim(), password), username.trim());
      onClose();
    } catch (err) {
      // Hồ sơ đã có tài khoản, trùng tên đăng nhập/email, cư dân đã chuyển đi… đều rơi vào đây.
      setLoi(doiLoi(err));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      title="Tạo tài khoản cho cư dân"
      onClose={onClose}
      width={520}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
        <button type="submit" form="tao-tai-khoan-form" className="btn btn-primary" disabled={saving || !username.trim() || !password}>
          {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang tạo...</> : <><KeyRound className="w-4 h-4" /> Tạo tài khoản</>}
        </button>
      </>}
    >
      <form id="tao-tai-khoan-form" className="stack" onSubmit={handleSubmit}>
        <span className="text-sm text-secondary">{resident.name} · Tòa {resident.block} · Căn {resident.apartment}</span>
        <Field label="Tên đăng nhập" htmlFor="tk-username" required hint="Gợi ý từ họ tên, có thể sửa." className="m-0">
          <input id="tk-username" className="form-input" autoComplete="off" value={username}
            onChange={e => setUsername(e.target.value)} required />
        </Field>
        <Field label="Mật khẩu" htmlFor="tk-password" required className="m-0">
          <div className="row">
            {/* new-password chặn Chrome điền mật khẩu đã lưu của chính ban quản lý */}
            <input id="tk-password" className="form-input flex-1" type={hienMatKhau ? 'text' : 'password'} autoComplete="new-password"
              value={password} onChange={e => setPassword(e.target.value)} required />
            <button type="button" className="btn-icon" aria-label={hienMatKhau ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} title={hienMatKhau ? 'Ẩn' : 'Hiện'}
              onClick={() => setHienMatKhau(v => !v)}>
              {hienMatKhau ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setPassword(matKhauNgauNhien()); setHienMatKhau(true); }}>
              <Shuffle className="w-4 h-4" /> Tạo ngẫu nhiên
            </button>
          </div>
          <PasswordPolicyHint password={password} username={username} />
        </Field>
        {loi && <Alert tone="danger">{loi}</Alert>}
      </form>
    </Modal>
  );
}
