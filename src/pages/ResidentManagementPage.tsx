import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { residentsApi, type Resident, type TemporaryResidenceReadiness } from '../api/residents';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { filesApi } from '../api/files';
import { managerApi } from '../api/manager';
import { ApiError } from '../api/client';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { useToast } from '../hooks/useToast';
import {
  Search, Plus, Users, Home, Edit, Trash2, X, Save, AlertTriangle, RefreshCw,
  CheckCircle2, Phone, CreditCard, Calendar, Camera as CameraIcon, ClipboardCheck, UserCheck, Send
} from 'lucide-react';

/* ─────────── Shared / UI ─────────── */
function Modal({ title, onClose, children, width = 500 }: { title?: string; onClose: () => void; children: React.ReactNode; width?: number; }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', h);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', h); };
  }, [onClose]);
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.8)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fade-in" style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-xl)', boxShadow: '0 32px 64px rgba(0,0,0,0.3)', width: '100%', maxWidth: width, overflow: 'hidden', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        {title && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--surface-border)', background: 'var(--surface-color)' }}>
            <h3 style={{ fontSize: '1.125rem', fontWeight: 800, margin: 0 }}>{title}</h3>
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

function StatusBadge({ status }: { status: string }) {
  const active = status === 'ACTIVE';
  return (
    <span style={{ 
      display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.2rem 0.65rem', 
      borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
      background: active ? 'rgba(16,185,129,0.1)' : 'rgba(100,116,139,0.1)',
      color: active ? 'var(--success-color)' : 'var(--text-muted)',
      border: `1px solid ${active ? 'rgba(16,185,129,0.2)' : 'rgba(100,116,139,0.2)'}`
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: active ? 'var(--success-color)' : 'var(--text-muted)' }} />
      {active ? 'Đang cư trú' : 'Chuyển đi'}
    </span>
  );
}

/* ─────────── Form Modal ─────────── */
/** Lấy câu giải thích của backend (RFC 7807) thay vì "có lỗi xảy ra". */
function doiLoi(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Không kết nối được máy chủ.';
  // Lỗi ràng buộc dữ liệu trả kèm chi tiết từng trường — hiện ra để người dùng biết sửa ở đâu.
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

function ResidentFormModal({ resident, onClose, onSave }: { resident?: Resident; onClose: () => void; onSave: (r: Resident) => void; }) {
  const isEdit = !!resident;
  const [form, setForm] = useState({
    name: resident?.name ?? '', block: resident?.block ?? '', apartment: resident?.apartment ?? '',
    phone: resident?.phone ?? '', email: resident?.email ?? '',
    idCard: resident?.idCard ?? '', gender: resident?.gender ?? 'MALE' as Resident['gender'],
    status: resident?.status ?? 'ACTIVE' as Resident['status'],
    joinDate: resident?.joinDate ?? new Date().toISOString().split('T')[0],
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
  const apartmentOptions = apartments.filter(apartment => apartment.block === form.block);
  const currentApartmentIsMissing = !!form.apartment && !apartmentOptions.some(apartment => apartment.number === form.apartment);

  function apartmentStatus(status: Apartment['status']) {
    return status === 'OCCUPIED' ? 'Đang có người' : status === 'MAINTENANCE' ? 'Bảo trì' : 'Còn trống';
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoi('');
    try {
      onSave(isEdit
        ? await residentsApi.update(resident!.id, form)
        : await residentsApi.create(form));
      onClose();
    } catch (err) {
      // Trùng CCCD, sai định dạng số điện thoại, thiếu quyền ghi… đều rơi vào đây.
      setLoi(doiLoi(err));
    } finally { setSaving(false); }
  };

  return (
    <Modal title={isEdit ? 'Chỉnh sửa hồ sơ' : 'Thêm cư dân mới'} onClose={onClose} width={640}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
          
          <div className="form-group" style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '1.25rem', marginBottom: '0.5rem' }}>
            <div style={{ position: 'relative' }}>
              <label style={{ cursor: 'pointer', display: 'block' }}>
                {form.avatar ? (
                  <AuthenticatedImage src={form.avatar} alt="avatar" style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--surface-border)' }} />
                ) : (
                  <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--surface-color)', border: '2px dashed var(--surface-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                    <CameraIcon className="w-8 h-8" />
                  </div>
                )}
                <input 
                  type="file" 
                  accept="image/*" 
                  style={{ display: 'none' }}
                  onChange={async e => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setUploading(true);
                      setLoi('');
                      try {
                        const url = await filesApi.upload(file);
                        set('avatar', url);
                      } catch (err) {
                        setLoi(doiLoi(err));
                      } finally {
                        setUploading(false);
                      }
                    }
                  }}
                  disabled={uploading}
                />
              </label>
              {uploading && <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.7)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><RefreshCw className="w-5 h-5 spin text-primary" /></div>}
            </div>
            <div style={{ flex: 1 }}>
              <label className="form-label">Link ảnh đại diện (URL) / Hoặc bấm vào icon ảnh để tải lên</label>
              <input className="form-input" type="text" placeholder="https://..." value={form.avatar} onChange={e => set('avatar', e.target.value)} disabled={uploading} />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Họ và tên <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <input className="form-input" type="text" value={form.name} onChange={e => set('name', e.target.value)} required />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Tòa nhà <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <select
              className="form-input"
              value={form.block}
              onChange={e => setForm(current => ({ ...current, block: e.target.value, apartment: '' }))}
              required
              disabled={apartmentsLoading || !blockOptions.length}
            >
              <option value="">{apartmentsLoading ? 'Đang tải danh sách tòa…' : 'Chọn tòa nhà'}</option>
              {blockOptions.map(block => <option key={block} value={block}>Tòa {block}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Căn hộ <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <select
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
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Số điện thoại <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <input className="form-input" type="text" value={form.phone} onChange={e => set('phone', e.target.value)} required />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Email</label>
            <input className="form-input" type="email" value={form.email} onChange={e => set('email', e.target.value)} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">CCCD / CMND <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <input className="form-input" type="text" value={form.idCard} onChange={e => set('idCard', e.target.value)} required />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Ngày vào cư trú <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <input className="form-input" type="date" value={form.joinDate} onChange={e => set('joinDate', e.target.value)} required />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Giới tính</label>
            <select className="form-input" value={form.gender} onChange={e => set('gender', e.target.value)}>
              <option value="MALE">Nam</option>
              <option value="FEMALE">Nữ</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Trạng thái cư trú</label>
            <select className="form-input" value={form.status} onChange={e => set('status', e.target.value)}>
              <option value="ACTIVE">Đang cư trú</option>
              <option value="MOVED_OUT">Đã chuyển đi</option>
            </select>
          </div>
        </div>
        {isEdit && (
          <div style={{ padding: '0 1.5rem 1rem' }}>
            <div style={{ background: 'var(--surface-color)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--surface-border)' }}>
              <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CheckCircle2 className="w-4 h-4 text-primary" /> Thông tin xác thực CCCD
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.85rem' }}>
                <div><span style={{ color: 'var(--text-muted)' }}>Trạng thái: </span>
                  <span style={{ fontWeight: 600, color: resident!.verificationStatus === 'VERIFIED' ? 'var(--success-color)' : resident!.verificationStatus === 'NOT_VERIFIED' ? 'var(--text-muted)' : 'var(--warning-color)' }}>
                    {resident!.verificationStatus === 'VERIFIED' ? 'Đã xác thực' : resident!.verificationStatus === 'NOT_VERIFIED' ? 'Chưa xác thực' : 'Đang xử lý'}
                  </span>
                </div>
                {resident!.verificationStatus === 'VERIFIED' && (
                  <>
                    <div><span style={{ color: 'var(--text-muted)' }}>Ngày sinh:</span> {resident!.dateOfBirth || '-'}</div>
                    <div style={{ gridColumn: '1 / -1' }}><span style={{ color: 'var(--text-muted)' }}>Quốc tịch:</span> {resident!.nationality || '-'}</div>
                    <div style={{ gridColumn: '1 / -1' }}><span style={{ color: 'var(--text-muted)' }}>Địa chỉ:</span> {resident!.address || '-'}</div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Ngày cấp:</span> {resident!.issueDate || '-'}</div>
                    <div><span style={{ color: 'var(--text-muted)' }}>Ngày hết hạn:</span> {resident!.expiryDate || '-'}</div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
        {loi && <div style={{ padding: '0 1.5rem 1rem' }}><BangLoi loi={loi} /></div>}
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', background: 'var(--surface-color)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? 'Cập nhật' : 'Thêm mới'}</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─────────── Delete Confirm ─────────── */
function DeleteConfirmModal({ resident, onClose, onConfirm }: { resident: Resident; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [loi, setLoi] = useState('');
  const handle = async () => {
    setDeleting(true);
    setLoi('');
    try {
      await residentsApi.remove(resident.id);
      onConfirm();
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));
    } finally { setDeleting(false); }
  };
  return (
    <Modal title="Xóa hồ sơ" onClose={onClose} width={400}>
      <div style={{ padding: '1.5rem', textAlign: 'center' }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--danger-light)', color: 'var(--danger-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h4 style={{ fontSize: '1.125rem', fontWeight: 700, marginBottom: '0.5rem' }}>Bạn có chắc chắn?</h4>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>Hồ sơ của <b>{resident.name}</b> sẽ bị xóa vĩnh viễn khỏi hệ thống.</p>
        {loi && <div style={{ marginBottom: '1.25rem', textAlign: 'left' }}><BangLoi loi={loi} /></div>}
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>Hủy</button>
          <button className="btn" style={{ flex: 1, background: 'var(--danger-color)', color: 'white' }} onClick={handle} disabled={deleting}>
            {deleting ? 'Đang xóa...' : 'Xóa hồ sơ'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ─────────── Temporary residence registration ─────────── */
function TemporaryResidenceModal({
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
  const [moveInDate, setMoveInDate] = useState(() => new Date().toISOString().slice(0, 10));

  return (
    <Modal title="Đăng ký tạm trú cho cư dân" onClose={onClose} width={520}>
      <form onSubmit={e => { e.preventDefault(); onSubmit(moveInDate); }}>
        <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ background: 'var(--success-light, rgba(16,185,129,0.1))', border: '1px solid rgba(16,185,129,0.35)', borderRadius: 'var(--radius-md)', padding: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 800, marginBottom: '0.35rem' }}>
              <UserCheck className="w-5 h-5" style={{ color: 'var(--success-color)' }} /> Hồ sơ đã đủ điều kiện
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 1.5 }}>
              {resident.residentName} · Tòa {resident.block} · Căn {resident.apartment}
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Ngày bắt đầu tạm trú <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            <input className="form-input" type="date" value={moveInDate} onChange={e => setMoveInDate(e.target.value)} required />
            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '0.4rem' }}>
              Ngày này được ghi vào sổ tạm trú nội bộ của ban quản lý.
            </div>
          </div>
          <div style={{ background: 'var(--surface-color)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', padding: '0.85rem', color: 'var(--text-muted)', fontSize: '0.8rem', lineHeight: 1.5 }}>
            Nếu căn hộ đã có sổ đang hoạt động, hệ thống sẽ thêm cư dân vào sổ đó; nếu chưa có, hệ thống sẽ tạo sổ mới cho căn hộ.
          </div>
        </div>
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', background: 'var(--surface-color)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !moveInDate}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang ghi nhận...</> : <><ClipboardCheck className="w-4 h-4" /> Ghi nhận tạm trú</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─────────── Main Page ─────────── */
export function ResidentManagementPage() {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [readiness, setReadiness] = useState<TemporaryResidenceReadiness[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [search, setSearch] = useState('');
  const [viewTab, setViewTab] = useState<'ALL' | 'ACTIVE' | 'MOVED_OUT'>('ALL');
  const [blockFilter, setBlockFilter] = useState('');
  const [residenceFilter, setResidenceFilter] = useState<'ALL' | 'COMPLETE' | 'MISSING' | 'REGISTERED'>('ALL');
  
  // Modals
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<Resident | null>(null);
  const [selectedForResidence, setSelectedForResidence] = useState<TemporaryResidenceReadiness | null>(null);
  const [registeringResidence, setRegisteringResidence] = useState(false);
  const [notifyingResidentId, setNotifyingResidentId] = useState<string | null>(null);
  const [notifiedResidentIds, setNotifiedResidentIds] = useState<Set<string>>(() => new Set());
  const { toast, showToast } = useToast();

  const [loiTrang, setLoiTrang] = useState('');


  const load = useCallback(async () => {
    setLoading(true);
    setLoiTrang('');
    try {
      const [residentData, readinessData] = await Promise.all([
        residentsApi.list(),
        residentsApi.temporaryResidenceReadiness(),
      ]);
      setResidents(residentData);
      setReadiness(readinessData);
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = (r: Resident) => {
    setResidents(prev => {
      const idx = prev.findIndex(x => x.id === r.id);
      return idx >= 0 ? prev.map(x => x.id === r.id ? r : x) : [r, ...prev];
    });
    void residentsApi.temporaryResidenceReadiness().then(setReadiness).catch(err => setLoiTrang(doiLoi(err)));
    showToast(modal === 'edit' ? 'Đã cập nhật hồ sơ.' : 'Đã thêm cư dân mới.');
  };

  const handleDelete = () => {
    setResidents(prev => prev.filter(r => r.id !== selected?.id));
    setReadiness(prev => prev.filter(r => r.residentId !== selected?.id));
    showToast('Đã xóa cư dân.');
  };

  const handleRegisterTemporaryResidence = async (moveInDate: string) => {
    if (!selectedForResidence) return;
    setRegisteringResidence(true);
    try {
      const result = await residentsApi.registerTemporaryResidence(selectedForResidence.residentId, moveInDate);
      setReadiness(prev => prev.map(item => item.residentId === selectedForResidence.residentId
        ? { ...item, registered: true, householdId: result.householdId }
        : item));
      setSelectedForResidence(null);
      showToast(result.message);
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setRegisteringResidence(false);
    }
  };

  const handleNotifyIncompleteProfile = async (item: TemporaryResidenceReadiness) => {
    if (item.profileComplete || item.registered || notifyingResidentId) return;
    setNotifyingResidentId(item.residentId);
    try {
      await managerApi.createNotification({
        audience: 'PERSONAL',
        ...(item.userId ? { userId: item.userId } : { apartmentCode: item.apartment }),
        title: 'Vui lòng bổ sung hồ sơ cư trú',
        content: `Hồ sơ cư trú tại Tòa ${item.block} · Căn ${item.apartment} đang thiếu: ${item.missingFields.join(', ')}. Vui lòng cập nhật thông tin trên ứng dụng để ban quản lý hoàn tất đăng ký tạm trú.`,
        type: 'PROFILE_COMPLETION',
      });
      setNotifiedResidentIds(previous => new Set(previous).add(item.residentId));
      showToast(item.userId
        ? 'Đã gửi thông báo trực tiếp đến tài khoản cư dân.'
        : 'Đã gửi thông báo theo căn hộ vì hồ sơ chưa liên kết tài khoản.');
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setNotifyingResidentId(null);
    }
  };

  const filtered = residents.filter(r => {
    return (
      (r.name.toLowerCase().includes(search.toLowerCase()) || r.apartment.toLowerCase().includes(search.toLowerCase()) || r.phone.includes(search)) &&
      (viewTab === 'ALL' ? true : r.status === viewTab) &&
      (blockFilter ? r.block === blockFilter : true)
    );
  });

  const availableBlocks = Array.from(new Set(residents.map(r => r.block))).filter(Boolean).sort();
  const completeCount = readiness.filter(item => item.profileComplete).length;
  const missingCount = readiness.filter(item => !item.profileComplete).length;
  const registeredCount = readiness.filter(item => item.registered).length;
  const filteredReadiness = readiness.filter(item => {
    const resident = residents.find(r => r.id === item.residentId);
    const matchesSearch = item.residentName.toLowerCase().includes(search.toLowerCase())
      || item.apartment.toLowerCase().includes(search.toLowerCase());
    const matchesBlock = blockFilter ? item.block === blockFilter : true;
    const matchesStatus = viewTab === 'ALL' || resident?.status === viewTab;
    const matchesResidency = residenceFilter === 'ALL'
      || (residenceFilter === 'COMPLETE' && item.profileComplete && !item.registered)
      || (residenceFilter === 'MISSING' && !item.profileComplete)
      || (residenceFilter === 'REGISTERED' && item.registered);
    return matchesSearch && matchesBlock && matchesStatus && matchesResidency;
  });

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', minHeight: 'calc(100vh - 4rem)' }}>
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

      {modal === 'create' && <ResidentFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <ResidentFormModal resident={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'delete' && selected && <DeleteConfirmModal resident={selected} onClose={() => setModal(null)} onConfirm={handleDelete} />}
      {selectedForResidence && (
        <TemporaryResidenceModal
          resident={selectedForResidence}
          onClose={() => { if (!registeringResidence) setSelectedForResidence(null); }}
          onSubmit={handleRegisterTemporaryResidence}
          saving={registeringResidence}
        />
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: '0 0 0.5rem 0', letterSpacing: '-0.02em' }}>Danh bạ Cư dân</h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>Hệ thống thẻ hồ sơ cư dân chi tiết.</p>
        </div>
        {/* Không cần kiểm tra vai trò ở đây: RequireRole chỉ cho ADMIN và MANAGER vào
            trang này, mà cả hai đều có quyền ghi (xem auth/permissions.ts). */}
        <button className="btn btn-primary" style={{ padding: '0.625rem 1.25rem', fontSize: '0.875rem', borderRadius: '999px' }} onClick={() => setModal('create')}>
          <Plus className="w-4 h-4" /> Tạo hồ sơ mới
        </button>
      </div>

      {/* Toolbar */}
      <div style={{ background: 'var(--surface-solid)', borderRadius: 'var(--radius-xl)', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
        
        {/* View Tabs */}
        <div style={{ display: 'flex', background: 'var(--surface-color)', padding: '0.25rem', borderRadius: '999px' }}>
          {[
            { id: 'ALL', label: `Tất cả (${residents.length})` },
            { id: 'ACTIVE', label: `Đang cư trú (${residents.filter(r=>r.status==='ACTIVE').length})` },
            { id: 'MOVED_OUT', label: `Chuyển đi (${residents.filter(r=>r.status==='MOVED_OUT').length})` },
          ].map(t => (
            <button key={t.id} onClick={() => setViewTab(t.id as any)} style={{
              padding: '0.5rem 1.25rem', fontSize: '0.825rem', fontWeight: 600, borderRadius: '999px', border: 'none', cursor: 'pointer', transition: 'all 0.2s',
              background: viewTab === t.id ? 'var(--surface-solid)' : 'transparent',
              color: viewTab === t.id ? 'var(--text-primary)' : 'var(--text-muted)',
              boxShadow: viewTab === t.id ? '0 2px 8px rgba(0,0,0,0.1)' : 'none'
            }}>
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <select className="form-input" style={{ borderRadius: '999px', minWidth: 140 }} value={blockFilter} onChange={e => setBlockFilter(e.target.value)}>
            <option value="">🏠 Tất cả các Tòa</option>
            {availableBlocks.map(b => <option key={b} value={b}>Tòa {b}</option>)}
          </select>
          <div style={{ position: 'relative' }}>
            <Search className="w-4 h-4" style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input type="text" className="form-input" placeholder="Tìm kiếm cư dân..." value={search} onChange={e => setSearch(e.target.value)}
              style={{ paddingLeft: '2.5rem', borderRadius: '999px', width: 260 }} />
          </div>
        </div>
      </div>

      {/* Hồ sơ phục vụ đăng ký tạm trú */}
      <section style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-xl)', padding: '1.25rem 1.5rem', boxShadow: '0 8px 20px -8px rgba(0,0,0,0.12)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '1.05rem', fontWeight: 800, margin: '0 0 0.35rem' }}>
              <ClipboardCheck className="w-5 h-5" style={{ color: 'var(--primary-color)' }} /> Kiểm tra hồ sơ đăng ký tạm trú
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', margin: 0 }}>
              Chỉ hồ sơ đã xác thực CCCD và đủ thông tin cư trú mới được ghi nhận vào sổ tạm trú nội bộ.
            </p>
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', background: 'var(--surface-color)', borderRadius: '999px', padding: '0.45rem 0.75rem' }}>
            {readiness.length} hồ sơ được kiểm tra
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
          {[
            { key: 'COMPLETE', label: 'Đủ điều kiện', value: completeCount, color: 'var(--success-color)' },
            { key: 'MISSING', label: 'Cần bổ sung', value: missingCount, color: 'var(--warning-color)' },
            { key: 'REGISTERED', label: 'Đã đăng ký tạm trú', value: registeredCount, color: 'var(--primary-color)' },
          ].map(item => (
            <button key={item.key} type="button" onClick={() => setResidenceFilter(residenceFilter === item.key ? 'ALL' : item.key as typeof residenceFilter)} style={{ textAlign: 'left', border: residenceFilter === item.key ? `1px solid ${item.color}` : '1px solid var(--surface-border)', background: residenceFilter === item.key ? 'var(--surface-color)' : 'transparent', borderRadius: 'var(--radius-md)', padding: '0.8rem 0.9rem', cursor: 'pointer' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem', marginBottom: '0.25rem' }}>{item.label}</div>
              <div style={{ color: item.color, fontSize: '1.3rem', fontWeight: 800 }}>{item.value}</div>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {loading ? (
            <div className="skeleton" style={{ height: 62, borderRadius: 'var(--radius-md)' }} />
          ) : filteredReadiness.length === 0 ? (
            <div style={{ padding: '1.25rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-color)', color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center' }}>
              Không có hồ sơ phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            filteredReadiness.map(item => (
              <div key={item.residentId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', padding: '0.8rem 0.9rem', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', background: 'var(--surface-color)' }}>
                <div style={{ minWidth: 220, flex: '1 1 260px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <strong style={{ fontSize: '0.9rem' }}>{item.residentName}</strong>
                    {item.registered && <span style={{ color: 'var(--success-color)', fontSize: '0.68rem', fontWeight: 700 }}>ĐÃ GHI NHẬN</span>}
                  </div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Tòa {item.block} · Căn {item.apartment}</div>
                  {!item.profileComplete && (
                    <div style={{ color: 'var(--warning-color)', fontSize: '0.72rem', marginTop: '0.35rem', lineHeight: 1.4 }}>
                      Thiếu: {item.missingFields.join(' · ')}
                    </div>
                  )}
                  {item.profileComplete && !item.registered && (
                    <div style={{ color: 'var(--success-color)', fontSize: '0.72rem', marginTop: '0.35rem' }}>Đã đủ thông tin để đăng ký.</div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {!item.profileComplete && !item.registered && (
                    <button
                      type="button"
                      className="btn"
                      disabled={notifyingResidentId === item.residentId}
                      title={item.userId ? 'Gửi trực tiếp đến tài khoản cư dân' : 'Gửi theo căn hộ vì hồ sơ chưa liên kết tài khoản'}
                      onClick={() => void handleNotifyIncompleteProfile(item)}
                      style={{ minWidth: 178, justifyContent: 'center', background: 'var(--warning-light)', color: 'var(--warning-color)', border: '1px solid color-mix(in srgb, var(--warning-color) 35%, transparent)', cursor: notifyingResidentId === item.residentId ? 'wait' : 'pointer' }}
                    >
                      {notifyingResidentId === item.residentId
                        ? <><RefreshCw className="w-4 h-4 spin" /> Đang gửi...</>
                        : <><Send className="w-4 h-4" /> {notifiedResidentIds.has(item.residentId) ? 'Gửi lại nhắc' : 'Thông báo bổ sung'}</>}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn"
                    disabled={!item.profileComplete || item.registered}
                    title={item.profileComplete ? (item.registered ? 'Cư dân đã được ghi nhận' : 'Đăng ký tạm trú') : 'Cần bổ sung đủ thông tin hồ sơ'}
                    onClick={() => setSelectedForResidence(item)}
                    style={{ minWidth: 165, justifyContent: 'center', background: item.registered ? 'var(--surface-solid)' : item.profileComplete ? 'var(--primary-color)' : 'var(--surface-solid)', color: item.registered ? 'var(--text-muted)' : item.profileComplete ? '#fff' : 'var(--text-muted)', border: item.registered || !item.profileComplete ? '1px solid var(--surface-border)' : 'none', opacity: item.profileComplete && !item.registered ? 1 : 0.8, cursor: item.profileComplete && !item.registered ? 'pointer' : 'not-allowed' }}
                  >
                    {item.registered ? <><CheckCircle2 className="w-4 h-4" /> Đã đăng ký</> : item.profileComplete ? <><ClipboardCheck className="w-4 h-4" /> Đăng ký tạm trú</> : 'Chưa đủ hồ sơ'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Grid: ID Cards layout */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 200, borderRadius: 'var(--radius-xl)' }} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: '6rem 2rem', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--surface-solid)', borderRadius: 'var(--radius-xl)' }}>
          <Users className="w-16 h-16" style={{ margin: '0 auto 1.5rem', opacity: 0.2 }} />
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>Không tìm thấy cư dân</h3>
          <p>Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.5rem' }}>
          {filtered.map(r => {
            const isFemale = r.gender === 'FEMALE';
            const themeColor = isFemale ? '#ec4899' : '#3b82f6';
            
            return (
              <div key={r.id} className="fade-in" style={{
                background: 'var(--surface-solid)',
                borderRadius: 'var(--radius-xl)',
                overflow: 'hidden',
                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05), 0 8px 10px -6px rgba(0,0,0,0.01)',
                border: '1px solid var(--surface-border)',
                transition: 'transform 0.2s, box-shadow 0.2s',
                display: 'flex', flexDirection: 'column',
                position: 'relative'
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-4px)'; (e.currentTarget as HTMLElement).style.boxShadow = '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.05)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'none'; (e.currentTarget as HTMLElement).style.boxShadow = '0 10px 25px -5px rgba(0,0,0,0.05), 0 8px 10px -6px rgba(0,0,0,0.01)'; }}
              >
                
                {/* Header Decoration */}
                <div style={{ height: 60, background: `linear-gradient(135deg, ${themeColor} 0%, ${themeColor}88 100%)`, opacity: 0.15, position: 'absolute', top: 0, left: 0, right: 0 }} />

                {/* Card Top */}
                <div style={{ padding: '1.5rem 1.5rem 0', display: 'flex', gap: '1.25rem', position: 'relative', zIndex: 1 }}>
                  {r.avatar ? (
                    <AuthenticatedImage src={r.avatar} alt={r.name} style={{ width: 72, height: 72, borderRadius: '24px', objectFit: 'cover', boxShadow: 'var(--shadow-md)', border: '2px solid var(--surface-solid)' }} />
                  ) : (
                    <div style={{ width: 72, height: 72, borderRadius: '24px', background: `linear-gradient(135deg, ${themeColor}22 0%, ${themeColor}11 100%)`, color: themeColor, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem', fontWeight: 800, boxShadow: 'var(--shadow-md)', border: '2px solid var(--surface-solid)' }}>
                      {r.name.charAt(0)}
                    </div>
                  )}
                  <div style={{ paddingTop: '0.25rem', flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <h3 style={{ fontSize: '1.125rem', fontWeight: 800, margin: '0 0 0.25rem', lineHeight: 1.2 }}>{r.name}</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>
                          <Home className="w-3.5 h-3.5" style={{ color: 'var(--primary-color)' }} /> Tòa {r.block} - Căn {r.apartment}
                          {r.verificationStatus === 'VERIFIED' && <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--success-color)' }} aria-label="Đã xác thực CCCD" />}
                        </div>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                  </div>
                </div>

                {/* Info List */}
                <div style={{ padding: '1.5rem', flex: 1 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '0.25rem' }}>Điện thoại</div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Phone className="w-3.5 h-3.5" style={{ color: 'var(--primary-color)' }}/> {r.phone}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '0.25rem' }}>Đăng ký cư trú</div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Calendar className="w-3.5 h-3.5" style={{ color: 'var(--primary-color)' }}/> {r.joinDate}</div>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '0.25rem' }}>CCCD/CMND</div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><CreditCard className="w-3.5 h-3.5" style={{ color: 'var(--primary-color)' }}/> {r.idCard}</div>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div style={{ background: 'var(--surface-color)', padding: '0.75rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--surface-border)' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>ID: {r.id}</div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn-icon" style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)' }} onClick={() => { setSelected(r); setModal('edit'); }}>
                      <Edit className="w-4 h-4" />
                    </button>
                    <button className="btn-icon" style={{ background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid rgba(244,63,94,0.2)' }} onClick={() => { setSelected(r); setModal('delete'); }}>
                      <Trash2 className="w-4 h-4" />
                    </button>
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
