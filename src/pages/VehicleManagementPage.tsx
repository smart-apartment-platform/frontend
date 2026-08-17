import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { api, type Vehicle } from '../mocks/api';
import {
  Car, Bike, Search, Plus, Edit, Trash2, X, Save,
  RefreshCw, AlertTriangle, CheckCircle2,
  Calendar, User, Home, Filter, ShieldCheck, Clock, ShieldAlert
} from 'lucide-react';

/* ─── Config ─── */
const TYPE_CFG = {
  CAR: { icon: Car, label: 'Ô tô', color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
  MOTORBIKE: { icon: Bike, label: 'Xe máy', color: '#ec4899', bg: 'rgba(236,72,153,0.1)' },
  BICYCLE: { icon: Bike, label: 'Xe đạp', color: '#10b981', bg: 'rgba(16,185,129,0.1)' }, // Using Bike for bicycle as fallback
} as const;

const STATUS_CFG = {
  REGISTERED: { icon: ShieldCheck, label: 'Đã đăng ký', color: '#10b981', bg: 'rgba(16,185,129,0.15)' },
  EXPIRED: { icon: ShieldAlert, label: 'Hết hạn', color: '#f43f5e', bg: 'rgba(244,63,94,0.15)' },
  PENDING: { icon: Clock, label: 'Chờ duyệt', color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
} as const;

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
      <div className="fade-in" style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', boxShadow: '0 32px 64px rgba(0,0,0,0.35)', width: '100%', maxWidth: width, maxHeight: '90vh', overflowY: 'auto', overflow: 'hidden' }}>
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
function VehicleListItem({ veh, onEdit, onDelete }: { veh: Vehicle; onEdit: () => void; onDelete: () => void }) {
  const typeCfg = TYPE_CFG[veh.type];
  const statCfg = STATUS_CFG[veh.status];

  return (
    <div className="fade-in" style={{
      background: 'var(--surface-solid)', border: '1px solid var(--surface-border)',
      borderRadius: 'var(--radius-lg)', padding: '1.25rem 1.5rem',
      display: 'flex', alignItems: 'center', gap: '1.5rem',
      transition: 'all 0.2s', cursor: 'default',
    }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border-hover)'; (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-sm)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border)'; (e.currentTarget as HTMLElement).style.boxShadow = 'none'; }}
    >
      {/* License Plate Badge */}
      <div style={{
        background: veh.type === 'MOTORBIKE' ? '#fde047' : '#ffffff', // Yellow plate for bikes optionally, or white for cars
        border: '2px solid #333', borderRadius: '4px', padding: '0.5rem 1rem',
        minWidth: 140, textAlign: 'center', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.1)'
      }}>
        <div style={{ fontSize: '1.25rem', fontWeight: 900, fontFamily: 'monospace', color: '#111', letterSpacing: '2px', lineHeight: 1 }}>
          {veh.licensePlate}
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
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexShrink: 0 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem', width: 120 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700, background: statCfg.bg, color: statCfg.color }}>
            <statCfg.icon className="w-3.5 h-3.5" />
            {statCfg.label}
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Từ {veh.registerDate}</span>
        </div>

        <div style={{ display: 'flex', gap: '0.25rem', paddingLeft: '1rem', borderLeft: '1px solid var(--surface-border)' }}>
          <button className="btn-icon" onClick={onEdit}><Edit className="w-4 h-4" /></button>
          <button className="btn-icon" style={{ color: 'var(--danger-color)' }} onClick={onDelete}><Trash2 className="w-4 h-4" /></button>
        </div>
      </div>
    </div>
  );
}

/* ─── Form Modal ─── */
function VehicleFormModal({ veh, onClose, onSave }: { veh?: Vehicle; onClose: () => void; onSave: (v: Vehicle) => void }) {
  const isEdit = !!veh;
  const [form, setForm] = useState({
    licensePlate: veh?.licensePlate ?? '',
    type: veh?.type ?? 'MOTORBIKE' as Vehicle['type'],
    brand: veh?.brand ?? '',
    color: veh?.color ?? '',
    ownerName: veh?.ownerName ?? '',
    apartment: veh?.apartment ?? '',
    status: veh?.status ?? 'REGISTERED' as Vehicle['status'],
    registerDate: veh?.registerDate ?? new Date().toISOString().split('T')[0],
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const result = isEdit ? await api.updateVehicle(veh!.id, form) : await api.createVehicle(form);
      onSave(result);
      onClose();
    } finally { setSaving(false); }
  };

  return (
    <Modal title={isEdit ? 'Chỉnh sửa phương tiện' : 'Thêm phương tiện mới'} onClose={onClose} width={560}>
      <form onSubmit={handleSubmit}>
        <div style={{ padding: '1.25rem 1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
          {[
            { k: 'licensePlate', l: 'Biển số xe', p: '29A-123.45', r: true },
            { k: 'type', l: 'Loại xe', select: [{v:'CAR', l:'Ô tô'}, {v:'MOTORBIKE', l:'Xe máy'}, {v:'BICYCLE', l:'Xe đạp'}], r: true },
            { k: 'brand', l: 'Hãng xe', p: 'Honda, Toyota...', r: true },
            { k: 'color', l: 'Màu sắc', p: 'Đen, Trắng...', r: true },
            { k: 'ownerName', l: 'Tên chủ xe', p: 'Nguyễn Văn A', r: true },
            { k: 'apartment', l: 'Căn hộ', p: 'A-101', r: true },
            { k: 'status', l: 'Trạng thái', select: [{v:'REGISTERED', l:'Đã đăng ký'}, {v:'PENDING', l:'Chờ duyệt'}, {v:'EXPIRED', l:'Hết hạn'}], r: true },
            { k: 'registerDate', l: 'Ngày đăng ký', type: 'date', r: true },
          ].map(f => (
            <div key={f.k} className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">{f.l} {f.r && <span style={{ color: 'var(--danger-color)' }}>*</span>}</label>
              {f.select ? (
                <select className="form-input" value={(form as any)[f.k]} onChange={e => set(f.k, e.target.value)} required>
                  {f.select.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
                </select>
              ) : (
                <input className="form-input" type={f.type || 'text'} placeholder={f.p} value={(form as any)[f.k]} onChange={e => set(f.k, e.target.value)} required={!!f.r} />
              )}
            </div>
          ))}
        </div>
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Thêm phương tiện'}</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─── Delete Confirm ─── */
function DeleteModal({ veh, onClose, onConfirm }: { veh: Vehicle; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const handle = async () => { setDeleting(true); await api.deleteVehicle(veh.id); onConfirm(); onClose(); };
  return (
    <Modal title="Xác nhận xóa phương tiện" onClose={onClose} width={420}>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-color)', flexShrink: 0 }}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p style={{ fontWeight: 500, marginBottom: '0.375rem' }}>Xóa xe mang biển số <b style={{ color: 'var(--danger-color)' }}>"{veh.licensePlate}"</b>?</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Hành động này không thể hoàn tác.</p>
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

/* ─── Main Page ─── */
export function VehicleManagementPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<Vehicle | null>(null);
  const [toast, setToast] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const load = useCallback(async () => {
    setLoading(true);
    const data = await api.getVehicles();
    setVehicles(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = vehicles.filter(v =>
    (v.licensePlate.toLowerCase().includes(search.toLowerCase()) || v.ownerName.toLowerCase().includes(search.toLowerCase()) || v.apartment.toLowerCase().includes(search.toLowerCase())) &&
    (typeFilter ? v.type === typeFilter : true) &&
    (statusFilter ? v.status === statusFilter : true)
  );

  const handleSave = (v: Vehicle) => {
    setVehicles(prev => {
      const idx = prev.findIndex(x => x.id === v.id);
      return idx >= 0 ? prev.map(x => x.id === v.id ? v : x) : [v, ...prev];
    });
    showToast(modal === 'edit' ? 'Đã cập nhật phương tiện thành công.' : 'Đã thêm phương tiện mới.');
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

      {modal === 'create' && <VehicleFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <VehicleFormModal veh={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'delete' && selected && <DeleteModal veh={selected} onClose={() => setModal(null)} onConfirm={handleDelete} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Quản lý phương tiện</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Danh sách các phương tiện đã đăng ký đỗ tại tòa nhà</p>
        </div>
        <div style={{ display: 'flex', gap: '0.625rem' }}>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={handleRefresh}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} />
          </button>
          <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.825rem' }} onClick={() => setModal('create')}>
            <Plus className="w-4 h-4" /> Đăng ký xe mới
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
        {[
          { label: 'Tổng xe đăng ký', value: vehicles.length, icon: <Car className="w-4 h-4" />, color: 'var(--primary-color)' },
          { label: 'Ô tô', value: carsCount, icon: <Car className="w-4 h-4" />, color: '#3b82f6' },
          { label: 'Xe máy', value: motoCount, icon: <Bike className="w-4 h-4" />, color: '#ec4899' },
          { label: 'Xe cần duyệt', value: vehicles.filter(v => v.status === 'PENDING').length, icon: <Clock className="w-4 h-4" />, color: '#f59e0b' },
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
          <option value="REGISTERED">Đã đăng ký</option>
          <option value="PENDING">Chờ duyệt</option>
          <option value="EXPIRED">Hết hạn</option>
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
            />
          ))
        )}
      </div>

    </div>
  );
}
