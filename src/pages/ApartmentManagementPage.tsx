import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import {
  Home, Building2, Users, Wrench, Search, Plus, Edit, Trash2, X, Save,
  RefreshCw, AlertTriangle, BedDouble, Bath, SquareEqual, DollarSign,
  CheckCircle2, SlidersHorizontal
} from 'lucide-react';

/* ─── Status config ─── */
const STATUS_CFG = {
  OCCUPIED:    { label: 'Đã có người ở', color: '#6366f1', bg: 'rgba(99,102,241,0.12)', border: 'rgba(99,102,241,0.3)',  dot: '#6366f1', icon: Users },
  VACANT:      { label: 'Còn trống',     color: '#10b981', bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.3)',  dot: '#10b981', icon: Home },
  MAINTENANCE: { label: 'Đang bảo trì',  color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.3)',  dot: '#f59e0b', icon: Wrench },
} as const;

const BLOCK_COLORS: Record<string, string> = { A1: '#6366f1', B2: '#ec4899', C3: '#10b981', D4: '#f59e0b' };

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

/* ─── Apartment Card ─── */
function ApartmentCard({ apt, selected, onClick }: { apt: Apartment; selected: boolean; onClick: () => void }) {
  const cfg = STATUS_CFG[apt.status];
  const blockColor = BLOCK_COLORS[apt.block] ?? 'var(--primary-color)';

  return (
    <div
      onClick={onClick}
      style={{
        background: selected ? `${blockColor}0d` : 'var(--surface-solid)',
        border: `2px solid ${selected ? blockColor : 'var(--surface-border)'}`,
        borderRadius: 'var(--radius-lg)', padding: '1.125rem', cursor: 'pointer',
        transition: 'all 0.18s cubic-bezier(0.4,0,0.2,1)', position: 'relative', overflow: 'hidden',
        boxShadow: selected ? `0 0 0 1px ${blockColor}44, 0 4px 16px ${blockColor}22` : 'var(--shadow-sm)',
      }}
      onMouseEnter={e => { if (!selected) (e.currentTarget as HTMLElement).style.borderColor = blockColor + '66'; (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; }}
      onMouseLeave={e => { if (!selected) (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border)'; (e.currentTarget as HTMLElement).style.transform = ''; }}
    >
      {/* Block badge */}
      <div style={{ position: 'absolute', top: 0, right: 0, background: blockColor, color: '#fff', padding: '0.25rem 0.75rem', borderRadius: '0 var(--radius-md) 0 var(--radius-md)', fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em' }}>
        Tòa {apt.block}
      </div>

      {/* Number */}
      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.125rem', marginTop: '0.25rem' }}>{apt.number}</div>
      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.875rem' }}>Tầng {apt.floor}</div>

      {/* Stats row */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '0.875rem' }}>
        {[
          { icon: <SquareEqual className="w-3.5 h-3.5" />, val: `${apt.area}m²` },
          { icon: <BedDouble className="w-3.5 h-3.5" />, val: `${apt.bedrooms} PN` },
          { icon: <Bath className="w-3.5 h-3.5" />, val: `${apt.bathrooms} WC` },
        ].map((s, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
            <span style={{ color: 'var(--text-muted)' }}>{s.icon}</span> {s.val}
          </div>
        ))}
      </div>

      {/* Status */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 600, background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: cfg.dot, display: 'inline-block' }} />
          {cfg.label}
        </span>
        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: blockColor }}>
          {apt.monthlyFee.toLocaleString()}k
        </span>
      </div>

      {apt.residentName && (
        <div style={{ marginTop: '0.625rem', paddingTop: '0.625rem', borderTop: '1px dashed var(--surface-border)', fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <Users className="w-3 h-3" /> {apt.residentName}
        </div>
      )}
    </div>
  );
}

/* ─── Side Panel ─── */
function SidePanel({ apt, onEdit, onDelete, onClose }: { apt: Apartment; onEdit: () => void; onDelete: () => void; onClose: () => void }) {
  const cfg = STATUS_CFG[apt.status];
  const blockColor = BLOCK_COLORS[apt.block] ?? 'var(--primary-color)';

  return (
    <div className="fade-in" style={{ width: 320, flexShrink: 0, background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: 'var(--shadow-lg)', position: 'sticky', top: 0 }}>
      {/* Header */}
      <div style={{ background: `linear-gradient(135deg, ${blockColor}dd 0%, ${blockColor}88 100%)`, padding: '1.25rem 1.25rem 1rem', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: -20, top: -20, width: 100, height: 100, borderRadius: '50%', background: 'rgba(255,255,255,0.08)', pointerEvents: 'none' }} />
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.75rem', position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'rgba(255,255,255,0.6)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Thông tin căn hộ</div>
          <button className="btn-icon" onClick={onClose} style={{ color: 'rgba(255,255,255,0.8)', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.25)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>
        <div style={{ fontSize: '2rem', fontWeight: 900, color: '#fff', lineHeight: 1 }}>{apt.number}</div>
        <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', marginTop: '0.25rem' }}>Tòa {apt.block} · Tầng {apt.floor}</div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '1.125rem' }}>
        {/* Status */}
        <div style={{ marginBottom: '1rem', padding: '0.75rem', background: cfg.bg, borderRadius: 'var(--radius-md)', border: `1px solid ${cfg.border}`, display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <cfg.icon className="w-5 h-5" style={{ color: cfg.color }} />
          <div>
            <div style={{ fontSize: '0.7rem', color: cfg.color, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.1rem' }}>Trạng thái</div>
            <div style={{ fontSize: '0.875rem', fontWeight: 600, color: cfg.color }}>{cfg.label}</div>
          </div>
        </div>

        {/* Resident */}
        {apt.residentName && (
          <div style={{ marginBottom: '1rem', padding: '0.75rem', background: 'var(--surface-color)', borderRadius: 'var(--radius-md)', border: '1px solid var(--surface-border)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${blockColor}22`, border: `1px solid ${blockColor}44`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: blockColor, fontWeight: 700, flexShrink: 0 }}>
              {apt.residentName.charAt(0)}
            </div>
            <div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.1rem' }}>Cư dân</div>
              <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>{apt.residentName}</div>
            </div>
          </div>
        )}

        {/* Details grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '1rem' }}>
          {[
            { icon: <SquareEqual className="w-4 h-4" />, label: 'Diện tích', val: `${apt.area} m²` },
            { icon: <BedDouble className="w-4 h-4" />, label: 'Phòng ngủ', val: `${apt.bedrooms} phòng` },
            { icon: <Bath className="w-4 h-4" />, label: 'Nhà vệ sinh', val: `${apt.bathrooms} phòng` },
            { icon: <DollarSign className="w-4 h-4" />, label: 'Phí hàng tháng', val: `${apt.monthlyFee.toLocaleString()}k` },
          ].map(d => (
            <div key={d.label} style={{ background: 'var(--surface-color)', borderRadius: 'var(--radius-md)', padding: '0.625rem', border: '1px solid var(--surface-border)' }}>
              <div style={{ color: 'var(--text-muted)', marginBottom: '0.25rem' }}>{d.icon}</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.15rem' }}>{d.label}</div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>{d.val}</div>
            </div>
          ))}
        </div>

        {apt.note && (
          <div style={{ marginBottom: '1rem', padding: '0.75rem', background: 'var(--warning-light)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(245,158,11,0.2)', fontSize: '0.8rem', color: 'var(--warning-color)' }}>
            📝 {apt.note}
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div style={{ padding: '0.875rem 1.125rem', borderTop: '1px solid var(--surface-border)', display: 'flex', gap: '0.5rem' }}>
        <button className="btn btn-secondary" style={{ flex: 1, fontSize: '0.825rem' }} onClick={onEdit}>
          <Edit className="w-3.5 h-3.5" /> Chỉnh sửa
        </button>
        <button className="btn" style={{ background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid rgba(244,63,94,0.25)', padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={onDelete}>
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ─── Form Modal ─── */
/** Lấy câu giải thích của backend (RFC 7807), kèm chi tiết từng trường nếu có. */
function doiLoi(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Không kết nối được máy chủ.';
  const theoTruong = (err as ApiError & { errors?: Record<string, string> }).errors;
  if (theoTruong) return Object.entries(theoTruong).map(([k, v]) => `${k}: ${v}`).join(' · ');
  return err.detail;
}

function BangLoi({ loi }: { loi: string }) {
  if (!loi) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.625rem 0.75rem', fontSize: '0.8rem' }}>
      <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0, marginTop: 1 }} />
      <span>{loi}</span>
    </div>
  );
}

function ApartmentFormModal({ apt, onClose, onSave }: { apt?: Apartment; onClose: () => void; onSave: (a: Apartment) => void }) {
  const isEdit = !!apt;
  const initialRoomCode = isEdit && apt.number.startsWith(apt.block + '-') 
    ? apt.number.substring(apt.block.length + 1) 
    : (isEdit ? apt.number : '');
    
  const [form, setForm] = useState({
    roomCode: initialRoomCode,
    block: apt?.block ?? 'A1',
    floor: apt?.floor ?? 1,
    area: apt?.area ?? 65,
    bedrooms: apt?.bedrooms ?? 2,
    bathrooms: apt?.bathrooms ?? 1,
    status: apt?.status ?? 'VACANT' as Apartment['status'],
    monthlyFee: apt?.monthlyFee ?? 3500,
    note: apt?.note ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [loi, setLoi] = useState('');
  const set = (k: string, v: string | number) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoi('');
    try {
      const number = `${form.block}-${form.roomCode}`;
      const data = { ...form, number, floor: Number(form.floor), area: Number(form.area), bedrooms: Number(form.bedrooms), bathrooms: Number(form.bathrooms), monthlyFee: Number(form.monthlyFee) };
      onSave(isEdit ? await apartmentsApi.update(apt!.id, data) : await apartmentsApi.create(data));
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));   // trùng mã căn, sai định dạng mã, thiếu quyền ghi...
    } finally { setSaving(false); }
  };

  return (
    <Modal title={isEdit ? `Chỉnh sửa căn hộ ${apt?.number}` : 'Thêm căn hộ mới'} onClose={onClose} width={560}>
      <form onSubmit={handleSubmit}>
        <div style={{ padding: '1.25rem 1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Mã căn hộ <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden', opacity: isEdit ? 0.5 : 1 }}>
              <div style={{ padding: '0.45rem 0.75rem', background: 'var(--surface-color)', fontWeight: 600, borderRight: '1px solid var(--surface-border)', color: 'var(--text-secondary)' }}>
                {form.block}-
              </div>
              <input className="form-input" type="text" placeholder="VD: 101"
                value={form.roomCode}
                onChange={e => set('roomCode', e.target.value)}
                required
                disabled={isEdit}
                style={{ border: 'none', borderRadius: 0 }} />
            </div>
          </div>
          
          {[
            { k: 'block', l: 'Tòa nhà', p: '', r: true, select: ['A1','B2','C3','D4'] },
            { k: 'floor', l: 'Tầng', p: '', r: true, num: true },
            { k: 'area', l: 'Diện tích (m²)', p: '', r: true, num: true },
            { k: 'bedrooms', l: 'Phòng ngủ', p: '', r: true, num: true },
            { k: 'bathrooms', l: 'Nhà vệ sinh', p: '', r: true, num: true },
            { k: 'monthlyFee', l: 'Phí tháng (nghìn VND)', p: '', r: true, num: true },
          ].map(f => (
            <div key={f.k} className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">{f.l} {f.r && <span style={{ color: 'var(--danger-color)' }}>*</span>}</label>
              {f.select ? (
                <select className="form-input" value={(form as any)[f.k]} onChange={e => set(f.k, e.target.value)} required disabled={isEdit && f.k === 'block'} style={isEdit && f.k === 'block' ? { opacity: 0.5 } : undefined}>
                  {f.select.map(v => <option key={v}>{v}</option>)}
                </select>
              ) : (
                <input className="form-input" type={f.num ? 'number' : 'text'} placeholder={f.p}
                  value={(form as any)[f.k]}
                  onChange={e => set(f.k, f.num ? Number(e.target.value) : e.target.value)}
                  required={!!f.r} min={f.num ? 1 : undefined} />
              )}
            </div>
          ))}

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.status === 'MAINTENANCE'}
                     onChange={e => set('status', e.target.checked ? 'MAINTENANCE' : 'VACANT')} />
              <span className="form-label" style={{ marginBottom: 0 }}>Đang bảo trì</span>
            </label>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
              Có người ở / Trống do hệ thống tự tính từ danh bạ cư dân, không đặt tay được.
            </p>
          </div>

          <div className="form-group" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
            <label className="form-label">Ghi chú</label>
            <input className="form-input" type="text" placeholder="VD: Đang sửa chữa hệ thống điện" value={form.note} onChange={e => set('note', e.target.value)} />
          </div>
        </div>

        {loi && <div style={{ padding: '0 1.5rem 1rem' }}><BangLoi loi={loi} /></div>}

        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Thêm căn hộ'}</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─── Delete Confirm ─── */
function DeleteModal({ apt, onClose, onConfirm }: { apt: Apartment; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [loi, setLoi] = useState('');
  const handle = async () => {
    setDeleting(true);
    setLoi('');
    try {
      await apartmentsApi.remove(apt.id);
      onConfirm();
      onClose();
    } catch (err) {
      // Backend chặn xóa căn đang có người cư trú.
      setLoi(doiLoi(err));
    } finally { setDeleting(false); }
  };
  return (
    <Modal title="Xác nhận xóa căn hộ" onClose={onClose} width={420}>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-color)', flexShrink: 0 }}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p style={{ fontWeight: 500, marginBottom: '0.375rem' }}>Xóa căn hộ <b style={{ color: 'var(--danger-color)' }}>"{apt.number}"</b>?</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Hành động này không thể hoàn tác.</p>
          </div>
        </div>
        {loi && <div style={{ marginBottom: '1.25rem' }}><BangLoi loi={loi} /></div>}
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
export function ApartmentManagementPage() {
  const [apts, setApts] = useState<Apartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Apartment | null>(null);
  const [search, setSearch] = useState('');
  const [blockFilter, setBlockFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const { toast, showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);

  const [loiTrang, setLoiTrang] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoiTrang('');
    try {
      setApts(await apartmentsApi.list());
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = apts.filter(a =>
    (a.number.toLowerCase().includes(search.toLowerCase()) || (a.residentName ?? '').toLowerCase().includes(search.toLowerCase())) &&
    (blockFilter ? a.block === blockFilter : true) &&
    (statusFilter ? a.status === statusFilter : true)
  );

  const handleSave = (a: Apartment) => {
    setApts(prev => {
      const idx = prev.findIndex(x => x.id === a.id);
      return idx >= 0 ? prev.map(x => x.id === a.id ? a : x) : [a, ...prev];
    });
    if (selected?.id === a.id) setSelected(a);
    showToast(modal === 'edit' ? 'Đã cập nhật căn hộ thành công.' : 'Đã thêm căn hộ mới.');
  };

  const handleDelete = () => {
    setApts(prev => prev.filter(a => a.id !== selected?.id));
    setSelected(null);
    showToast('Đã xóa căn hộ thành công.');
  };

  const occupiedCount = apts.filter(a => a.status === 'OCCUPIED').length;
  const vacantCount = apts.filter(a => a.status === 'VACANT').length;
  const maintCount = apts.filter(a => a.status === 'MAINTENANCE').length;
  const occupancyRate = apts.length ? Math.round((occupiedCount / apts.length) * 100) : 0;

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

      {loiTrang && (
        <div className="fade-in" style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', fontSize: '0.85rem' }}>
          <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{loiTrang}</span>
          <button className="btn-icon" onClick={() => setLoiTrang('')} aria-label="Đóng"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fade-in" style={{ position: 'fixed', bottom: '2rem', right: '2rem', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {/* Modals */}
      {modal === 'create' && <ApartmentFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <ApartmentFormModal apt={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'delete' && selected && <DeleteModal apt={selected} onClose={() => setModal(null)} onConfirm={handleDelete} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Quản lý căn hộ</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Tổng quan tình trạng toàn bộ căn hộ trong toà nhà</p>
        </div>
        <div style={{ display: 'flex', gap: '0.625rem' }}>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={handleRefresh}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} />
          </button>
          <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.825rem' }} onClick={() => setModal('create')}>
            <Plus className="w-4 h-4" /> Thêm căn hộ
          </button>
        </div>
      </div>

      {/* Occupancy Bar */}
      <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.875rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600, marginBottom: '0.25rem' }}>Tỷ lệ lấp đầy</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary-color)', lineHeight: 1 }}>{occupancyRate}%</div>
          </div>
          <div style={{ display: 'flex', gap: '2rem' }}>
            {[
              { label: 'Tổng căn hộ', val: apts.length, color: 'var(--text-primary)' },
              { label: 'Đã có người ở', val: occupiedCount, color: '#6366f1' },
              { label: 'Còn trống', val: vacantCount, color: '#10b981' },
              { label: 'Bảo trì', val: maintCount, color: '#f59e0b' },
            ].map(s => (
              <div key={s.label} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: s.color, lineHeight: 1 }}>{s.val}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
        {/* Progress bar */}
        <div style={{ height: 10, background: 'var(--surface-border)', borderRadius: '9999px', overflow: 'hidden', display: 'flex' }}>
          <div style={{ width: `${(occupiedCount / apts.length) * 100}%`, background: '#6366f1', transition: 'width 0.6s ease' }} />
          <div style={{ width: `${(maintCount / apts.length) * 100}%`, background: '#f59e0b', transition: 'width 0.6s ease' }} />
          <div style={{ flex: 1, background: '#10b98144' }} />
        </div>
        <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.5rem' }}>
          {[['#6366f1','Có người ở'],['#f59e0b','Bảo trì'],['#10b98144','Còn trống']].map(([c,l]) => (
            <div key={l as string} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              <div style={{ width: 8, height: 8, borderRadius: '2px', background: c as string }} />{l}
            </div>
          ))}
        </div>
      </div>

      {/* Filter chips */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '0 0 auto' }}>
          <Search className="w-4 h-4" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input type="text" className="form-input" placeholder="Tìm căn hộ, cư dân..." value={search} onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '2.25rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', fontSize: '0.825rem', width: 240 }} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
          <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          {['', 'A1', 'B2', 'C3', 'D4'].map(b => (
            <button key={b} onClick={() => setBlockFilter(b)} style={{ padding: '0.375rem 0.75rem', borderRadius: 'var(--radius-full)', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', border: `1px solid ${blockFilter === b ? (BLOCK_COLORS[b] ?? 'var(--primary-color)') : 'var(--surface-border)'}`, background: blockFilter === b ? `${BLOCK_COLORS[b] ?? 'var(--primary-color)'}18` : 'var(--surface-solid)', color: blockFilter === b ? (BLOCK_COLORS[b] ?? 'var(--primary-color)') : 'var(--text-secondary)', transition: 'all 0.15s' }}>
              {b || 'Tất cả tòa'}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.375rem' }}>
          {[{ v: '', l: 'Tất cả' }, { v: 'OCCUPIED', l: '🔵 Có người' }, { v: 'VACANT', l: '🟢 Trống' }, { v: 'MAINTENANCE', l: '🟡 Bảo trì' }].map(s => (
            <button key={s.v} onClick={() => setStatusFilter(s.v)} style={{ padding: '0.375rem 0.75rem', borderRadius: 'var(--radius-full)', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', border: `1px solid ${statusFilter === s.v ? 'var(--primary-color)' : 'var(--surface-border)'}`, background: statusFilter === s.v ? 'var(--primary-light)' : 'var(--surface-solid)', color: statusFilter === s.v ? 'var(--primary-color)' : 'var(--text-secondary)', transition: 'all 0.15s' }}>
              {s.l}
            </button>
          ))}
        </div>

        <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{filtered.length} căn hộ</span>
      </div>

      {/* Card grid + side panel */}
      <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'flex-start' }}>
        {/* Grid */}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.875rem' }}>
          {loading ? (
            Array.from({ length: 12 }).map((_, i) => (
              <div key={i} style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.125rem', height: 160 }}>
                <div className="skeleton skeleton-text" style={{ width: '60%', marginBottom: '0.5rem' }} />
                <div className="skeleton skeleton-text" style={{ width: '30%', marginBottom: '1rem' }} />
                <div className="skeleton skeleton-text" style={{ width: '80%', marginBottom: '0.5rem' }} />
                <div className="skeleton skeleton-text" style={{ width: '50%' }} />
              </div>
            ))
          ) : filtered.length === 0 ? (
            <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
              <Building2 className="w-12 h-12" style={{ margin: '0 auto 1rem', opacity: 0.3, display: 'block' }} />
              Không tìm thấy căn hộ nào.
            </div>
          ) : (
            filtered.map(apt => (
              <ApartmentCard key={apt.id} apt={apt} selected={selected?.id === apt.id} onClick={() => setSelected(apt.id === selected?.id ? null : apt)} />
            ))
          )}
        </div>

        {/* Side Panel */}
        {selected && (
          <SidePanel
            apt={selected}
            onEdit={() => setModal('edit')}
            onDelete={() => setModal('delete')}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  );
}
