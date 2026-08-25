import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { api, type Invoice } from '../mocks/api';
import { useToast } from '../hooks/useToast';
import {
  Receipt, Search, Plus, Edit, Trash2, X, Save,
  RefreshCw, AlertTriangle, CheckCircle2,
  Calendar, User, Home, DollarSign, Wallet,
  CreditCard, CheckSquare, XSquare, ChevronRight,
  TrendingUp, TrendingDown, Clock
} from 'lucide-react';

/* ─── Config ─── */
const STATUS_CFG = {
  PAID: { label: 'Đã thanh toán', color: '#10b981', bg: 'rgba(16,185,129,0.1)', icon: CheckSquare },
  UNPAID: { label: 'Chưa thanh toán', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', icon: Clock },
  OVERDUE: { label: 'Quá hạn', color: '#f43f5e', bg: 'rgba(244,63,94,0.1)', icon: XSquare },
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

/* ─── Form Modal ─── */
/**
 * Tháng hiện tại dạng "08/2026" — khớp với label "Tháng (MM/YYYY)", placeholder và dữ
 * liệu mẫu. Không dùng toLocaleDateString('vi-VN') vì nó trả "tháng 08, 2026", khiến
 * chỗ hiển thị "Tháng {inv.month}" đọc thành "Tháng tháng 08, 2026".
 */
const currentMonth = () => {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

function InvoiceFormModal({ inv, onClose, onSave }: { inv?: Invoice; onClose: () => void; onSave: (i: Invoice) => void }) {
  const isEdit = !!inv;
  const getFee = (name: string) => inv?.items.find(i => i.name === name)?.amount ?? 0;
  
  const [form, setForm] = useState({
    apartment: inv?.apartment ?? '',
    residentName: inv?.residentName ?? '',
    month: inv?.month ?? currentMonth(),
    status: inv?.status ?? 'UNPAID' as Invoice['status'],
    dueDate: inv?.dueDate ?? new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
    paidDate: inv?.paidDate ?? '',
    note: inv?.note ?? '',
    feeMgmt: getFee('Phí quản lý'),
    feeWater: getFee('Phí nước'),
    feeParking: getFee('Phí gửi xe'),
    feeOther: getFee('Phí khác'),
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const items = [
        { name: 'Phí quản lý', amount: Number(form.feeMgmt) || 0 },
        { name: 'Phí nước', amount: Number(form.feeWater) || 0 },
        { name: 'Phí gửi xe', amount: Number(form.feeParking) || 0 },
        { name: 'Phí khác', amount: Number(form.feeOther) || 0 },
      ].filter(i => i.amount > 0);
      
      const total = items.reduce((acc, cur) => acc + cur.amount, 0);

      const data: any = { 
        apartment: form.apartment, residentName: form.residentName, month: form.month,
        status: form.status, dueDate: form.dueDate, paidDate: form.status === 'PAID' ? form.paidDate : undefined,
        note: form.note,
        items, total 
      };
      
      const result = isEdit ? await api.updateInvoice(inv!.id, data) : await api.createInvoice(data);
      onSave(result);
      onClose();
    } finally { setSaving(false); }
  };

  return (
    <Modal title={isEdit ? 'Chỉnh sửa hóa đơn' : 'Tạo hóa đơn mới'} onClose={onClose} width={640}>
      <form onSubmit={handleSubmit}>
        <div style={{ padding: '1.25rem 1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          
          {/* Thông tin chung */}
          <div style={{ gridColumn: '1 / -1', fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--surface-border)', paddingBottom: '0.5rem' }}>
            Thông tin chung
          </div>
          
          {[
            { k: 'apartment', l: 'Căn hộ', p: 'A-101', r: true },
            { k: 'residentName', l: 'Tên cư dân', p: 'Nguyễn Văn A', r: true },
            { k: 'month', l: 'Tháng (MM/YYYY)', p: '10/2023', r: true },
            { k: 'dueDate', l: 'Hạn thanh toán', type: 'date', r: true },
          ].map(f => (
            <div key={f.k} className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">{f.l} {f.r && <span style={{ color: 'var(--danger-color)' }}>*</span>}</label>
              <input className="form-input" type={f.type || 'text'} placeholder={f.p} value={(form as any)[f.k]} onChange={e => set(f.k, e.target.value)} required={!!f.r} />
            </div>
          ))}

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Trạng thái <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <select className="form-input" value={form.status} onChange={e => set('status', e.target.value)} required>
              <option value="UNPAID">Chưa thanh toán</option>
              <option value="PAID">Đã thanh toán</option>
              <option value="OVERDUE">Quá hạn</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Ngày thanh toán (nếu có)</label>
            <input className="form-input" type="date" value={form.paidDate} onChange={e => set('paidDate', e.target.value)} disabled={form.status !== 'PAID'} />
          </div>

          {/* Chi tiết khoản phí */}
          <div style={{ gridColumn: '1 / -1', fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--surface-border)', paddingBottom: '0.5rem', marginTop: '0.5rem' }}>
            Chi tiết các khoản phí (nghìn VNĐ)
          </div>

          {[
            { k: 'feeMgmt', l: 'Phí quản lý' },
            { k: 'feeWater', l: 'Phí nước' },
            { k: 'feeParking', l: 'Phí gửi xe' },
            { k: 'feeOther', l: 'Phí khác' },
          ].map(f => (
            <div key={f.k} className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">{f.l}</label>
              <input className="form-input" type="number" min="0" placeholder="0" value={(form as any)[f.k]} onChange={e => set(f.k, e.target.value)} />
            </div>
          ))}

          {/* Ghi chú */}
          <div className="form-group" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
            <label className="form-label">Ghi chú thêm</label>
            <input className="form-input" type="text" placeholder="Nhập ghi chú cho hóa đơn này..." value={form.note} onChange={e => set('note', e.target.value)} />
          </div>

        </div>
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Tạo hóa đơn'}</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─── Delete Confirm ─── */
function DeleteModal({ inv, onClose, onConfirm }: { inv: Invoice; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const handle = async () => { setDeleting(true); await api.deleteInvoice(inv.id); onConfirm(); onClose(); };
  return (
    <Modal title="Xác nhận xóa hóa đơn" onClose={onClose} width={420}>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-color)', flexShrink: 0 }}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p style={{ fontWeight: 500, marginBottom: '0.375rem' }}>Xóa hóa đơn căn hộ <b style={{ color: 'var(--danger-color)' }}>"{inv.apartment}"</b>?</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Tháng: {inv.month}. Hành động này không thể hoàn tác.</p>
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
export function BillingManagementPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const { toast, showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);

  // Dùng dạng hàm của setSelected để `load` không phụ thuộc `selected`. Nếu để
  // [selected] thì mỗi lần bấm chọn hóa đơn sẽ tạo `load` mới, kéo theo useEffect chạy
  // lại và fetch lại toàn bộ danh sách (nháy skeleton, và fetch 2 lần lúc mount).
  const load = useCallback(async () => {
    setLoading(true);
    const data = await api.getInvoices();
    setInvoices(data);
    setSelected(prev => prev ?? data[0] ?? null);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = invoices.filter(i =>
    (i.apartment.toLowerCase().includes(search.toLowerCase()) || i.residentName.toLowerCase().includes(search.toLowerCase()) || i.id.toLowerCase().includes(search.toLowerCase())) &&
    (statusFilter ? i.status === statusFilter : true)
  );

  const handleSave = (i: Invoice) => {
    setInvoices(prev => {
      const idx = prev.findIndex(x => x.id === i.id);
      return idx >= 0 ? prev.map(x => x.id === i.id ? i : x) : [i, ...prev];
    });
    if (selected?.id === i.id || !selected) setSelected(i);
    showToast(modal === 'edit' ? 'Đã cập nhật hóa đơn.' : 'Đã tạo hóa đơn mới.');
  };

  const handleDelete = () => {
    setInvoices(prev => prev.filter(x => x.id !== selected?.id));
    setSelected(null);
    showToast('Đã xóa hóa đơn.');
  };

  const totalRevenue = invoices.filter(i => i.status === 'PAID').reduce((sum, i) => sum + i.total, 0);
  const totalPending = invoices.filter(i => i.status !== 'PAID').reduce((sum, i) => sum + i.total, 0);

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', height: 'calc(100vh - 4rem)', minHeight: 600 }}>
      {toast && (
        <div className="fade-in" style={{ position: 'fixed', bottom: '2rem', right: '2rem', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {modal === 'create' && <InvoiceFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <InvoiceFormModal inv={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'delete' && selected && <DeleteModal inv={selected} onClose={() => setModal(null)} onConfirm={handleDelete} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', flexShrink: 0 }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Quản lý phí & hóa đơn</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Theo dõi các khoản thu phí dịch vụ chung cư hàng tháng</p>
        </div>
        <div style={{ display: 'flex', gap: '0.625rem' }}>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={handleRefresh}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới
          </button>
          <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.825rem' }} onClick={() => setModal('create')}>
            <Plus className="w-4 h-4" /> Tạo hóa đơn
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', flexShrink: 0 }}>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(16,185,129,0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.25rem' }}>Đã thu (PAID)</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981' }}>{totalRevenue.toLocaleString()}k</div>
          </div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(245,158,11,0.1)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.25rem' }}>Chưa thu (UNPAID)</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f59e0b' }}>{totalPending.toLocaleString()}k</div>
          </div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--primary-light)', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Receipt className="w-6 h-6" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.25rem' }}>Tổng hóa đơn</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary-color)' }}>{invoices.length}</div>
          </div>
        </div>
      </div>

      {/* Split View */}
      <div style={{ display: 'flex', gap: '1.25rem', flex: 1, minHeight: 0 }}>
        
        {/* Left: Invoice List */}
        <div style={{ width: 400, flexShrink: 0, background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* List Header/Filters */}
          <div style={{ padding: '1rem', borderBottom: '1px solid var(--surface-border)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ position: 'relative' }}>
              <Search className="w-4 h-4" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
              <input type="text" className="form-input" placeholder="Tìm căn hộ, mã HĐ..." value={search} onChange={e => setSearch(e.target.value)}
                style={{ paddingLeft: '2.25rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', fontSize: '0.825rem' }} />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {[{ v: '', l: 'Tất cả' }, { v: 'PAID', l: 'Đã thu' }, { v: 'UNPAID', l: 'Chưa thu' }, { v: 'OVERDUE', l: 'Quá hạn' }].map(s => (
                <button key={s.v} onClick={() => setStatusFilter(s.v)} style={{ flex: 1, padding: '0.375rem 0', borderRadius: 'var(--radius-sm)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', border: `1px solid ${statusFilter === s.v ? 'var(--primary-color)' : 'var(--surface-border)'}`, background: statusFilter === s.v ? 'var(--primary-light)' : 'transparent', color: statusFilter === s.v ? 'var(--primary-color)' : 'var(--text-secondary)', transition: 'all 0.15s' }}>
                  {s.l}
                </button>
              ))}
            </div>
          </div>

          {/* List Items */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {loading ? (
              <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div className="skeleton skeleton-text" style={{ width: '100%', height: 60 }} />
                <div className="skeleton skeleton-text" style={{ width: '100%', height: 60 }} />
                <div className="skeleton skeleton-text" style={{ width: '100%', height: 60 }} />
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>Không có hóa đơn nào phù hợp.</div>
            ) : (
              filtered.map(inv => {
                const isSelected = selected?.id === inv.id;
                const stat = STATUS_CFG[inv.status];
                return (
                  <div key={inv.id} onClick={() => setSelected(inv)} style={{
                    padding: '1rem', borderBottom: '1px solid var(--surface-border)', cursor: 'pointer',
                    background: isSelected ? 'var(--primary-light)' : 'transparent',
                    borderLeft: `3px solid ${isSelected ? 'var(--primary-color)' : 'transparent'}`,
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { if(!isSelected) (e.currentTarget as HTMLElement).style.background = 'var(--surface-border)'; }}
                  onMouseLeave={e => { if(!isSelected) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <div style={{ fontWeight: 700, color: isSelected ? 'var(--primary-color)' : 'var(--text-primary)' }}>Căn hộ {inv.apartment}</div>
                      <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{inv.total.toLocaleString()}k</div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Tháng {inv.month} · {inv.residentName}</div>
                        <div style={{ fontSize: '0.7rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>{inv.id}</div>
                      </div>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: stat.color, background: stat.bg, padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                        {stat.label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Receipt Detail View */}
        <div style={{ flex: 1, background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {selected ? (
            <div className="fade-in" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              {/* Receipt Header Actions */}
              <div style={{ padding: '1rem 1.5rem', borderBottom: '1px dashed var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', background: 'var(--surface-color)' }}>
                <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={() => setModal('edit')}><Edit className="w-3.5 h-3.5" /> Sửa hóa đơn</button>
                <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', color: 'var(--danger-color)', borderColor: 'var(--danger-light)', background: 'var(--danger-light)' }} onClick={() => setModal('delete')}><Trash2 className="w-3.5 h-3.5" /> Xóa</button>
              </div>

              {/* Receipt Content - Styled like a real paper receipt */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '2rem', display: 'flex', justifyContent: 'center' }}>
                <div style={{ width: '100%', maxWidth: 480, boxSizing: 'border-box', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', boxShadow: '0 8px 32px rgba(0,0,0,0.05)', borderRadius: '8px', padding: '2rem', position: 'relative' }}>
                  
                  {/* Decorative zig-zag bottom could be done with CSS, but keep simple here */}
                  <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                    <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--primary-color)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                      <Receipt className="w-6 h-6" />
                    </div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '2px', margin: '0 0 0.5rem 0' }}>Hóa đơn dịch vụ</h2>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Tháng {selected.month}</div>
                  </div>

                  <div style={{ borderTop: '1px dashed var(--surface-border)', borderBottom: '1px dashed var(--surface-border)', padding: '1.5rem 0', marginBottom: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Khách hàng</div>
                      <div style={{ fontWeight: 700 }}>{selected.residentName}</div>
                      <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Căn hộ: {selected.apartment}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Mã hóa đơn</div>
                      <div style={{ fontWeight: 700, fontFamily: 'monospace', wordBreak: 'break-all' }}>{selected.id}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem', marginBottom: '0.2rem' }}>Hạn thanh toán</div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--danger-color)' }}>{selected.dueDate}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--surface-border)', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      <span>Khoản mục</span>
                      <span>Thành tiền</span>
                    </div>
                    {selected.items.map((item, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px dashed var(--surface-border)', fontSize: '0.875rem' }}>
                        <span>{item.name}</span>
                        <span style={{ fontWeight: 600 }}>{Number(item.amount).toLocaleString()}k</span>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                    <div style={{ fontSize: '1rem', fontWeight: 700, textTransform: 'uppercase' }}>Tổng cộng</div>
                    <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--primary-color)', lineHeight: 1 }}>{Number(selected.total).toLocaleString()}k</div>
                  </div>

                  {selected.note && (
                    <div style={{ marginBottom: '2rem', padding: '0.75rem', background: 'var(--surface-color)', borderRadius: '4px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      <strong>Ghi chú:</strong> {selected.note}
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: STATUS_CFG[selected.status].bg, color: STATUS_CFG[selected.status].color, borderRadius: '8px', border: `1px solid ${STATUS_CFG[selected.status].color}44`, gap: '0.5rem', marginBottom: selected.note ? 0 : '0.5rem' }}>
                    {(() => { const Icon = STATUS_CFG[selected.status].icon; return <Icon className="w-5 h-5" />; })()}
                    <span style={{ fontWeight: 700, fontSize: '1rem' }}>{STATUS_CFG[selected.status].label}</span>
                    {selected.paidDate && <span style={{ fontSize: '0.875rem', opacity: 0.8, marginLeft: '0.5rem' }}>({selected.paidDate})</span>}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', background: 'var(--surface-color)' }}>
              <Receipt className="w-16 h-16" style={{ opacity: 0.2, marginBottom: '1rem' }} />
              <div style={{ fontSize: '1.125rem', fontWeight: 600 }}>Chọn một hóa đơn để xem chi tiết</div>
              <div style={{ fontSize: '0.875rem', opacity: 0.8 }}>Thông tin chi tiết hóa đơn sẽ hiển thị tại đây</div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
