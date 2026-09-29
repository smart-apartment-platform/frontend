import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { householdsApi, type Household, type HouseholdInput, type HouseholdMemberInput, type HouseholdStatus } from '../api/households';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import {
  AlertTriangle, Calendar, CheckCircle2, Edit, Home, Plus, RefreshCw, Save, Search,
  Trash2, User, UserPlus, Users, X,
} from 'lucide-react';

const TODAY = new Date().toISOString().slice(0, 10);
const STATUS_LABEL: Record<HouseholdStatus, string> = { APPROVED: 'Đã duyệt', PENDING: 'Chờ duyệt', MOVED_OUT: 'Đã chuyển đi' };
const STATUS_CLASS: Record<HouseholdStatus, string> = { APPROVED: 'badge-success', PENDING: 'badge-warning', MOVED_OUT: '' };
const RELATIONS = ['Chủ hộ', 'Vợ/chồng', 'Con', 'Cha/mẹ', 'Người thân', 'Khác'];

function errorText(error: unknown) {
  return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.';
}

function Modal({ title, onClose, children, width = 680 }: { title: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', closeOnEscape); };
  }, [onClose]);
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'rgba(0,0,0,.65)', backdropFilter: 'blur(6px)' }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="fade-in" style={{ width: '100%', maxWidth: width, maxHeight: '92vh', overflowY: 'auto', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', boxShadow: '0 32px 64px rgba(0,0,0,.35)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.1rem 1.4rem', borderBottom: '1px solid var(--surface-border)' }}><h3 style={{ margin: 0, fontSize: '1rem' }}>{title}</h3><button className="btn-icon" onClick={onClose}><X className="w-5 h-5" /></button></div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function newMember(relation = 'Chủ hộ'): HouseholdMemberInput {
  return { name: '', relation, dob: TODAY, phone: '', job: '' };
}

function HouseholdFormModal({ household, apartments, onClose, onSaved }: { household?: Household; apartments: Apartment[]; onClose: () => void; onSaved: (value: Household) => void }) {
  const isEdit = !!household;
  const [form, setForm] = useState<HouseholdInput>({
    apartment: household?.apartment ?? '',
    moveInDate: household?.moveInDate ?? TODAY,
    status: household?.status ?? 'PENDING',
    members: household?.members.map(member => ({ name: member.name, relation: member.relation, dob: member.dob, phone: member.phone ?? '', job: member.job ?? '' })) ?? [newMember()],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const updateMember = (index: number, patch: Partial<HouseholdMemberInput>) => setForm(current => ({ ...current, members: current.members.map((member, i) => i === index ? { ...member, ...patch } : member) }));
  const addMember = () => setForm(current => ({ ...current, members: [...current.members, newMember('Người thân')] }));
  const removeMember = (index: number) => setForm(current => ({ ...current, members: current.members.filter((_, i) => i !== index) }));

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      if (!form.members.length) throw new Error('Hộ gia đình phải có ít nhất một thành viên.');
      if (form.members.filter(member => member.relation === 'Chủ hộ').length !== 1) throw new Error('Hộ gia đình phải có đúng một Chủ hộ.');
      if (form.members.some(member => !member.name.trim() || !member.dob)) throw new Error('Vui lòng nhập họ tên và ngày sinh cho từng thành viên.');
      const payload: HouseholdInput = { ...form, apartment: form.apartment.trim(), members: form.members.map(member => ({ ...member, name: member.name.trim(), phone: member.phone?.trim() || '', job: member.job?.trim() || '' })) };
      const saved = isEdit ? await householdsApi.update(household.id, payload) : await householdsApi.create(payload);
      onSaved(saved); onClose();
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  }

  return <Modal title={isEdit ? 'Chỉnh sửa hộ gia đình' : 'Tạo hộ gia đình'} onClose={onClose}>
    <form onSubmit={submit}>
      <div style={{ padding: '1.4rem', display: 'grid', gap: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr 1fr', gap: '.8rem' }}>
          <label className="form-group">Căn hộ <span style={{ color: 'var(--danger-color)' }}>*</span><select className="form-input" required value={form.apartment} onChange={event => setForm(current => ({ ...current, apartment: event.target.value }))}><option value="">Chọn căn hộ</option>{apartments.map(apartment => <option key={apartment.id} value={apartment.number}>{apartment.number} · Block {apartment.block}</option>)}</select></label>
          <label className="form-group">Ngày chuyển vào <span style={{ color: 'var(--danger-color)' }}>*</span><input className="form-input" type="date" required value={form.moveInDate} onChange={event => setForm(current => ({ ...current, moveInDate: event.target.value }))} /></label>
          <label className="form-group">Trạng thái<select className="form-input" value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value as HouseholdStatus }))}><option value="PENDING">Chờ duyệt</option><option value="APPROVED">Đã duyệt</option><option value="MOVED_OUT">Đã chuyển đi</option></select></label>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '.5rem', borderBottom: '1px solid var(--surface-border)' }}><strong style={{ fontSize: '.9rem' }}>Thành viên hộ gia đình</strong><button type="button" className="btn btn-secondary" onClick={addMember} style={{ padding: '.4rem .7rem', fontSize: '.78rem' }}><UserPlus className="w-3.5 h-3.5" /> Thêm thành viên</button></div>
        <div style={{ display: 'grid', gap: '.75rem' }}>{form.members.map((member, index) => <div key={index} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr 36px', gap: '.6rem', padding: '.8rem', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', background: 'var(--surface-color)' }}>
          <label className="form-group">Họ tên <span style={{ color: 'var(--danger-color)' }}>*</span><input className="form-input" required value={member.name} onChange={event => updateMember(index, { name: event.target.value })} placeholder="Nguyễn Văn A" /></label>
          <label className="form-group">Quan hệ<select className="form-input" value={member.relation} onChange={event => updateMember(index, { relation: event.target.value })}>{RELATIONS.map(relation => <option key={relation}>{relation}</option>)}</select></label>
          <label className="form-group">Ngày sinh <span style={{ color: 'var(--danger-color)' }}>*</span><input className="form-input" type="date" required value={member.dob} onChange={event => updateMember(index, { dob: event.target.value })} /></label>
          <button type="button" className="btn-icon" title="Xóa thành viên" aria-label="Xóa thành viên" disabled={form.members.length === 1} onClick={() => removeMember(index)} style={{ alignSelf: 'end', height: 38, color: 'var(--danger-color)', opacity: form.members.length === 1 ? .35 : 1 }}><Trash2 className="w-4 h-4" /></button>
          <label className="form-group" style={{ gridColumn: '1 / 3' }}>Số điện thoại<input className="form-input" value={member.phone ?? ''} onChange={event => updateMember(index, { phone: event.target.value })} placeholder="090..." /></label>
          <label className="form-group">Nghề nghiệp<input className="form-input" value={member.job ?? ''} onChange={event => updateMember(index, { job: event.target.value })} placeholder="Nghề nghiệp" /></label>
        </div>)}</div>
      </div>
      {error && <div style={{ margin: '0 1.4rem 1rem', padding: '.7rem .8rem', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', color: 'var(--danger-color)', fontSize: '.82rem' }}><AlertTriangle className="w-4 h-4" style={{ verticalAlign: '-.15em', marginRight: '.35rem' }} />{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.7rem', padding: '1rem 1.4rem', borderTop: '1px solid var(--surface-border)' }}><button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu…</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Tạo hộ gia đình'}</>}</button></div>
    </form>
  </Modal>;
}

function DeleteHouseholdModal({ household, onClose, onDeleted }: { household: Household; onClose: () => void; onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  async function confirm() { setDeleting(true); setError(''); try { await householdsApi.remove(household.id); onDeleted(); onClose(); } catch (err) { setError(errorText(err)); } finally { setDeleting(false); } }
  return <Modal title="Xác nhận xóa hộ gia đình" onClose={onClose} width={440}><div style={{ padding: '1.4rem' }}><p>Bạn có chắc muốn xóa hồ sơ hộ tại căn hộ <strong style={{ color: 'var(--danger-color)' }}>{household.apartment}</strong> không?</p><p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Toàn bộ danh sách thành viên của hộ sẽ bị xóa theo hồ sơ này.</p>{error && <p style={{ color: 'var(--danger-color)', fontSize: '.82rem' }}>{error}</p>}<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.7rem', marginTop: '1.2rem' }}><button className="btn btn-secondary" onClick={onClose}>Hủy</button><button className="btn" style={{ background: 'var(--danger-color)', color: 'white' }} onClick={() => void confirm()} disabled={deleting}>{deleting ? 'Đang xóa…' : 'Xác nhận xóa'}</button></div></div></Modal>;
}

function HouseholdCard({ household, apartment, onEdit, onDelete }: { household: Household; apartment?: Apartment; onEdit: () => void; onDelete: () => void }) {
  const [expanded, setExpanded] = useState(false);
  return <article className="glass-panel" style={{ overflow: 'hidden', padding: 0 }}>
    <div style={{ padding: '1.1rem 1.25rem', background: 'linear-gradient(135deg, var(--primary-color), #2563eb)', color: 'white' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '.8rem', alignItems: 'flex-start' }}><div><div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{household.apartment}</div><div style={{ fontSize: '.78rem', opacity: .85 }}>Block {apartment?.block ?? '—'} · Chủ hộ: {household.headName}</div></div><span className={`badge ${STATUS_CLASS[household.status]}`} style={{ background: 'rgba(255,255,255,.2)', color: 'white' }}>{STATUS_LABEL[household.status]}</span></div><div style={{ display: 'flex', gap: '1rem', marginTop: '.75rem', fontSize: '.75rem', opacity: .9 }}><span>👥 {household.members.length} thành viên</span>{apartment && <><span>📐 {apartment.area} m²</span><span>🛏 {apartment.bedrooms} PN</span></>}</div></div>
    <div style={{ padding: '1rem 1.25rem' }}><button type="button" onClick={() => setExpanded(current => !current)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', border: 0, background: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: 0 }}><strong style={{ fontSize: '.8rem', textTransform: 'uppercase', color: 'var(--text-secondary)' }}><Users className="w-3.5 h-3.5" style={{ verticalAlign: '-.15em', marginRight: '.35rem' }} /> Danh sách thành viên</strong><span style={{ color: 'var(--primary-color)', fontSize: '.75rem' }}>{expanded ? 'Thu gọn ▲' : 'Xem chi tiết ▼'}</span></button>{expanded && <div style={{ display: 'grid', gap: '.55rem', marginTop: '.8rem' }}>{household.members.map((member, index) => <div key={member.id || `${member.name}-${index}`} style={{ display: 'flex', alignItems: 'center', gap: '.7rem', padding: '.65rem .7rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-color)', border: '1px solid var(--surface-border)' }}><div style={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: '50%', background: index === 0 ? 'var(--primary-light)' : 'var(--surface-border)', color: index === 0 ? 'var(--primary-color)' : 'var(--text-muted)' }}>{index === 0 ? '★' : <User className="w-4 h-4" />}</div><div style={{ flex: 1, minWidth: 0 }}><strong style={{ display: 'block', fontSize: '.85rem' }}>{member.name}</strong><small style={{ color: 'var(--text-muted)' }}>{member.relation} · {member.dob}{member.phone ? ` · ${member.phone}` : ''}</small></div></div>)}</div>}</div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.6rem', padding: '.75rem 1.25rem', borderTop: '1px solid var(--surface-border)', background: 'var(--surface-color)' }}><small style={{ color: 'var(--text-muted)' }}><Calendar className="w-3.5 h-3.5" style={{ verticalAlign: '-.15em', marginRight: '.3rem' }} />Nhập trạch: {household.moveInDate}</small><div style={{ display: 'flex', gap: '.4rem' }}><button className="btn btn-secondary" onClick={onEdit} style={{ padding: '.35rem .65rem', fontSize: '.78rem' }}><Edit className="w-3.5 h-3.5" /> Sửa</button><button className="btn-icon" onClick={onDelete} title="Xóa hộ gia đình" aria-label="Xóa hộ gia đình" style={{ color: 'var(--danger-color)' }}><Trash2 className="w-4 h-4" /></button></div></div>
  </article>;
}

export function HouseholdManagementPage() {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<Household | undefined>();
  const { toast, showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const [nextHouseholds, nextApartments] = await Promise.all([householdsApi.list(), apartmentsApi.list()]); setHouseholds(nextHouseholds); setApartments(nextApartments); }
    catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => { const keyword = search.trim().toLowerCase(); if (!keyword) return households; return households.filter(household => household.apartment.toLowerCase().includes(keyword) || household.headName.toLowerCase().includes(keyword) || household.members.some(member => member.name.toLowerCase().includes(keyword))); }, [households, search]);
  const apartmentMap = useMemo(() => new Map(apartments.map(apartment => [apartment.number, apartment])), [apartments]);
  const totalMembers = households.reduce((total, household) => total + household.members.length, 0);
  const pending = households.filter(household => household.status === 'PENDING').length;

  function saved(value: Household) { setHouseholds(current => current.some(item => item.id === value.id) ? current.map(item => item.id === value.id ? value : item) : [value, ...current]); showToast(modal === 'edit' ? 'Đã cập nhật hộ gia đình.' : 'Đã tạo hộ gia đình.'); }
  function deleted() { setHouseholds(current => current.filter(item => item.id !== selected?.id)); showToast('Đã xóa hộ gia đình.'); }
  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }

  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem', minHeight: 'calc(100vh - 4rem)' }}>
    {toast && <div className="fade-in" style={{ position: 'fixed', right: '2rem', bottom: '2rem', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '.5rem', padding: '.75rem 1.2rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', boxShadow: 'var(--shadow-lg)' }}><CheckCircle2 className="w-4 h-4" />{toast}</div>}
    {modal === 'create' && <HouseholdFormModal apartments={apartments} onClose={() => setModal(null)} onSaved={saved} />}
    {modal === 'edit' && selected && <HouseholdFormModal household={selected} apartments={apartments} onClose={() => setModal(null)} onSaved={saved} />}
    {modal === 'delete' && selected && <DeleteHouseholdModal household={selected} onClose={() => setModal(null)} onDeleted={deleted} />}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}><div><h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '.2rem' }}>Quản lý hộ gia đình</h1><p style={{ color: 'var(--text-muted)', fontSize: '.825rem' }}>Quản lý hồ sơ cư trú, chủ hộ và thành viên theo từng căn hộ.</p></div><div style={{ display: 'flex', gap: '.6rem' }}><button className="btn btn-secondary" onClick={() => void refresh()} disabled={loading || refreshing}><RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới</button><button className="btn btn-primary" onClick={() => { setSelected(undefined); setModal('create'); }}><Plus className="w-4 h-4" /> Tạo hộ gia đình</button></div></div>
    {error && <div style={{ padding: '.75rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--danger-color)', background: 'var(--danger-light)', color: 'var(--danger-color)', fontSize: '.85rem' }}>{error}</div>}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem' }}><div className="glass-panel stat-card"><Home className="w-5 h-5" style={{ color: 'var(--primary-color)' }} /><strong style={{ fontSize: '1.7rem', display: 'block', marginTop: '.35rem' }}>{households.length}</strong><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Hộ gia đình</span></div><div className="glass-panel stat-card"><Users className="w-5 h-5" style={{ color: 'var(--success-color)' }} /><strong style={{ fontSize: '1.7rem', display: 'block', marginTop: '.35rem' }}>{totalMembers}</strong><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Tổng thành viên</span></div><div className="glass-panel stat-card"><Calendar className="w-5 h-5" style={{ color: 'var(--warning-color)' }} /><strong style={{ fontSize: '1.7rem', display: 'block', marginTop: '.35rem' }}>{pending}</strong><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Hồ sơ chờ duyệt</span></div></div>
    <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '1rem', borderRadius: 'var(--radius-lg)', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)' }}><div style={{ position: 'relative', flex: 1 }}><Search className="w-4 h-4" style={{ position: 'absolute', left: '.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} /><input className="form-input" style={{ paddingLeft: '2.2rem' }} placeholder="Tìm căn hộ, chủ hộ hoặc thành viên…" value={search} onChange={event => setSearch(event.target.value)} /></div><span style={{ color: 'var(--text-muted)', fontSize: '.78rem', whiteSpace: 'nowrap' }}>{filtered.length} hồ sơ</span></div>
    {loading ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1rem' }}>{[1, 2, 3].map(item => <div key={item} className="skeleton" style={{ height: 210, borderRadius: 'var(--radius-lg)' }} />)}</div> : filtered.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1rem', alignItems: 'start' }}>{filtered.map(household => <HouseholdCard key={household.id} household={household} apartment={apartmentMap.get(household.apartment)} onEdit={() => { setSelected(household); setModal('edit'); }} onDelete={() => { setSelected(household); setModal('delete'); }} />)}</div> : <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 1rem', color: 'var(--text-muted)' }}><Users className="w-12 h-12" style={{ display: 'block', margin: '0 auto 1rem', opacity: .25 }} />{search ? 'Không tìm thấy hồ sơ phù hợp.' : 'Chưa có hộ gia đình. Hãy tạo hồ sơ đầu tiên.'}</div>}
  </div>;
}
