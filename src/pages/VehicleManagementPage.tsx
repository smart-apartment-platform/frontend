import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { vehiclesApi, type LicensePlateColor, type Vehicle, type VehicleInput } from '../api/vehicles';
import { residentsApi, type Resident } from '../api/residents';
import { ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import {
  Car, Bike, Search, Plus, Edit, Trash2, X, Save, RefreshCw, AlertTriangle,
  CheckCircle2, User, Home, ShieldCheck, Clock, ShieldAlert
} from 'lucide-react';

/* ─── Config ─── */
const TYPE_CFG = {
  CAR: { icon: Car, label: 'Ô tô', color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
  MOTORBIKE: { icon: Bike, label: 'Xe máy', color: '#ec4899', bg: 'rgba(236,72,153,0.1)' },
  BICYCLE: { icon: Bike, label: 'Xe đạp', color: '#10b981', bg: 'rgba(16,185,129,0.1)' }, // Using Bike for bicycle as fallback
} as const;

const STATUS_CFG = {
  APPROVED: { icon: ShieldCheck, label: 'Đã duyệt', color: '#10b981', bg: 'rgba(16,185,129,0.15)' },
  REJECTED: { icon: ShieldAlert, label: 'Từ chối', color: '#f43f5e', bg: 'rgba(244,63,94,0.15)' },
  PENDING: { icon: Clock, label: 'Chờ duyệt', color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
} as const;

const PLATE_COLOR_CFG: Record<LicensePlateColor, { background: string; color: string }> = {
  WHITE: { background: '#ffffff', color: '#111827' },
  YELLOW: { background: '#fde047', color: '#111827' },
  BLUE: { background: '#2563eb', color: '#ffffff' },
  RED: { background: '#ef4444', color: '#ffffff' },
};

function errorText(error: unknown) {
  return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.';
}

/* ─── Modal portal ─── */
function Modal({ title, onClose, children, width = 520 }: { title?: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', h);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', h); };
  }, [onClose]);
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fade-in" style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', boxShadow: '0 32px 64px rgba(0,0,0,0.35)', width: '100%', maxWidth: width, maxHeight: '90vh', overflowY: 'auto' }}>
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

/* ─── Vehicle List Item ─── */
function VehicleListItem({ veh, onEdit, onDelete, onApprove, onReject, saving }: { veh: Vehicle; onEdit: () => void; onDelete: () => void; onApprove: () => void; onReject: () => void; saving: boolean }) {
  const typeCfg = TYPE_CFG[veh.type];
  const statCfg = STATUS_CFG[veh.status];
  const plateCfg = veh.licensePlate ? PLATE_COLOR_CFG[veh.licensePlateColor ?? 'WHITE'] : null;

  return (
    <div className="fade-in" style={{
      background: 'var(--surface-solid)', border: '1px solid var(--surface-border)',
      borderRadius: 'var(--radius-lg)', padding: '1.25rem 1.5rem',
      display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap',
      transition: 'all 0.2s', cursor: 'default',
    }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border-hover)'; (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-sm)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border)'; (e.currentTarget as HTMLElement).style.boxShadow = 'none'; }}
    >
      {/* License Plate Badge */}
      <div style={{
        background: plateCfg?.background ?? 'var(--surface-color)',
        border: '2px solid #333', borderRadius: '4px', padding: '0.45rem 1rem',
        minWidth: 140, textAlign: 'center', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.1)',
        color: plateCfg?.color ?? 'var(--text-muted)',
      }}>
        <div style={{ fontSize: '1.25rem', fontWeight: 900, fontFamily: 'monospace', color: 'inherit', letterSpacing: '2px', lineHeight: 1 }}>
          {veh.licensePlate ?? 'Không có biển số'}
        </div>
      </div>

      {/* Type Info */}
      <div style={{ flex: 1, minWidth: 200 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
          <typeCfg.icon className="w-4 h-4" style={{ color: typeCfg.color }} />
          <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>{veh.brand}</span>
          <span style={{ fontSize: '0.75rem', padding: '0.1rem 0.5rem', borderRadius: '1rem', background: 'var(--surface-color)', border: '1px solid var(--surface-border)', color: 'var(--text-muted)' }}>
            Màu: {veh.color}
          </span>
        </div>
        <div style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>{typeCfg.label}</div>
      </div>

      {/* Owner Info */}
      <div style={{ flex: 1.5, minWidth: 200, display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
          <User className="w-4 h-4" style={{ color: 'var(--text-muted)' }} /> {veh.ownerName}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.825rem', color: 'var(--text-muted)' }}>
          <Home className="w-4 h-4" /> Căn hộ {veh.apartment}
        </div>
      </div>

      {/* Status & Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexShrink: 0, marginLeft: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem', width: 120 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700, background: statCfg.bg, color: statCfg.color }}>
            <statCfg.icon className="w-3.5 h-3.5" />
            {statCfg.label}
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Từ {veh.registerDate}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', paddingLeft: '1rem', borderLeft: '1px solid var(--surface-border)' }}>
          {veh.status === 'PENDING' && <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" style={{ padding: '.5rem .7rem', fontSize: '.78rem' }} disabled={saving} onClick={onApprove}><CheckCircle2 className="w-4 h-4" /> Duyệt</button>
            <button className="btn btn-secondary" style={{ padding: '.5rem .7rem', fontSize: '.78rem', color: 'var(--danger-color)' }} disabled={saving} onClick={onReject}><ShieldAlert className="w-4 h-4" /> Từ chối</button>
          </div>}
          <div style={{ display: 'flex', gap: '0.25rem' }}>
            <button className="btn-icon" aria-label={`Chỉnh sửa phương tiện ${veh.licensePlate ?? 'xe đạp'}`} title="Chỉnh sửa" disabled={saving} onClick={onEdit}><Edit className="w-4 h-4" /></button>
            <button className="btn-icon" aria-label={`Xóa phương tiện ${veh.licensePlate ?? 'xe đạp'}`} title="Xóa" style={{ color: 'var(--danger-color)' }} disabled={saving} onClick={onDelete}><Trash2 className="w-4 h-4" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Form Modal ─── */
function VehicleFormModal({ veh, residents, onClose, onSave }: { veh?: Vehicle; residents: Resident[]; onClose: () => void; onSave: (v: Vehicle) => void }) {
  const isEdit = !!veh;
  const eligibleResidents = residents.filter(resident => resident.userId && (resident.status === 'ACTIVE' || resident.userId === veh?.userId));
  const [form, setForm] = useState<VehicleInput>({
    userId: veh?.userId ?? eligibleResidents[0]?.userId ?? '',
    vehicleType: veh?.type ?? 'MOTORBIKE',
    brand: veh?.brand ?? '',
    color: veh?.color ?? '',
    licensePlate: veh?.licensePlate ?? '',
    licensePlateColor: veh?.licensePlateColor ?? (veh?.licensePlate ? 'WHITE' : null),
    status: veh?.status ?? 'PENDING',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const owner = eligibleResidents.find(resident => resident.userId === form.userId);
  const plateRequired = form.vehicleType !== 'BICYCLE';
  const vehicleInfoChanged = isEdit && (form.userId !== veh!.userId
    || form.vehicleType !== veh!.type
    || form.brand.trim() !== veh!.brand.trim()
    || form.color.trim() !== veh!.color.trim()
    || (form.licensePlate ?? '').trim().toUpperCase() !== (veh!.licensePlate ?? '').trim().toUpperCase()
    || form.licensePlateColor !== veh!.licensePlateColor);
  const set = <K extends keyof VehicleInput,>(key: K, value: VehicleInput[K]) => setForm(current => ({ ...current, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.userId) { setError('Vui lòng chọn cư dân sở hữu phương tiện.'); return; }
    if (plateRequired && !(form.licensePlate ?? '').trim()) { setError('Ô tô và xe máy phải có biển số xe.'); return; }
    setSaving(true);
    setError('');
    try {
      const payload = { ...form, status: isEdit ? (vehicleInfoChanged ? 'PENDING' : veh!.status) : 'PENDING' } satisfies VehicleInput;
      const result = isEdit ? await vehiclesApi.update(veh!.id, payload) : await vehiclesApi.create(payload);
      onSave(result);
      onClose();
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  };

  return (
    <Modal title={isEdit ? 'Chỉnh sửa phương tiện' : 'Thêm phương tiện cho cư dân'} onClose={onClose} width={560}>
      <form onSubmit={handleSubmit}>
        <div style={{ margin: '1.25rem 1.5rem 0', padding: '.8rem .9rem', borderRadius: 'var(--radius-md)', background: 'var(--primary-light)', color: 'var(--text-secondary)', fontSize: '.82rem' }}>
          <ShieldCheck className="w-4 h-4" style={{ verticalAlign: '-.15em', marginRight: '.35rem', color: 'var(--primary-color)' }} />
          {isEdit && vehicleInfoChanged ? 'Thông tin thay đổi sẽ quay về trạng thái Chờ duyệt để ban quản lý kiểm tra lại.' : 'Phương tiện mới luôn được lưu ở trạng thái Chờ duyệt. Ban quản lý sẽ là người quyết định duyệt hoặc từ chối.'}
        </div>
        <div style={{ padding: '1.25rem 1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
          {plateRequired ? <><label className="form-group" style={{ marginBottom: 0 }}>Biển số xe <span style={{ color: 'var(--danger-color)' }}>*</span><input className="form-input" placeholder={form.vehicleType === 'MOTORBIKE' ? '59A1-123.45' : '30A-123.45'} value={form.licensePlate ?? ''} onChange={e => set('licensePlate', e.target.value)} required /></label><label className="form-group" style={{ marginBottom: 0 }}>Màu biển số <span style={{ color: 'var(--danger-color)' }}>*</span><select className="form-input" value={form.licensePlateColor ?? 'WHITE'} onChange={e => set('licensePlateColor', e.target.value as LicensePlateColor)} required><option value="WHITE">Trắng · cá nhân</option><option value="YELLOW">Vàng · kinh doanh</option><option value="BLUE">Xanh · cơ quan</option><option value="RED">Đỏ · đặc thù</option></select></label></> : <div style={{ gridColumn: '1 / 3', padding: '.75rem 0', color: 'var(--text-muted)', fontSize: '.78rem' }}>Xe đạp không cần biển số hoặc màu biển số.</div>}
          <label className="form-group" style={{ marginBottom: 0 }}>Loại xe <span style={{ color: 'var(--danger-color)' }}>*</span><select className="form-input" value={form.vehicleType} onChange={e => { const vehicleType = e.target.value as VehicleInput['vehicleType']; setForm(current => ({ ...current, vehicleType, licensePlate: vehicleType === 'BICYCLE' ? null : current.licensePlate, licensePlateColor: vehicleType === 'BICYCLE' ? null : current.licensePlateColor ?? 'WHITE' })); }} required><option value="CAR">Ô tô</option><option value="MOTORBIKE">Xe máy</option><option value="BICYCLE">Xe đạp</option></select></label>
          <label className="form-group" style={{ marginBottom: 0 }}>Hãng xe<input className="form-input" placeholder="Honda, Toyota…" value={form.brand} onChange={e => set('brand', e.target.value)} /></label>
          <label className="form-group" style={{ marginBottom: 0 }}>Màu sắc<input className="form-input" placeholder="Đen, Trắng…" value={form.color} onChange={e => set('color', e.target.value)} /></label>
          <label className="form-group" style={{ marginBottom: 0, gridColumn: '1 / 3' }}>Cư dân sở hữu <span style={{ color: 'var(--danger-color)' }}>*</span><select className="form-input" value={form.userId} onChange={e => set('userId', e.target.value)} required><option value="">Chọn cư dân…</option>{eligibleResidents.map(resident => <option key={resident.userId} value={resident.userId!}>{resident.name} · Căn hộ {resident.apartment}</option>)}</select></label>
          <label className="form-group" style={{ marginBottom: 0 }}>Căn hộ<input className="form-input" value={owner?.apartment ?? veh?.apartment ?? '—'} readOnly disabled /></label>
          <div className="form-group" style={{ marginBottom: 0 }}><span style={{ display: 'block', marginBottom: '.5rem' }}>Trạng thái</span><div style={{ minHeight: 46, display: 'flex', alignItems: 'center', padding: '.65rem .8rem', borderRadius: 'var(--radius-md)', background: 'var(--input-bg)', border: '1px solid var(--surface-border)' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '.35rem', color: STATUS_CFG[form.status].color, fontWeight: 700, fontSize: '.82rem' }}><Clock className="w-4 h-4" /> {STATUS_CFG[form.status].label}</span></div></div>
          <label className="form-group" style={{ marginBottom: 0 }}>Ngày đăng ký<input className="form-input" value={veh?.registerDate ?? 'Tự động khi lưu'} readOnly disabled /></label>
        </div>
        {!eligibleResidents.length && <div style={{ margin: '0 1.5rem 1rem', padding: '.75rem', borderRadius: 'var(--radius-md)', background: 'var(--warning-light)', color: 'var(--warning-color)', fontSize: '.82rem' }}>Chưa có cư dân đang ở được liên kết tài khoản để gán phương tiện.</div>}
        {error && <div style={{ margin: '0 1.5rem 1rem', padding: '.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--danger-color)', background: 'var(--danger-light)', color: 'var(--danger-color)', fontSize: '.82rem' }}><AlertTriangle className="w-4 h-4" style={{ verticalAlign: '-.15em', marginRight: '.35rem' }} />{error}</div>}
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !eligibleResidents.length}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? (vehicleInfoChanged ? 'Lưu và chờ duyệt lại' : 'Lưu thay đổi') : 'Thêm vào danh sách chờ duyệt'}</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─── Delete Confirm ─── */
function DeleteModal({ veh, onClose, onConfirm }: { veh: Vehicle; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const handle = async () => { setDeleting(true); setError(''); try { await vehiclesApi.remove(veh.id); onConfirm(); onClose(); } catch (err) { setError(errorText(err)); } finally { setDeleting(false); } };
  return (
    <Modal title="Xác nhận xóa phương tiện" onClose={onClose} width={420}>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-color)', flexShrink: 0 }}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p style={{ fontWeight: 500, marginBottom: '0.375rem' }}>Xóa phương tiện <b style={{ color: 'var(--danger-color)' }}>&quot;{veh.licensePlate ?? 'xe đạp không có biển số'}&quot;</b>?</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Hành động này không thể hoàn tác.</p>
          </div>
        </div>
        {error && <p style={{ color: 'var(--danger-color)', fontSize: '.82rem' }}>{error}</p>}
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

/* ─── Main Page ─── */
export function VehicleManagementPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<Vehicle | null>(null);
  const { toast, showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const [savingId, setSavingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vehicleData, residentData] = await Promise.all([vehiclesApi.list(), residentsApi.list()]);
      setVehicles(vehicleData);
      setResidents(residentData);
    } catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); try { await load(); } finally { setRefreshing(false); } };

  const filtered = vehicles.filter(v =>
    ((v.licensePlate ?? '').toLowerCase().includes(search.toLowerCase()) || v.ownerName.toLowerCase().includes(search.toLowerCase()) || v.apartment.toLowerCase().includes(search.toLowerCase())) &&
    (typeFilter ? v.type === typeFilter : true) &&
    (statusFilter ? v.status === statusFilter : true)
  );

  const handleSave = (v: Vehicle) => {
    setVehicles(prev => {
      const idx = prev.findIndex(x => x.id === v.id);
      return idx >= 0 ? prev.map(x => x.id === v.id ? v : x) : [v, ...prev];
    });
    const returnedToPending = modal === 'edit' && selected?.status === 'APPROVED' && v.status === 'PENDING';
    showToast(modal === 'edit'
      ? (returnedToPending ? 'Đã cập nhật. Phương tiện đang chờ ban quản lý duyệt lại.' : 'Đã cập nhật phương tiện thành công.')
      : 'Đã thêm phương tiện vào danh sách chờ duyệt.');
  };

  const updateVehicleStatus = async (veh: Vehicle, status: 'APPROVED' | 'REJECTED') => {
    const reason = status === 'REJECTED' ? window.prompt('Nhập lý do từ chối để cư dân biết cách bổ sung/sửa lại hồ sơ:')?.trim() : undefined;
    if (status === 'REJECTED' && !reason) return;
    if (status === 'REJECTED' && !window.confirm(`Từ chối đăng ký phương tiện ${veh.licensePlate ?? 'xe đạp không có biển số'} của ${veh.ownerName}?`)) return;
    setSavingId(veh.id);
    setError('');
    try {
      const updated = await vehiclesApi.updateStatus(veh.id, status, reason);
      setVehicles(current => current.map(item => item.id === updated.id ? updated : item));
      showToast(status === 'APPROVED' ? 'Đã duyệt phương tiện.' : 'Đã từ chối đăng ký phương tiện.');
    } catch (err) { setError(errorText(err)); }
    finally { setSavingId(''); }
  };

  const handleDelete = () => {
    setVehicles(prev => prev.filter(v => v.id !== selected?.id));
    setSelected(null);
    showToast('Đã xóa phương tiện thành công.');
  };

  const carsCount = vehicles.filter(v => v.type === 'CAR').length;
  const motoCount = vehicles.filter(v => v.type === 'MOTORBIKE').length;

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

      {toast && (
        <div className="fade-in" style={{ position: 'fixed', bottom: '2rem', right: '2rem', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {modal === 'create' && <VehicleFormModal residents={residents} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <VehicleFormModal veh={selected} residents={residents} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'delete' && selected && <DeleteModal veh={selected} onClose={() => setModal(null)} onConfirm={handleDelete} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Duyệt & quản lý phương tiện</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Ban quản lý duyệt đăng ký của cư dân trước khi bảo vệ cho phép phương tiện ra vào.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.625rem' }}>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={handleRefresh}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} />
          </button>
          <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.825rem' }} onClick={() => setModal('create')}>
            <Plus className="w-4 h-4" /> Thêm phương tiện
          </button>
        </div>
      </div>

      <div className="solid-panel" style={{ display: 'flex', alignItems: 'flex-start', gap: '.75rem', padding: '1rem 1.1rem' }}>
        <ShieldCheck className="w-5 h-5" style={{ color: 'var(--primary-color)', flexShrink: 0, marginTop: '.1rem' }} />
        <div style={{ fontSize: '.84rem', lineHeight: 1.55 }}>
          <b>Quy trình duyệt</b>
          <div style={{ color: 'var(--text-secondary)' }}>Cư dân đăng ký tại Cổng cư dân → phương tiện ở trạng thái <b>Chờ duyệt</b> → ban quản lý chọn <b>Duyệt</b> hoặc <b>Từ chối</b> → bảo vệ chỉ tra cứu được phương tiện đã duyệt.</div>
        </div>
      </div>

      {error && <div style={{ padding: '.75rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--danger-color)', background: 'var(--danger-light)', color: 'var(--danger-color)', fontSize: '.85rem' }}><AlertTriangle className="w-4 h-4" style={{ verticalAlign: '-.15em', marginRight: '.35rem' }} />{error}</div>}

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '1rem' }}>
        {[
          { label: 'Tổng xe đăng ký', value: vehicles.length, icon: <Car className="w-4 h-4" />, color: 'var(--primary-color)' },
          { label: 'Ô tô', value: carsCount, icon: <Car className="w-4 h-4" />, color: '#3b82f6' },
          { label: 'Xe máy', value: motoCount, icon: <Bike className="w-4 h-4" />, color: '#ec4899' },
          { label: 'Chờ ban quản lý duyệt', value: vehicles.filter(v => v.status === 'PENDING').length, icon: <Clock className="w-4 h-4" />, color: '#f59e0b' },
          { label: 'Đã duyệt', value: vehicles.filter(v => v.status === 'APPROVED').length, icon: <ShieldCheck className="w-4 h-4" />, color: '#10b981' },
          { label: 'Từ chối', value: vehicles.filter(v => v.status === 'REJECTED').length, icon: <ShieldAlert className="w-4 h-4" />, color: '#f43f5e' },
        ].map(s => (
          <div key={s.label} style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.125rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{s.label}</span>
              <span style={{ color: s.color, background: `${s.color}1a`, padding: '0.35rem', borderRadius: 'var(--radius-sm)', display: 'flex' }}>{s.icon}</span>
            </div>
            <div style={{ fontSize: '1.875rem', fontWeight: 700, lineHeight: 1, color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '1rem', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)' }}>
        <div style={{ position: 'relative', flex: '0 0 auto' }}>
          <Search className="w-4 h-4" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input type="text" className="form-input" placeholder="Tìm biển số, chủ xe, căn hộ..." value={search} onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '2.25rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', fontSize: '0.825rem', width: 260 }} />
        </div>

        <select className="form-input" value={typeFilter} onChange={e => setTypeFilter(e.target.value)} style={{ padding: '0.5rem', fontSize: '0.825rem', minWidth: 150 }}>
          <option value="">Tất cả loại xe</option>
          <option value="CAR">Ô tô</option>
          <option value="MOTORBIKE">Xe máy</option>
          <option value="BICYCLE">Xe đạp</option>
        </select>

        <select className="form-input" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ padding: '0.5rem', fontSize: '0.825rem', minWidth: 160 }}>
          <option value="">Tất cả trạng thái</option>
          <option value="APPROVED">Đã duyệt</option>
          <option value="PENDING">Chờ ban quản lý duyệt</option>
          <option value="REJECTED">Từ chối</option>
        </select>

        <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Hiển thị {filtered.length} kết quả</span>
      </div>

      {/* List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem 1.5rem', height: 86 }}>
              <div className="skeleton skeleton-text" style={{ width: '100%', height: '100%' }} />
            </div>
          ))
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)' }}>
            <Car className="w-12 h-12" style={{ margin: '0 auto 1rem', opacity: 0.3, display: 'block' }} />
            Không tìm thấy phương tiện nào phù hợp.
          </div>
        ) : (
          filtered.map(veh => (
            <VehicleListItem
              key={veh.id} veh={veh}
              onEdit={() => { setSelected(veh); setModal('edit'); }}
              onDelete={() => { setSelected(veh); setModal('delete'); }}
              onApprove={() => void updateVehicleStatus(veh, 'APPROVED')}
              onReject={() => void updateVehicleStatus(veh, 'REJECTED')}
              saving={savingId === veh.id}
            />
          ))
        )}
      </div>

    </div>
  );
}
