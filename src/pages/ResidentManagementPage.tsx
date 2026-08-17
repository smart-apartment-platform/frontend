import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { api, type Resident } from '../mocks/api';
import {
  Search, Plus, Filter, Users, Home, UserCheck, UserX,
  ChevronLeft, ChevronRight, Eye, Edit, Trash2,
  Download, RefreshCw, X, Save, AlertTriangle,
  Phone, Mail, CreditCard, Calendar, MapPin, ArrowUpRight, CheckCircle2
} from 'lucide-react';

/* ─────────── Modal Portal ─────────── */
function Modal({ title, onClose, children, width = 500 }: {
  title?: string; onClose: () => void; children: React.ReactNode; width?: number;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', h);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', h); };
  }, [onClose]);

  return createPortal(
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fade-in" style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', boxShadow: '0 32px 64px rgba(0,0,0,0.35)', width: '100%', maxWidth: width, overflow: 'hidden', maxHeight: '90vh', overflowY: 'auto' }}>
        {title && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.125rem 1.5rem', borderBottom: '1px solid var(--surface-border)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{title}</h3>
            <button className="btn-icon" onClick={onClose}><X className="w-5 h-5" /></button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
}

/* ─────────── Gender/Status helpers ─────────── */
function GenderBadge({ gender }: { gender: string }) {
  return (
    <span style={{ padding: '0.15rem 0.6rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 600,
      background: gender === 'FEMALE' ? 'rgba(236,72,153,0.1)' : 'rgba(59,130,246,0.1)',
      color: gender === 'FEMALE' ? '#ec4899' : '#3b82f6',
      border: `1px solid ${gender === 'FEMALE' ? 'rgba(236,72,153,0.25)' : 'rgba(59,130,246,0.25)'}` }}>
      {gender === 'FEMALE' ? '♀ Nữ' : '♂ Nam'}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const active = status === 'ACTIVE';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.2rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 600,
      background: active ? 'rgba(16,185,129,0.08)' : 'rgba(100,116,139,0.1)',
      color: active ? 'var(--success-color)' : 'var(--text-muted)',
      border: `1px solid ${active ? 'rgba(16,185,129,0.2)' : 'rgba(100,116,139,0.2)'}` }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: active ? 'var(--success-color)' : 'var(--text-muted)', display: 'inline-block' }} />
      {active ? 'Đang cư trú' : 'Đã chuyển đi'}
    </span>
  );
}

/* ─────────── Detail Modal ─────────── */
function ResidentDetailModal({ resident, onClose, onEdit }: { resident: Resident; onClose: () => void; onEdit: () => void }) {
  const isFemale = resident.gender === 'FEMALE';
  const coverColor = isFemale ? '#ec4899' : '#3b82f6';

  return (
    <Modal onClose={onClose} width={560}>
      {/* Cover */}
      <div style={{ position: 'relative', background: `linear-gradient(135deg, ${coverColor}dd 0%, ${coverColor}88 100%)`, padding: '1.5rem 1.5rem 1.25rem', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: -30, top: -30, width: 130, height: 130, borderRadius: '50%', background: 'rgba(255,255,255,0.07)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', right: 50, top: 40, width: 60, height: 60, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', pointerEvents: 'none' }} />

        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1.25rem', position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'rgba(255,255,255,0.6)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Thông tin cư dân</div>
          <button className="btn-icon" onClick={onClose} style={{ color: 'rgba(255,255,255,0.9)', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.25)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', position: 'relative', zIndex: 1 }}>
          {resident.avatar ? (
            <img src={resident.avatar} alt={resident.name} style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '3px solid rgba(255,255,255,0.4)', flexShrink: 0 }} />
          ) : (
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', border: '2px solid rgba(255,255,255,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '1.5rem', fontWeight: 700, flexShrink: 0 }}>
              {resident.name.charAt(0)}
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fff', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{resident.name}</div>
            <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.75)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Home className="w-3.5 h-3.5" /> Căn hộ {resident.apartment}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.375rem', flexShrink: 0 }}>
            <span style={{ background: 'rgba(255,255,255,0.22)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', padding: '0.2rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700 }}>
              {isFemale ? '♀ Nữ' : '♂ Nam'}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.3)', padding: '0.2rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 600 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff', display: 'inline-block' }} />
              {resident.status === 'ACTIVE' ? 'Đang cư trú' : 'Đã chuyển đi'}
            </span>
          </div>
        </div>
      </div>

      <div style={{ padding: '1.25rem 1.5rem 1.5rem' }}>
        {/* Info grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.625rem', marginBottom: '1.25rem' }}>
          {[
            { icon: <Phone className="w-3.5 h-3.5" />, label: 'Số điện thoại', value: resident.phone },
            { icon: <Mail className="w-3.5 h-3.5" />, label: 'Email', value: resident.email },
            { icon: <CreditCard className="w-3.5 h-3.5" />, label: 'CCCD/CMT', value: resident.idCard },
            { icon: <MapPin className="w-3.5 h-3.5" />, label: 'Căn hộ', value: resident.apartment },
            { icon: <Calendar className="w-3.5 h-3.5" />, label: 'Ngày vào cư trú', value: resident.joinDate },
            { icon: <UserCheck className="w-3.5 h-3.5" />, label: 'ID cư dân', value: resident.id, mono: true },
          ].map(f => (
            <div key={f.label} style={{ background: 'var(--surface-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem', border: '1px solid var(--surface-border)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                {f.icon} {f.label}
              </div>
              <div style={{ fontWeight: 600, fontSize: '0.85rem', fontFamily: (f as any).mono ? 'monospace' : undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.value}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.625rem' }}>
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
          <button className="btn btn-primary" onClick={onEdit}><Edit className="w-4 h-4" /> Chỉnh sửa</button>
        </div>
      </div>
    </Modal>
  );
}

/* ─────────── Form Modal (Create / Edit) ─────────── */
function ResidentFormModal({ resident, onClose, onSave }: {
  resident?: Resident; onClose: () => void; onSave: (r: Resident) => void;
}) {
  const isEdit = !!resident;
  const [form, setForm] = useState({
    name: resident?.name ?? '',
    apartment: resident?.apartment ?? '',
    phone: resident?.phone ?? '',
    email: resident?.email ?? '',
    idCard: resident?.idCard ?? '',
    gender: resident?.gender ?? 'MALE' as Resident['gender'],
    status: resident?.status ?? 'ACTIVE' as Resident['status'],
    joinDate: resident?.joinDate ?? new Date().toISOString().split('T')[0],
    avatar: resident?.avatar ?? '',
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isEdit) {
        const updated = await api.updateResident(resident!.id, form);
        onSave(updated);
      } else {
        const created = await api.createResident(form);
        onSave(created);
      }
      onClose();
    } finally { setSaving(false); }
  };

  const fields: { key: string; label: string; placeholder: string; type?: string; required?: boolean }[] = [
    { key: 'name', label: 'Họ và tên', placeholder: 'Nguyễn Văn A', required: true },
    { key: 'apartment', label: 'Số căn hộ', placeholder: 'A1-101', required: true },
    { key: 'phone', label: 'Số điện thoại', placeholder: '0901234567', required: true },
    { key: 'email', label: 'Email', placeholder: 'example@email.com', type: 'email' },
    { key: 'idCard', label: 'CCCD / CMT', placeholder: '001234567890', required: true },
    { key: 'joinDate', label: 'Ngày vào cư trú', placeholder: '', type: 'date', required: true },
  ];

  return (
    <Modal title={isEdit ? 'Chỉnh sửa cư dân' : 'Thêm cư dân mới'} onClose={onClose} width={560}>
      <form onSubmit={handleSubmit}>
        <div style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          {fields.map(f => (
            <div key={f.key} className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">{f.label} {f.required && <span style={{ color: 'var(--danger-color)' }}>*</span>}</label>
              <input
                className="form-input"
                type={f.type ?? 'text'}
                placeholder={f.placeholder}
                value={(form as any)[f.key]}
                onChange={e => set(f.key, e.target.value)}
                required={f.required}
              />
            </div>
          ))}

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Giới tính</label>
            <select className="form-input" value={form.gender} onChange={e => set('gender', e.target.value)}>
              <option value="MALE">Nam</option>
              <option value="FEMALE">Nữ</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Trạng thái</label>
            <select className="form-input" value={form.status} onChange={e => set('status', e.target.value)}>
              <option value="ACTIVE">Đang cư trú</option>
              <option value="MOVED_OUT">Đã chuyển đi</option>
            </select>
          </div>
        </div>

        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Thêm cư dân'}</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─────────── Delete Confirm ─────────── */
function ResidentDeleteModal({ resident, onClose, onConfirm }: { resident: Resident; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const handleDelete = async () => {
    setDeleting(true);
    await api.deleteResident(resident.id);
    onConfirm();
    onClose();
  };
  return (
    <Modal title="Xác nhận xóa cư dân" onClose={onClose} width={420}>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-color)', flexShrink: 0 }}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p style={{ fontWeight: 500, marginBottom: '0.375rem' }}>Xóa cư dân <b style={{ color: 'var(--danger-color)' }}>"{resident.name}"</b>?</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Hành động này không thể hoàn tác. Toàn bộ dữ liệu liên quan sẽ bị xóa vĩnh viễn.</p>
          </div>
        </div>
        <div style={{ background: 'var(--danger-light)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', border: '1px solid rgba(244,63,94,0.2)', marginBottom: '1.25rem', fontSize: '0.825rem', color: 'var(--danger-color)' }}>
          Căn hộ: <b>{resident.apartment}</b> · ID: <b style={{ fontFamily: 'monospace' }}>{resident.id}</b>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={onClose}>Hủy bỏ</button>
          <button className="btn" style={{ background: 'var(--danger-color)', color: 'white', boxShadow: '0 4px 14px rgba(244,63,94,0.35)' }} onClick={handleDelete} disabled={deleting}>
            {deleting ? <><RefreshCw className="w-4 h-4 spin" /> Đang xóa...</> : <><Trash2 className="w-4 h-4" /> Xác nhận xóa</>}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ─────────── Main Page ─────────── */
type ModalState =
  | { type: 'view'; resident: Resident }
  | { type: 'edit'; resident: Resident }
  | { type: 'delete'; resident: Resident }
  | { type: 'create' }
  | null;

export function ResidentManagementPage() {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const load = useCallback(async () => {
    setLoading(true);
    const data = await api.getResidents();
    setResidents(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = residents.filter(r =>
    (r.name.toLowerCase().includes(search.toLowerCase()) || r.apartment.toLowerCase().includes(search.toLowerCase())) &&
    (statusFilter ? r.status === statusFilter : true) &&
    (genderFilter ? r.gender === genderFilter : true)
  );

  const activeCount = residents.filter(r => r.status === 'ACTIVE').length;
  const movedOutCount = residents.filter(r => r.status === 'MOVED_OUT').length;
  const femaleCount = residents.filter(r => r.gender === 'FEMALE').length;

  const handleSave = (r: Resident) => {
    setResidents(prev => {
      const idx = prev.findIndex(x => x.id === r.id);
      return idx >= 0 ? prev.map(x => x.id === r.id ? r : x) : [r, ...prev];
    });
    showToast(modal?.type === 'edit' ? 'Cập nhật thông tin cư dân thành công.' : 'Thêm cư dân mới thành công.');
  };

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

      {/* Toast */}
      {toast && (
        <div className="fade-in" style={{ position: 'fixed', bottom: '2rem', right: '2rem', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {/* Modals */}
      {modal?.type === 'view' && <ResidentDetailModal resident={modal.resident} onClose={() => setModal(null)} onEdit={() => setModal({ type: 'edit', resident: modal.resident })} />}
      {modal?.type === 'edit' && <ResidentFormModal resident={modal.resident} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal?.type === 'create' && <ResidentFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal?.type === 'delete' && <ResidentDeleteModal resident={modal.resident} onClose={() => setModal(null)} onConfirm={() => { setResidents(p => p.filter(r => r.id !== modal.resident.id)); showToast('Đã xóa cư dân thành công.'); }} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Quản lý cư dân</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Quản lý thông tin và danh sách cư dân trong toà nhà</p>
        </div>
        <div style={{ display: 'flex', gap: '0.625rem' }}>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={handleRefresh}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới
          </button>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }}>
            <Download className="w-4 h-4" /> Xuất dữ liệu
          </button>
          <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.825rem' }} onClick={() => setModal({ type: 'create' })}>
            <Plus className="w-4 h-4" /> Thêm cư dân
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
        {[
          { label: 'Tổng cư dân', value: residents.length, icon: <Users className="w-4 h-4" />, color: 'var(--primary-color)', trend: '+8%' },
          { label: 'Đang cư trú', value: activeCount, icon: <UserCheck className="w-4 h-4" />, color: 'var(--success-color)', trend: '+3%' },
          { label: 'Đã chuyển đi', value: movedOutCount, icon: <UserX className="w-4 h-4" />, color: 'var(--text-muted)' },
          { label: 'Cư dân nữ', value: femaleCount, icon: <Users className="w-4 h-4" />, color: '#ec4899' },
        ].map(s => (
          <div key={s.label} style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.125rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', transition: 'box-shadow 0.2s, border-color 0.2s', cursor: 'default' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-md)'; (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border-hover)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = ''; (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border)'; }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{s.label}</span>
              <span style={{ color: s.color, background: `${s.color}1a`, padding: '0.35rem', borderRadius: 'var(--radius-sm)', display: 'flex' }}>{s.icon}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.875rem', fontWeight: 700, lineHeight: 1, color: s.color }}>{s.value}</span>
              {s.trend && <span style={{ fontSize: '0.75rem', color: 'var(--success-color)', display: 'flex', alignItems: 'center', fontWeight: 600, paddingBottom: '2px' }}><ArrowUpRight className="w-3 h-3" />{s.trend}</span>}
            </div>
          </div>
        ))}
      </div>

      {/* Table Card */}
      <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
        {/* Toolbar */}
        <div style={{ padding: '0.875rem 1.25rem', borderBottom: '1px solid var(--surface-border)', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 300 }}>
            <Search className="w-4 h-4" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input type="text" className="form-input" placeholder="Tìm theo tên hoặc căn hộ..."
              style={{ paddingLeft: '2.25rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', fontSize: '0.825rem' }}
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Filter className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
            <select className="form-input" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              style={{ appearance: 'none', cursor: 'pointer', fontSize: '0.825rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', minWidth: 150 }}>
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang cư trú</option>
              <option value="MOVED_OUT">Đã chuyển đi</option>
            </select>
          </div>

          <select className="form-input" value={genderFilter} onChange={e => setGenderFilter(e.target.value)}
            style={{ appearance: 'none', cursor: 'pointer', fontSize: '0.825rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', minWidth: 120 }}>
            <option value="">Tất cả GT</option>
            <option value="MALE">Nam</option>
            <option value="FEMALE">Nữ</option>
          </select>

          <div style={{ flex: 1 }} />
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{filtered.length} kết quả</span>
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, minWidth: 800 }}>
            <thead>
              <tr style={{ background: 'var(--input-bg)' }}>
                {['Cư dân', 'Căn hộ', 'Liên hệ', 'Giới tính', 'Trạng thái', 'Ngày vào', 'Thao tác'].map((h, i) => (
                  <th key={h} style={{ padding: '0.625rem 1rem', textAlign: i === 6 ? 'right' : 'left', borderBottom: '1px solid var(--surface-border)', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {[180, 80, 160, 60, 100, 90, 100].map((w, j) => (
                      <td key={j} style={{ padding: '0.875rem 1rem', borderBottom: '1px solid var(--surface-border)' }}>
                        <div className="skeleton skeleton-text" style={{ width: w, height: j === 0 ? 36 : 16 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  <Search className="w-8 h-8" style={{ margin: '0 auto 0.75rem', opacity: 0.4, display: 'block' }} />
                  Không tìm thấy cư dân nào phù hợp.
                </td></tr>
              ) : (
                filtered.map((r, idx) => {
                  const isLast = idx === filtered.length - 1;
                  const isFemale = r.gender === 'FEMALE';
                  return (
                    <tr key={r.id} style={{ transition: 'background 0.15s' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--surface-border)'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = ''; }}
                    >
                      <td style={{ padding: '0.75rem 1rem', borderBottom: isLast ? 'none' : '1px solid var(--surface-border)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          {r.avatar ? (
                            <img src={r.avatar} alt={r.name} style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: `2px solid ${isFemale ? 'rgba(236,72,153,0.3)' : 'rgba(59,130,246,0.3)'}`, flexShrink: 0 }} />
                          ) : (
                            <div style={{ width: 34, height: 34, borderRadius: '50%', background: isFemale ? 'rgba(236,72,153,0.1)' : 'rgba(59,130,246,0.1)', border: `1px solid ${isFemale ? 'rgba(236,72,153,0.25)' : 'rgba(59,130,246,0.25)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: isFemale ? '#ec4899' : '#3b82f6', fontWeight: 700, flexShrink: 0 }}>
                              {r.name.charAt(0)}
                            </div>
                          )}
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{r.name}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{r.id}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '0.75rem 1rem', borderBottom: isLast ? 'none' : '1px solid var(--surface-border)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--primary-color)' }}>
                          <Home className="w-3.5 h-3.5" /> {r.apartment}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem 1rem', borderBottom: isLast ? 'none' : '1px solid var(--surface-border)' }}>
                        <div style={{ fontSize: '0.825rem', color: 'var(--text-primary)', marginBottom: '0.2rem' }}>{r.phone}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.email}</div>
                      </td>
                      <td style={{ padding: '0.75rem 1rem', borderBottom: isLast ? 'none' : '1px solid var(--surface-border)' }}>
                        <GenderBadge gender={r.gender} />
                      </td>
                      <td style={{ padding: '0.75rem 1rem', borderBottom: isLast ? 'none' : '1px solid var(--surface-border)' }}>
                        <StatusBadge status={r.status} />
                      </td>
                      <td style={{ padding: '0.75rem 1rem', borderBottom: isLast ? 'none' : '1px solid var(--surface-border)', color: 'var(--text-secondary)', fontSize: '0.825rem' }}>
                        {r.joinDate}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', borderBottom: isLast ? 'none' : '1px solid var(--surface-border)', textAlign: 'right' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.125rem' }}>
                          <button className="btn-icon" title="Xem chi tiết" onClick={() => setModal({ type: 'view', resident: r })}>
                            <Eye className="w-4 h-4" />
                          </button>
                          <button className="btn-icon" title="Chỉnh sửa" onClick={() => setModal({ type: 'edit', resident: r })}>
                            <Edit className="w-4 h-4" />
                          </button>
                          <button className="btn-icon" title="Xóa cư dân" style={{ color: 'var(--danger-color)' }} onClick={() => setModal({ type: 'delete', resident: r })}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div style={{ padding: '0.75rem 1.25rem', borderTop: '1px solid var(--surface-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.775rem', color: 'var(--text-muted)' }}>
            Hiển thị <b style={{ color: 'var(--text-secondary)' }}>{filtered.length}</b> / <b style={{ color: 'var(--text-secondary)' }}>{residents.length}</b> cư dân
          </span>
          <div style={{ display: 'flex', gap: '0.375rem', alignItems: 'center' }}>
            <button className="btn-icon" disabled style={{ opacity: 0.4 }}><ChevronLeft className="w-4 h-4" /></button>
            <button className="btn btn-secondary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.775rem', fontWeight: 700, color: 'var(--primary-color)', borderColor: 'var(--primary-color)' }}>1</button>
            <button className="btn-icon" disabled style={{ opacity: 0.4 }}><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
