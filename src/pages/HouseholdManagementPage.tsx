import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { householdsApi, QUAN_HE, type Household, type HouseholdMember, type MaQuanHe } from '../api/households';
import { ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import {
  Users, Search, Plus, Edit, Trash2, X, Save, RefreshCw, AlertTriangle,
  CheckCircle2, User, Calendar, Phone, ShieldCheck, Clock, MapPin, UserPlus
} from 'lucide-react';

/* ─── Config ─── */
const STATUS_CFG = {
  APPROVED: { label: 'Đã duyệt', color: '#10b981', bg: 'rgba(16,185,129,0.15)', icon: ShieldCheck },
  PENDING: { label: 'Chờ duyệt', color: '#f59e0b', bg: 'rgba(245,158,11,0.15)', icon: Clock },
  MOVED_OUT: { label: 'Đã chuyển đi', color: '#64748b', bg: 'rgba(100,116,139,0.15)', icon: MapPin },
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
      <div className="fade-in" style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', boxShadow: '0 32px 64px rgba(0,0,0,0.35)', width: '100%', maxWidth: width, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {title && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.125rem 1.5rem', borderBottom: '1px solid var(--surface-border)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{title}</h3>
            <button className="btn-icon" onClick={onClose}><X className="w-5 h-5" /></button>
          </div>
        )}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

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

/* ─── Form Modal ─── */
function HouseholdFormModal({ hh, onClose, onSave }: { hh?: Household; onClose: () => void; onSave: (h: Household) => void }) {
  const isEdit = !!hh;
  const [form, setForm] = useState({
    apartment: hh?.apartment ?? '',
    moveInDate: hh?.moveInDate ?? new Date().toISOString().split('T')[0],
    status: hh?.status ?? 'PENDING' as Household['status'],
  });

  const [members, setMembers] = useState<HouseholdMember[]>(hh?.members ?? []);
  const [saving, setSaving] = useState(false);
  const [loi, setLoi] = useState('');
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const updateMember = (id: string, field: keyof HouseholdMember, val: string) => {
    setMembers(m => m.map(x => x.id === id ? { ...x, [field]: val } : x));
  };
  const addMember = () => {
    // Hộ đang rỗng thì người đầu tiên thêm vào mặc nhiên là chủ hộ — luôn phải có
    // đúng một chủ hộ nên không thể để trống.
    const laDauTien = members.length === 0;
    setMembers([...members, {
      id: `m-new-${Date.now()}`, name: '', isHead: laDauTien,
      relation: laDauTien ? null : 'CHILD', dob: '', phone: '', job: '',
    }]);
  };
  const removeMember = (id: string) => {
    setMembers(m => m.filter(x => x.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoi('');
    try {
      const data = { ...form, members };
      const result = isEdit ? await householdsApi.update(hh!.id, data) : await householdsApi.create(data);
      onSave(result);
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));
    } finally { setSaving(false); }
  };

  return (
    <Modal title={isEdit ? 'Cập nhật hộ gia đình' : 'Thêm hộ gia đình mới'} onClose={onClose} width={760}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '1.25rem 1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
          
          {/* Household Info */}
          <div style={{ gridColumn: '1 / -1', borderBottom: '1px solid var(--surface-border)', paddingBottom: '1rem' }}>
            <h4 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '1rem' }}>Thông tin chung</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Số căn hộ <span style={{ color: 'var(--danger-color)' }}>*</span></label>
                <input className="form-input" type="text" placeholder="VD: A-101" value={form.apartment} onChange={e => set('apartment', e.target.value)} required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Chủ hộ</label>
                {/* Chỉ đọc: chủ hộ do đánh dấu ở danh sách thành viên bên dưới quyết định,
                    không gõ tay — backend suy ra tên chủ hộ từ đó và bỏ qua nếu gửi lên. */}
                <div className="form-input" style={{ display: 'flex', alignItems: 'center', color: members.some(m => m.isHead) ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                  {members.find(m => m.isHead)?.name || 'Chưa đánh dấu chủ hộ'}
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Ngày chuyển vào</label>
                <input className="form-input" type="date" value={form.moveInDate} onChange={e => set('moveInDate', e.target.value)} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Trạng thái đăng ký</label>
                <select className="form-input" value={form.status} onChange={e => set('status', e.target.value)}>
                  <option value="APPROVED">Đã duyệt (Thường trú/Tạm trú)</option>
                  <option value="PENDING">Chờ duyệt</option>
                  <option value="MOVED_OUT">Đã chuyển đi</option>
                </select>
              </div>
            </div>
          </div>

          {/* Members Info */}
          <div style={{ gridColumn: '1 / -1' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h4 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', margin: 0 }}>Danh sách thành viên ({members.length})</h4>
              <button type="button" className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={addMember}>
                <UserPlus className="w-4 h-4" /> Thêm người
              </button>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '-0.5rem', marginBottom: '1rem' }}>
              Đây là khai báo nhân khẩu của hộ, không phải danh bạ cư dân — tình trạng "Có người ở" của căn hộ được tính từ danh bạ cư dân (mục Quản lý cư dân), không lấy từ danh sách này.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {members.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', border: '1px dashed var(--surface-border)', borderRadius: 'var(--radius-md)', color: 'var(--text-muted)' }}>
                  Chưa có thành viên nào được thêm.
                </div>
              ) : members.map((m, idx) => (
                <div key={m.id} style={{ background: 'var(--surface-color)', padding: '1rem', borderRadius: 'var(--radius-md)', position: 'relative', border: '1px solid var(--surface-border)' }}>
                  <div style={{ position: 'absolute', top: '-8px', left: '1rem', background: 'var(--surface-solid)', padding: '0 0.5rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary-color)' }}>
                    Thành viên {idx + 1}
                  </div>
                  <label style={{ position: 'absolute', top: '0.5rem', right: '2.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem' }}>
                    <input type="radio" name="chu-ho" checked={m.isHead}
                           onChange={() => setMembers(ds => ds.map(x =>
                             x.id === m.id ? { ...x, isHead: true, relation: null }
                                           : { ...x, isHead: false, relation: x.relation ?? 'OTHER' }))} />
                    Chủ hộ
                  </label>
                  <button type="button" className="btn-icon" style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', color: 'var(--danger-color)' }} onClick={() => removeMember(m.id)}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Họ và tên</label>
                      <input className="form-input" type="text" placeholder="Họ và tên" value={m.name} onChange={e => updateMember(m.id, 'name', e.target.value)} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Quan hệ</label>
                      <select className="form-input" value={m.relation ?? ''} disabled={m.isHead}
                              onChange={e => updateMember(m.id, 'relation', e.target.value as MaQuanHe)}>
                        {/* Chủ hộ không có quan hệ với chính mình (relation = null); thêm option
                            rỗng làm chỗ giữ để trình duyệt không tự chọn nhầm option đầu tiên. */}
                        {m.isHead && <option value="">— không áp dụng —</option>}
                        {Object.entries(QUAN_HE).map(([ma, nhan]) => (
                          <option key={ma} value={ma}>{nhan}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Ngày sinh</label>
                      <input className="form-input" type="date" value={m.dob} onChange={e => updateMember(m.id, 'dob', e.target.value)} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Số điện thoại</label>
                      <input className="form-input" type="text" placeholder="090..." value={m.phone} onChange={e => updateMember(m.id, 'phone', e.target.value)} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0, gridColumn: 'span 2' }}>
                      <label className="form-label">Nghề nghiệp</label>
                      <input className="form-input" type="text" placeholder="VD: Kỹ sư, Học sinh..." value={m.job} onChange={e => updateMember(m.id, 'job', e.target.value)} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        {loi && <div style={{ padding: '0 1.5rem 1rem' }}><BangLoi loi={loi} /></div>}

        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', background: 'var(--surface-color)' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> Lưu hộ gia đình</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─── Delete Confirm ─── */
function DeleteModal({ hh, onClose, onConfirm }: { hh: Household; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [loi, setLoi] = useState('');
  const handle = async () => {
    setDeleting(true);
    setLoi('');
    try {
      await householdsApi.remove(hh.id);
      onConfirm();
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));
    } finally { setDeleting(false); }
  };
  return (
    <Modal title="Xác nhận xóa hộ gia đình" onClose={onClose} width={420}>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-color)', flexShrink: 0 }}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p style={{ fontWeight: 500, marginBottom: '0.375rem' }}>Bạn muốn xóa hộ gia đình căn <b style={{ color: 'var(--danger-color)' }}>"{hh.apartment}"</b>?</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Dữ liệu của toàn bộ thành viên sẽ bị xóa.</p>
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
export function HouseholdManagementPage() {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<Household | null>(null);
  const { toast, showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const [loiTrang, setLoiTrang] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoiTrang('');
    try {
      setHouseholds(await householdsApi.list());
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = households.filter(h =>
    (h.apartment.toLowerCase().includes(search.toLowerCase()) || h.headName.toLowerCase().includes(search.toLowerCase())) &&
    (statusFilter ? h.status === statusFilter : true)
  );

  const handleSave = (h: Household) => {
    setHouseholds(prev => {
      const idx = prev.findIndex(x => x.id === h.id);
      return idx >= 0 ? prev.map(x => x.id === h.id ? h : x) : [h, ...prev];
    });
    showToast(modal === 'edit' ? 'Đã cập nhật hộ gia đình.' : 'Đã thêm hộ gia đình mới.');
  };

  const handleDelete = () => {
    setHouseholds(prev => prev.filter(x => x.id !== selected?.id));
    setSelected(null);
    showToast('Đã xóa hộ gia đình.');
  };

  const totalMembers = households.reduce((sum, h) => sum + h.members.length, 0);

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minHeight: 'calc(100vh - 4rem)' }}>
      {loiTrang && (
        <div className="fade-in" style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', fontSize: '0.85rem' }}>
          <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{loiTrang}</span>
          <button className="btn-icon" onClick={() => setLoiTrang('')} aria-label="Đóng"><X className="w-4 h-4" /></button>
        </div>
      )}

      {toast && (
        <div className="fade-in" style={{ position: 'fixed', bottom: '2rem', right: '2rem', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {modal === 'create' && <HouseholdFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <HouseholdFormModal hh={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'delete' && selected && <DeleteModal hh={selected} onClose={() => setModal(null)} onConfirm={handleDelete} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Quản lý Hộ Gia Đình</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Quản lý nhân khẩu và thông tin sổ đăng ký tạm trú/thường trú</p>
        </div>
        <div style={{ display: 'flex', gap: '0.625rem' }}>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={handleRefresh}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} />
          </button>
          <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.825rem' }} onClick={() => setModal('create')}>
            <Plus className="w-4 h-4" /> Thêm hộ gia đình
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
        <div style={{ background: 'linear-gradient(135deg, var(--primary-color), #2563eb)', color: 'white', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
          <Users className="w-24 h-24" style={{ position: 'absolute', right: '-1rem', bottom: '-1rem', opacity: 0.1 }} />
          <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', marginBottom: '0.5rem', opacity: 0.9 }}>Tổng số hộ gia đình</div>
          <div style={{ fontSize: '2rem', fontWeight: 800 }}>{households.length}</div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Tổng nhân khẩu</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800 }}>{totalMembers}</div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--success-color)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Hộ đã duyệt</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--success-color)' }}>{households.filter(h => h.status === 'APPROVED').length}</div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--warning-color)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Hộ chờ duyệt</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--warning-color)' }}>{households.filter(h => h.status === 'PENDING').length}</div>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '1rem', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)' }}>
        <div style={{ position: 'relative', flex: '0 0 auto' }}>
          <Search className="w-4 h-4" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input type="text" className="form-input" placeholder="Tìm tên chủ hộ, căn hộ..." value={search} onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '2.25rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', fontSize: '0.825rem', width: 280 }} />
        </div>

        <select className="form-input" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ padding: '0.5rem', fontSize: '0.825rem', minWidth: 160 }}>
          <option value="">Tất cả trạng thái</option>
          <option value="APPROVED">Đã duyệt</option>
          <option value="PENDING">Chờ duyệt</option>
          <option value="MOVED_OUT">Đã chuyển đi</option>
        </select>
        
        <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Hiển thị {filtered.length} hộ</span>
      </div>

      {/* Grid: Masonry/Cards */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.25rem' }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 280, borderRadius: 'var(--radius-lg)' }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)' }}>
          <Users className="w-12 h-12" style={{ margin: '0 auto 1rem', opacity: 0.3, display: 'block' }} />
          Không tìm thấy hộ gia đình nào.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>
          {filtered.map(hh => {
            const stat = STATUS_CFG[hh.status];
            return (
              <div key={hh.id} className="fade-in" style={{
                background: 'var(--surface-solid)',
                border: '1px solid var(--surface-border)',
                borderRadius: 'var(--radius-lg)',
                boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
                display: 'flex', flexDirection: 'column',
                transition: 'all 0.2s',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border-hover)'; (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-md)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border)'; (e.currentTarget as HTMLElement).style.transform = 'none'; (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.05)'; }}
              >
                {/* Card Header */}
                <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--surface-border)', position: 'relative' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ background: 'var(--primary-light)', color: 'var(--primary-color)', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)', fontWeight: 800, fontSize: '1.125rem' }}>
                        {hh.apartment}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1rem' }}>{hh.headName}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Chủ hộ</div>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.7rem', fontWeight: 600, color: stat.color, background: stat.bg, padding: '0.2rem 0.5rem', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <stat.icon className="w-3 h-3" /> {stat.label}
                    </span>
                  </div>
                  
                  {/* Hover Actions overlaying header */}
                  <div style={{ position: 'absolute', top: '1.25rem', right: '1.5rem', display: 'flex', gap: '0.25rem', opacity: 0, transition: 'opacity 0.2s' }} 
                       onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; }}
                       onMouseLeave={(e) => { e.currentTarget.style.opacity = '0'; }}
                       // A bit hacky: we can use a wrapper class for hover, but inline events are fine.
                       ref={el => { if(el) { el.parentElement!.onmouseenter = () => el.style.opacity='1'; el.parentElement!.onmouseleave = () => el.style.opacity='0'; } }}
                  >
                    <button className="btn-icon" style={{ background: 'var(--surface-color)' }} onClick={() => { setSelected(hh); setModal('edit'); }}><Edit className="w-4 h-4" /></button>
                    <button className="btn-icon" style={{ background: 'var(--danger-light)', color: 'var(--danger-color)' }} onClick={() => { setSelected(hh); setModal('delete'); }}><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>

                {/* Card Body - Members */}
                <div style={{ padding: '1rem 1.5rem', flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                    <Users className="w-3.5 h-3.5" /> Thành viên ({hh.members.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {hh.members.map(m => (
                      <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem', borderRadius: 'var(--radius-sm)', background: 'var(--surface-color)', border: '1px solid transparent', transition: 'border 0.2s' }}
                           onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = 'var(--surface-border)'}
                           onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = 'transparent'}
                      >
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--surface-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', flexShrink: 0 }}>
                          <User className="w-4 h-4" />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '0.875rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', gap: '0.5rem' }}>
                            <span>{m.isHead ? 'Chủ hộ' : QUAN_HE[m.relation!]}</span>
                            {m.phone && <span style={{ display: 'flex', alignItems: 'center', gap: '0.1rem' }}>• <Phone className="w-2.5 h-2.5" /> {m.phone}</span>}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Card Footer */}
                <div style={{ padding: '0.875rem 1.5rem', borderTop: '1px solid var(--surface-border)', background: 'var(--surface-color)', fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Calendar className="w-3.5 h-3.5" /> Nhập trạch: {hh.moveInDate}
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
