import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { householdsApi, type HouseholdGroup } from '../api/households';
import { residentsApi, type Resident, type ResidentInput } from '../api/residents';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import {
  Users, Search, Plus, Edit, Trash2, X, Save, RefreshCw, AlertTriangle,
  CheckCircle2, User, Calendar, Phone, Home, UserPlus, IdCard, Mail
} from 'lucide-react';

const BLOCK_COLORS: Record<string, string> = {
  A1: '#6366f1',
  B2: '#ec4899',
  C3: '#10b981',
  D4: '#f59e0b'
};

const BLOCK_GRADIENTS: Record<string, string> = {
  A1: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
  B2: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
  C3: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
  D4: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
};

/* ─── Modal shell ─── */
function Modal({
  title, onClose, children, width = 560,
}: {
  title?: string; onClose: () => void; children: React.ReactNode; width?: number;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', h);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', h); };
  }, [onClose]);
  return createPortal(
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="fade-in"
        style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', boxShadow: '0 32px 64px rgba(0,0,0,0.35)', width: '100%', maxWidth: width, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
      >
        {title && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.125rem 1.5rem', borderBottom: '1px solid var(--surface-border)', flexShrink: 0 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{title}</h3>
            <button className="btn-icon" onClick={onClose}><X className="w-5 h-5" /></button>
          </div>
        )}
        <div style={{ flex: 1, overflowY: 'auto' }}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

function doiLoi(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Đã có lỗi xảy ra. Vui lòng thử lại sau.';
  return err.detail || 'Lỗi hệ thống';
}

function BangLoi({ loi }: { loi: string }) {
  if (!loi) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.625rem 0.75rem', fontSize: '0.8rem', margin: '0 1.5rem 1rem' }}>
      <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0, marginTop: 1 }} />
      <span>{loi}</span>
    </div>
  );
}

/* ─── Add Member Modal ─── */
function AddMemberModal({
  onClose, onSaved, defaultBlock, defaultApartment,
}: {
  onClose: () => void;
  onSaved: (r: Resident) => void;
  defaultBlock?: string;
  defaultApartment?: string;
}) {
  const [form, setForm] = useState<Omit<ResidentInput, 'avatar'>>({
    name: '', block: defaultBlock ?? '', apartment: defaultApartment ?? '', phone: '', email: '',
    idCard: '', gender: 'MALE', status: 'ACTIVE', joinDate: new Date().toISOString().split('T')[0],
  });
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [saving, setSaving] = useState(false);
  const [loi, setLoi] = useState('');

  useEffect(() => {
    apartmentsApi.list().then(setApartments).catch(console.error);
  }, []);

  // Khi block đổi → reset apartment
  const handleBlockChange = (block: string) => {
    setForm(f => ({ ...f, block, apartment: '' }));
  };

  const handleApartmentChange = (apartment: string) => {
    setForm(f => ({ ...f, apartment }));
  };

  const blocks = Array.from(new Set(apartments.map(a => a.block))).sort();
  const roomsInBlock = apartments.filter(a => a.block === form.block);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoi('');
    try {
      const result = await residentsApi.create({ ...form, avatar: '' });
      onSaved(result);
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Thêm thành viên vào căn hộ" onClose={onClose} width={620}>
      <form onSubmit={handleSubmit}>
        <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>

          {/* Block & Apartment */}
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Home className="w-3.5 h-3.5" /> Thông tin căn hộ
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Block <span style={{ color: 'var(--danger-color)' }}>*</span></label>
                <select className="form-input" value={form.block} onChange={e => handleBlockChange(e.target.value)} required>
                  <option value="" disabled>Chọn block</option>
                  {blocks.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Căn hộ <span style={{ color: 'var(--danger-color)' }}>*</span></label>
                <select className="form-input" value={form.apartment} onChange={e => handleApartmentChange(e.target.value)} required disabled={!form.block}>
                  <option value="" disabled>{form.block ? 'Chọn phòng' : 'Chọn block trước'}</option>
                  {roomsInBlock.map(a => <option key={a.id} value={a.number}>{a.number}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Personal info */}
          <div style={{ background: 'var(--surface-color)', borderRadius: 'var(--radius-md)', border: '1px solid var(--surface-border)', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <User className="w-3.5 h-3.5" /> Thông tin cá nhân
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Họ và tên <span style={{ color: 'var(--danger-color)' }}>*</span></label>
              <input className="form-input" placeholder="Nguyễn Văn A" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <IdCard className="w-3.5 h-3.5" /> Số CCCD <span style={{ color: 'var(--danger-color)' }}>*</span>
                </label>
                <input
                  className="form-input"
                  placeholder="12 chữ số CCCD"
                  value={form.idCard}
                  onChange={e => setForm(f => ({ ...f, idCard: e.target.value }))}
                  pattern="^\d{9}$|^\d{12}$"
                  title="CCCD gồm 12 chữ số (hoặc CMND 9 chữ số)"
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Giới tính <span style={{ color: 'var(--danger-color)' }}>*</span></label>
                <select className="form-input" value={form.gender} onChange={e => setForm(f => ({ ...f, gender: e.target.value as 'MALE' | 'FEMALE' }))}>
                  <option value="MALE">Nam</option>
                  <option value="FEMALE">Nữ</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Phone className="w-3.5 h-3.5" /> Số điện thoại
                </label>
                <input className="form-input" placeholder="090..." value={form.phone ?? ''} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Mail className="w-3.5 h-3.5" /> Email
                </label>
                <input className="form-input" type="email" placeholder="vidu@email.com" value={form.email ?? ''} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Calendar className="w-3.5 h-3.5" /> Ngày chuyển vào <span style={{ color: 'var(--danger-color)' }}>*</span>
              </label>
              <input className="form-input" type="date" value={form.joinDate} onChange={e => setForm(f => ({ ...f, joinDate: e.target.value }))} required />
            </div>
          </div>
        </div>

        {loi && <BangLoi loi={loi} />}

        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', background: 'var(--surface-color)', flexShrink: 0 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> Lưu thành viên</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─── Edit Member Modal ─── */
function EditMemberModal({
  r, onClose, onSaved,
}: {
  r: Resident;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    name: r.name,
    phone: r.phone ?? '',
    email: r.email ?? '',
    gender: r.gender,
    joinDate: r.joinDate,
    status: r.status,
  });
  const [saving, setSaving] = useState(false);
  const [loi, setLoi] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoi('');
    try {
      await residentsApi.update(r.id, {
        name: form.name,
        phone: form.phone,
        email: form.email,
        gender: form.gender as 'MALE' | 'FEMALE',
        joinDate: form.joinDate,
        status: form.status as 'ACTIVE' | 'MOVED_OUT',
        block: r.block,
        apartment: r.apartment,
        idCard: r.idCard,
        avatar: r.avatar,
      });
      onSaved();
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Chỉnh sửa: ${r.name}`} onClose={onClose} width={560}>
      <form onSubmit={handleSubmit}>
        <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          {/* Căn hộ (readonly) */}
          <div style={{ background: 'var(--surface-color)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', display: 'flex', gap: '1.5rem', fontSize: '0.825rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>Căn hộ:</span>
            <b>{r.apartment}</b>
            <span style={{ color: 'var(--text-muted)' }}>CCCD:</span>
            <b>{r.idCard}</b>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Họ và tên <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Giới tính</label>
              <select className="form-input" value={form.gender} onChange={e => setForm(f => ({ ...f, gender: e.target.value as 'MALE' | 'FEMALE' }))}>
                <option value="MALE">Nam</option>
                <option value="FEMALE">Nữ</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Trạng thái</label>
              <select className="form-input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                <option value="ACTIVE">Đang cư trú</option>
                <option value="MOVED_OUT">Đã chuyển đi</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Phone className="w-3.5 h-3.5" /> Số điện thoại
              </label>
              <input className="form-input" placeholder="090..." value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Mail className="w-3.5 h-3.5" /> Email
              </label>
              <input className="form-input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Calendar className="w-3.5 h-3.5" /> Ngày chuyển vào
            </label>
            <input className="form-input" type="date" value={form.joinDate} onChange={e => setForm(f => ({ ...f, joinDate: e.target.value }))} />
          </div>
        </div>

        {loi && <BangLoi loi={loi} />}

        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', background: 'var(--surface-color)' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> Lưu thay đổi</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─── Delete Member Confirm ─── */
function DeleteMemberModal({ r, onClose, onConfirm }: { r: Resident; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const handle = async () => {
    setDeleting(true);
    await residentsApi.remove(r.id);
    onConfirm();
    onClose();
  };
  return (
    <Modal title="Xác nhận xóa thành viên" onClose={onClose} width={420}>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-color)', flexShrink: 0 }}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p style={{ fontWeight: 500, marginBottom: '0.375rem' }}>Xóa <b style={{ color: 'var(--danger-color)' }}>{r.name}</b> khỏi căn hộ <b>{r.apartment}</b>?</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Hành động này không thể hoàn tác. Hồ sơ cư dân sẽ bị xóa vĩnh viễn.</p>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={onClose}>Hủy bỏ</button>
          <button className="btn" style={{ background: 'var(--danger-color)', color: 'white' }} onClick={handle} disabled={deleting}>
            {deleting ? <><RefreshCw className="w-4 h-4 spin" /> Đang xóa...</> : <><Trash2 className="w-4 h-4" /> Xác nhận xóa</>}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ─── Household Card ─── */
function HouseholdCard({
  group, onDelete, onEdit, onAddMember,
}: {
  group: HouseholdGroup;
  onDelete: (r: Resident) => void;
  onEdit: (r: Resident) => void;
  onAddMember: (block: string, apartment: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const apt = group.apartment;
  const blockColor = BLOCK_COLORS[group.block] || 'var(--primary-color)';
  const blockGradient = BLOCK_GRADIENTS[group.block] || 'linear-gradient(135deg, var(--primary-color) 0%, #2563eb 100%)';

  return (
    <div
      className="fade-in"
      style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', transition: 'all 0.2s', overflow: 'hidden' }}
    >
      {/* Card Header */}
      <div style={{ padding: '1.125rem 1.5rem', background: blockGradient, color: 'white' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.875rem', fontWeight: 800, fontSize: '1.125rem' }}>
              {group.apartmentCode}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{group.headName || 'Chưa có thành viên'}</div>
              <div style={{ fontSize: '0.72rem', opacity: 0.85 }}>Thành viên đầu tiên · Block {group.block}</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ background: 'rgba(255,255,255,0.2)', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
              <Users className="w-3.5 h-3.5" /> {group.memberCount} thành viên
            </span>
          </div>
        </div>

        {/* Apartment stats */}
        {apt && (
          <div style={{ display: 'flex', gap: '1rem', marginTop: '0.75rem', fontSize: '0.75rem', opacity: 0.9 }}>
            <span>📐 {apt.area} m²</span>
            <span>🛏 {apt.bedrooms} PN</span>
            <span>🚿 {apt.bathrooms} WC</span>
            <span style={{ marginLeft: 'auto' }}>💰 {apt.monthlyFee.toLocaleString()}k/tháng</span>
          </div>
        )}
      </div>

      {/* Members list */}
      <div style={{ padding: '0.875rem 1.5rem', flex: 1 }}>
        <button
          type="button"
          style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem 0', marginBottom: expanded ? '0.75rem' : 0 }}
          onClick={() => setExpanded(v => !v)}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Users className="w-3.5 h-3.5" /> Danh sách thành viên
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--primary-color)', fontWeight: 600 }}>{expanded ? '▲ Thu gọn' : '▼ Xem chi tiết'}</span>
        </button>

        {expanded && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {group.residents.map((r, idx) => (
              <div
                key={r.id}
                style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.625rem 0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-color)', border: '1px solid var(--surface-border)', transition: 'border-color 0.2s' }}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--surface-border-hover)'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--surface-border)'}
              >
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: idx === 0 ? `${blockColor}22` : 'var(--surface-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: idx === 0 ? blockColor : 'var(--text-muted)', flexShrink: 0, fontWeight: 800, fontSize: '0.75rem' }}>
                  {idx === 0 ? '★' : <User className="w-4 h-4" />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <User className="w-2.5 h-2.5" /> {r.gender === 'MALE' ? 'Nam' : 'Nữ'}
                    </span>
                    {r.phone && <span>• {r.phone}</span>}
                    {r.idCard && <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>• <IdCard className="w-2.5 h-2.5" /> {r.idCard}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                  {idx === 0 && (
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, color: blockColor, background: `${blockColor}22`, padding: '0.2rem 0.55rem', borderRadius: '9999px' }}>Chủ hộ</span>
                  )}
                  <button
                    className="btn-icon"
                    style={{ color: 'var(--text-secondary)', width: 34, height: 34, borderRadius: 'var(--radius-sm)' }}
                    onClick={() => onEdit(r)}
                    title="Chỉnh sửa thành viên"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    className="btn-icon"
                    style={{ color: 'var(--danger-color)', width: 34, height: 34, borderRadius: 'var(--radius-sm)' }}
                    onClick={() => onDelete(r)}
                    title="Xóa thành viên"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ padding: '0.75rem 1.5rem', borderTop: '1px solid var(--surface-border)', background: 'var(--surface-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Calendar className="w-3.5 h-3.5" />
          Nhập trạch: {group.residents[0]?.joinDate ?? '—'}
        </span>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          onClick={() => onAddMember(group.block, group.apartmentCode)}
        >
          <UserPlus className="w-3.5 h-3.5" /> Thêm thành viên
        </button>
      </div>
    </div>
  );
}

/* ─── Main Page ─── */
export function HouseholdManagementPage() {
  const [groups, setGroups] = useState<HouseholdGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [addCtx, setAddCtx] = useState<{ open: boolean; block?: string; apartment?: string }>({ open: false });
  const [toDelete, setToDelete] = useState<Resident | null>(null);
  const [toEdit, setToEdit] = useState<Resident | null>(null);
  const { toast, showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await householdsApi.listGroups();
      setGroups(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = groups.filter(g =>
    g.apartmentCode.toLowerCase().includes(search.toLowerCase()) ||
    g.headName.toLowerCase().includes(search.toLowerCase()),
  );

  const totalMembers = groups.reduce((s, g) => s + g.memberCount, 0);

  const handleMemberSaved = async () => {
    showToast('Đã thêm thành viên vào căn hộ thành công.');
    await load();
  };

  const handleMemberUpdated = async () => {
    showToast('Đã cập nhật thông tin thành viên.');
    await load();
  };

  const handleMemberDeleted = async () => {
    showToast('Đã xóa thành viên.');
    await load();
  };

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minHeight: 'calc(100vh - 4rem)' }}>
      {toast && (
        <div className="fade-in" style={{ position: 'fixed', bottom: '2rem', right: '2rem', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {addCtx.open && (
        <AddMemberModal
          onClose={() => setAddCtx({ open: false })}
          onSaved={handleMemberSaved}
          defaultBlock={addCtx.block}
          defaultApartment={addCtx.apartment}
        />
      )}
      {toEdit && <EditMemberModal r={toEdit} onClose={() => setToEdit(null)} onSaved={handleMemberUpdated} />}
      {toDelete && <DeleteMemberModal r={toDelete} onClose={() => setToDelete(null)} onConfirm={handleMemberDeleted} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Quản lý Hộ Gia Đình</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Danh sách cư dân được gom nhóm theo căn hộ</p>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
        <div style={{ background: 'linear-gradient(135deg, var(--primary-color), #2563eb)', color: 'white', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
          <Home className="w-24 h-24" style={{ position: 'absolute', right: '-1rem', bottom: '-1rem', opacity: 0.1 }} />
          <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', marginBottom: '0.5rem', opacity: 0.9 }}>Tổng số căn hộ có người ở</div>
          <div style={{ fontSize: '2rem', fontWeight: 800 }}>{groups.length}</div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Tổng nhân khẩu</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800 }}>{totalMembers}</div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Bình quân thành viên/hộ</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800 }}>
            {groups.length ? (totalMembers / groups.length).toFixed(1) : '—'}
          </div>
        </div>
      </div>

      {/* Search */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1rem', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search className="w-4 h-4" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input
            type="text"
            className="form-input"
            placeholder="Tìm theo mã căn hộ hoặc tên thành viên đầu..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '2.25rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', fontSize: '0.825rem' }}
          />
        </div>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Hiển thị {filtered.length} căn hộ</span>
      </div>

      {/* Grid */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '1.25rem' }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 220, borderRadius: 'var(--radius-lg)' }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)' }}>
          <Users className="w-12 h-12" style={{ margin: '0 auto 1rem', opacity: 0.3, display: 'block' }} />
          {search ? 'Không tìm thấy hộ gia đình phù hợp.' : 'Chưa có cư dân nào. Nhấn "Thêm thành viên" để bắt đầu.'}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>
          {filtered.map(g => (
            <HouseholdCard
              key={g.apartmentCode}
              group={g}
              onDelete={setToDelete}
              onEdit={setToEdit}
              onAddMember={(block, apartment) => setAddCtx({ open: true, block, apartment })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
