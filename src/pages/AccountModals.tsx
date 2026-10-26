import { useState, useEffect } from 'react';
import { usersApi, type Account } from '../api/users';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { doiLoi } from './accountUtils';
import { Modal, Alert, Field } from '../components/ui';
import { PasswordPolicyHint } from '../components/PasswordPolicyHint';
import { loiMatKhau } from '../components/passwordPolicy';
import { Plus, Edit, RefreshCw, Save, UserCircle2, UserPlus } from 'lucide-react';

/* Hộp thoại của trang Quản lý tài khoản: xem chi tiết, sửa, tạo mới. */

export function RoleBadge({ role }: { role: string }) {
  return <span className={`role-badge role-${role}`}>{role}</span>;
}

export function StatusBadge({ status, lockedUntil }: { status: string; lockedUntil?: string | null }) {
  const a = status === 'ACTIVE';
  return <span className="row gap-1 nowrap">
    <span className={`badge ${a ? 'badge-success' : 'badge-danger'}`}><span className="dot" />{a ? 'Active' : 'Locked'}</span>
    {lockedUntil && <TamKhoaBadge lockedUntil={lockedUntil} />}
  </span>;
}

/** Khóa tạm do đăng nhập sai nhiều lần (#7) — khác với khóa hẳn (enabled = false). */
export function TamKhoaBadge({ lockedUntil }: { lockedUntil: string }) {
  const d = new Date(lockedUntil);
  const gio = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const homNay = d.toDateString() === new Date().toDateString();
  return (
    <span className="badge badge-warning" title={`Đăng nhập sai nhiều lần — tạm khóa đến ${d.toLocaleString('vi-VN')}`}>
      Tạm khóa đến {homNay ? gio : `${gio} ${d.toLocaleDateString('vi-VN')}`}
    </span>
  );
}

const ROLE_OPTIONS = (
  <>
    <option value="ADMIN">ADMIN – Quản trị viên</option>
    <option value="MANAGER">MANAGER – Ban quản lý</option>
    <option value="RESIDENT">RESIDENT – Cư dân</option>
    <option value="SECURITY">SECURITY – Bảo vệ</option>
  </>
);

/* ─────────────────────── Chi tiết ─────────────────────── */
export function DetailModal({ account, onClose, onEdit }: { account: Account; onClose: () => void; onEdit: () => void }) {
  const fields: { label: string; value: string; mono?: boolean }[] = [
    { label: 'ID tài khoản', value: account.id, mono: true },
    { label: 'Tên đăng nhập', value: account.username },
    { label: 'Họ và tên', value: account.fullName },
    { label: 'Email', value: account.email || '—' },
    { label: 'Vai trò', value: account.role },
    { label: 'Ngày tạo', value: account.createdAt },
    { label: 'Trạng thái', value: account.status === 'ACTIVE' ? 'Đang hoạt động' : 'Bị khóa' },
    ...(account.lockedUntil ? [{ label: 'Tạm khóa đăng nhập đến', value: new Date(account.lockedUntil).toLocaleString('vi-VN') }] : []),
    // Đã bỏ "Đăng nhập cuối": giá trị cũ là ngày giờ viết cứng. identity-service
    // chưa ghi lại lần đăng nhập nào nên không có nguồn dữ liệu.
  ];

  return (
    <Modal title="Chi tiết tài khoản" onClose={onClose} width={640} bare
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Đóng</button>
        <button type="button" className="btn btn-primary" onClick={onEdit}><Edit className="w-4 h-4" /> Chỉnh sửa</button>
      </>}>
      <div className={`account-cover role-${account.role}`}>
        <span className={`account-avatar lg role-${account.role}`}><UserCircle2 className="w-8 h-8" /></span>
        <div className="flex-1">
          <div className="account-name truncate">{account.username}</div>
          <div className="text-sm text-secondary truncate">{account.fullName}</div>
        </div>
        <div className="stack-sm items-end">
          <RoleBadge role={account.role} />
          <StatusBadge status={account.status} lockedUntil={account.lockedUntil} />
        </div>
      </div>
      <div className="modal-body">
        <dl className="kv-grid m-0">
          {fields.map(f => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd className={`m-0 ${f.mono ? 'mono' : ''}`}>{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}

/* ─────────────────────── Chỉnh sửa ─────────────────────── */
export function EditModal({ account, onClose, onSave }: { account: Account; onClose: () => void; onSave: (updated: Account) => void }) {
  const [form, setForm] = useState({
    fullName: account.fullName, email: account.email, role: account.role, status: account.status,
  });
  const [saving, setSaving] = useState(false);
  const [loi, setLoi] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoi('');
    try {
      onSave(await usersApi.update(account.id, form));
      onClose();
    } catch (err) {
      // Backend chặn những thao tác tự khóa mình ra ngoài hệ thống (hạ vai trò của
      // quản trị viên cuối cùng chẳng hạn) — phải cho người dùng thấy lý do.
      setLoi(doiLoi(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Chỉnh sửa tài khoản" icon={<Edit className="w-5 h-5 text-accent" />} onClose={onClose} width={600}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
        <button type="submit" form="form-sua-tai-khoan" className="btn btn-primary" disabled={saving}>
          {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> Lưu thay đổi</>}
        </button>
      </>}>
      <form id="form-sua-tai-khoan" onSubmit={handleSubmit} className="form-grid">
        <Field label="ID tài khoản" htmlFor="tk-id" className="span-2">
          <input id="tk-id" className="form-input mono" value={account.id} disabled />
        </Field>
        <Field label="Tên đăng nhập" htmlFor="tk-username" hint="Không đổi được tên đăng nhập.">
          {/* Không cho đổi: mọi dịch vụ khác tham chiếu tài khoản qua id, nhưng tên
              đăng nhập là thứ người dùng ghi nhớ — đổi ngầm gây nhầm lẫn. */}
          <input id="tk-username" className="form-input" value={account.username} disabled />
        </Field>
        <Field label="Họ và tên" htmlFor="tk-fullname" required>
          <input id="tk-fullname" className="form-input" value={form.fullName}
            onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} required />
        </Field>
        <Field label="Email" htmlFor="tk-email" className="span-2">
          <input id="tk-email" className="form-input" type="email" placeholder="vidu@srp.local" value={form.email}
            onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
        </Field>
        <Field label="Vai trò" htmlFor="tk-role">
          <select id="tk-role" className="form-input" value={form.role}
            onChange={e => setForm(f => ({ ...f, role: e.target.value as Account['role'] }))}>
            {ROLE_OPTIONS}
          </select>
        </Field>
        <Field label="Trạng thái" htmlFor="tk-status">
          <select id="tk-status" className="form-input" value={form.status}
            onChange={e => setForm(f => ({ ...f, status: e.target.value as Account['status'] }))}>
            <option value="ACTIVE">Hoạt động</option>
            <option value="LOCKED">Bị khóa</option>
          </select>
        </Field>
        {loi && <div className="span-2"><Alert tone="danger">{loi}</Alert></div>}
      </form>
    </Modal>
  );
}

/* ─────────────────────── Tạo mới ─────────────────────── */
export function CreateModal({ onClose, onCreate, defaultRole = 'RESIDENT' }: { onClose: () => void; onCreate: (acc: Account) => void; defaultRole?: Account['role'] }) {
  const [form, setForm] = useState({
    username: '', password: '', fullName: '', email: '', role: defaultRole,
    idCard: '', block: '', roomNumber: '', gender: 'MALE', apartmentCode: ''
  });
  const [saving, setSaving] = useState(false);
  const [loi, setLoi] = useState('');
  const [apartments, setApartments] = useState<Apartment[]>([]);

  useEffect(() => {
    apartmentsApi.list().then(setApartments).catch(console.error);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoi('');
    const loiMk = loiMatKhau(form.password, form.username);
    if (loiMk) { setLoi(loiMk); return; }
    setSaving(true);
    try {
      const apartmentCode = form.role === 'RESIDENT' ? `${form.block}-${form.roomNumber}` : undefined;
      const payload = {
        username: form.username,
        password: form.password,
        fullName: form.fullName,
        email: form.email,
        role: form.role,
        ...(form.role === 'RESIDENT' && {
          idCard: form.idCard,
          block: form.block,
          apartmentCode,
          gender: form.gender || 'MALE',
        }),
      };
      console.log('[CreateModal] payload to send:', payload);
      onCreate(await usersApi.create(payload));
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));   // trùng username, sai định dạng email, mật khẩu ngắn...
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Tạo tài khoản mới" icon={<UserPlus className="w-5 h-5 text-accent" />} onClose={onClose} width={640}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
        <button type="submit" form="form-tao-tai-khoan" className="btn btn-primary" disabled={saving}>
          {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang tạo...</> : <><Plus className="w-4 h-4" /> Tạo tài khoản</>}
        </button>
      </>}>
      <form id="form-tao-tai-khoan" onSubmit={handleSubmit} className="form-grid">
        <Field label="Tên đăng nhập" htmlFor="tm-username" required>
          <input id="tm-username" className="form-input" placeholder="VD: nguyen_van_a" value={form.username}
            onChange={e => setForm(f => ({ ...f, username: e.target.value }))} required />
        </Field>
        <Field label="Mật khẩu" htmlFor="tm-password" required>
          <input id="tm-password" className="form-input" type="password" placeholder="Ít nhất 8 ký tự" value={form.password}
            onChange={e => setForm(f => ({ ...f, password: e.target.value }))} minLength={8} required />
          <PasswordPolicyHint password={form.password} username={form.username} />
        </Field>
        <Field label="Họ và tên" htmlFor="tm-fullname" required>
          <input id="tm-fullname" className="form-input" placeholder="VD: Nguyễn Văn A" value={form.fullName}
            onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} required />
        </Field>
        <Field label="Email" htmlFor="tm-email">
          <input id="tm-email" className="form-input" type="email" placeholder="vidu@srp.local" value={form.email}
            onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
        </Field>
        <Field label="Vai trò" htmlFor="tm-role" className="span-2">
          <select id="tm-role" className="form-input" value={form.role}
            onChange={e => setForm(f => ({ ...f, role: e.target.value as Account['role'] }))}>
            {ROLE_OPTIONS}
          </select>
        </Field>

        {form.role === 'RESIDENT' && (
          <fieldset className="subsection span-2 form-grid m-0 mb-4">
            <legend className="eyebrow">Thông tin cư dân (bắt buộc)</legend>
            <Field label="Số CCCD" htmlFor="tm-cccd" required className="span-2">
              <input id="tm-cccd" className="form-input" placeholder="Nhập 12 số CCCD" value={form.idCard || ''}
                onChange={e => setForm(f => ({ ...f, idCard: e.target.value }))} required />
            </Field>
            <Field label="Block" htmlFor="tm-block" required>
              <select id="tm-block" className="form-input" value={form.block || ''}
                onChange={e => setForm(f => ({ ...f, block: e.target.value, roomNumber: '' }))} required>
                <option value="" disabled>Chọn block</option>
                {Array.from(new Set(apartments.map(a => a.block))).sort().map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </Field>
            <Field label="Số phòng" htmlFor="tm-room" required>
              <div className="input-group">
                {form.block && <span className="input-prefix">{form.block}-</span>}
                <select id="tm-room" className="form-input" value={form.roomNumber || ''}
                  onChange={e => setForm(f => ({ ...f, roomNumber: e.target.value }))} required>
                  <option value="" disabled>Chọn phòng</option>
                  {apartments
                    .filter(a => a.block === form.block)
                    .map(a => {
                      const room = a.number.split('-')[1] || a.number;
                      return <option key={a.id} value={room}>{room}</option>;
                    })}
                </select>
              </div>
            </Field>
            <Field label="Giới tính" htmlFor="tm-gender" required className="span-2">
              <select id="tm-gender" className="form-input" value={form.gender || 'MALE'}
                onChange={e => setForm(f => ({ ...f, gender: e.target.value }))} required>
                <option value="MALE">Nam</option>
                <option value="FEMALE">Nữ</option>
              </select>
            </Field>
          </fieldset>
        )}

        {loi && <div className="span-2"><Alert tone="danger">{loi}</Alert></div>}
      </form>
    </Modal>
  );
}
