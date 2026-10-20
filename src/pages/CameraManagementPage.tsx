import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { camerasApi, type Camera, type CameraInput } from '../api/cameras';
import { ApiError } from '../api/client';
import { doorsApi, type Door } from '../api/doors';
import { useToast } from '../hooks/useToast';
import { useTrongCa } from '../auth/useTrongCa';
import { NgoaiCaBanner } from '../components/NgoaiCaBanner';
import {
  Video, Search, Plus, Trash2, X, Save, RefreshCw, AlertTriangle,
  CheckCircle2, MapPin, Settings, Server, Activity, WifiOff, Settings2,
  VideoOff
} from 'lucide-react';

/* ─── Config ─── */
const STATUS_CFG = {
  ONLINE: { label: 'Trực tuyến', color: '#10b981', icon: Activity },
  OFFLINE: { label: 'Mất kết nối', color: '#f43f5e', icon: WifiOff },
  MAINTENANCE: { label: 'Đang bảo trì', color: '#f59e0b', icon: Settings2 },
} as const;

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

/* ─── Form Modal ─── */
/** URL đã che do backend trả: `rtsp://user:***@ip:554/streamX` → tách lại để điền form. */
const RTSP_GHEP = /^rtsp:\/\/([^:/@]+):(.*)@([^:/@]+):554\/(stream[12])$/;

function CameraFormModal({ cam, doors, onClose, onSave }: { cam?: Camera; doors: Door[]; onClose: () => void; onSave: (c: Camera) => void }) {
  const isEdit = !!cam;
  const [form, setForm] = useState<CameraInput>({
    name: cam?.name ?? '',
    location: cam?.location ?? '',
    status: cam?.status ?? 'ONLINE' as Camera['status'],
    ipAddress: cam?.ipAddress ?? '192.168.1.',
    resolution: cam?.resolution ?? '1080p',
    brand: cam?.brand ?? 'Hikvision',
    type: cam?.type ?? 'KIOSK',
    rtspUrl: cam?.rtspUrl ?? null,
    gate: cam?.gate ?? 'CONG_CHINH',
    direction: cam?.direction ?? 'IN',
    doorId: cam?.doorId ?? null,
  });
  // URL cũ ghép được thành các ô riêng thì sửa bằng ô; không thì để ở ô "URL đầy đủ".
  const tach = cam?.rtspUrl ? RTSP_GHEP.exec(cam.rtspUrl) : null;
  const daCoMatKhau = !!tach;
  const [nhapUrl, setNhapUrl] = useState(!!cam?.rtspUrl && !tach);
  const [urlDayDu, setUrlDayDu] = useState(cam?.rtspUrl ?? '');
  const [taiKhoan, setTaiKhoan] = useState(tach?.[1] ?? '');
  const [matKhau, setMatKhau] = useState('');
  const [luong, setLuong] = useState(tach?.[4] ?? 'stream2');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (key: keyof CameraInput, value: string) => setForm(current => ({ ...current, [key]: value } as CameraInput));
  const isRtsp = form.type === 'RTSP';
  // Chỉ cửa đã duyệt mới ghép được; giữ cửa đang ghép trong danh sách dù đã bị vô hiệu để không mất lựa chọn.
  const cuaChon = doors.filter(d => d.trangThai === 'HOAT_DONG' || d.id === form.doorId);

  /** Ghép URL RTSP từ form; trả chuỗi lỗi nếu thiếu thông tin. */
  const ghepUrl = (): { url: string } | { loi: string } => {
    if (nhapUrl) {
      const url = urlDayDu.trim();
      if (!/^rtsp:\/\/\S+$/.test(url)) return { loi: 'URL phải bắt đầu bằng rtsp:// và không có dấu cách.' };
      return { url };
    }
    const ip = form.ipAddress.trim();
    const user = taiKhoan.trim();
    if (!/^[A-Za-z0-9.-]+$/.test(ip) || ip.endsWith('.')) return { loi: 'Nhập địa chỉ IP đầy đủ của camera.' };
    if (!user) return { loi: 'Nhập tài khoản camera.' };
    if (/[:/@]/.test(user)) return { loi: 'Tài khoản camera không được chứa : / @' };
    if (!matKhau && !daCoMatKhau) return { loi: 'Nhập mật khẩu camera.' };
    // Để trống mật khẩu khi sửa = gửi lại "***", backend giữ mật khẩu cũ.
    return { url: `rtsp://${user}:${matKhau || '***'}@${ip}:554/${luong}` };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    let rtspUrl: string | null = null;
    if (isRtsp) {
      const kq = ghepUrl();
      if ('loi' in kq) { setError(kq.loi); return; }
      rtspUrl = kq.url;
    }
    const body: CameraInput = { ...form, rtspUrl, gate: form.gate.trim() || 'CONG_CHINH', doorId: form.doorId || null };
    setSaving(true);
    try {
      const result = isEdit ? await camerasApi.update(cam!.id, body) : await camerasApi.create(body);
      onSave(result);
      onClose();
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  };

  const nhom = { marginBottom: 0 } as const;
  const sao = <span style={{ color: 'var(--danger-color)' }}>*</span>;

  return (
    <Modal title={isEdit ? 'Cài đặt Camera' : 'Thêm Camera mới'} onClose={onClose} width={560}>
      <form onSubmit={handleSubmit}>
        <div style={{ padding: '1.25rem 1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
          {[
            { k: 'name', l: 'Tên Camera', p: 'VD: Cam Sảnh 01', r: true, span: 2 },
            { k: 'location', l: 'Vị trí lắp đặt', p: 'Sảnh Tòa A, Hầm...', r: true },
            { k: 'ipAddress', l: 'Địa chỉ IP', p: '192.168.1.x', r: true },
            { k: 'resolution', l: 'Độ phân giải', select: [{v:'720p',l:'720p HD'}, {v:'1080p',l:'1080p Full HD'}, {v:'2K',l:'2K QHD'}, {v:'4K',l:'4K UHD'}], r: true },
            { k: 'brand', l: 'Hãng sản xuất', p: 'Hikvision, Dahua...', r: true },
          ].map(f => (
            <div key={f.k} className="form-group" style={{ marginBottom: 0, gridColumn: f.span ? `span ${f.span}` : undefined }}>
              <label className="form-label">{f.l} {f.r && <span style={{ color: 'var(--danger-color)' }}>*</span>}</label>
              {f.select ? (
                <select className="form-input" value={(form as any)[f.k]} onChange={e => set(f.k as keyof CameraInput, e.target.value)} required>
                  {f.select.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
                </select>
              ) : (
                <input className="form-input" type="text" placeholder={f.p} value={String(form[f.k as keyof CameraInput] ?? '')} onChange={e => set(f.k as keyof CameraInput, e.target.value)} required={!!f.r} />
              )}
            </div>
          ))}

          <div className="form-group" style={nhom}>
            <label className="form-label">Loại camera</label>
            <select className="form-input" value={form.type} onChange={e => set('type', e.target.value)}>
              <option value="KIOSK">Kiosk (webcam trang Quét mặt)</option>
              <option value="RTSP">Camera IP (RTSP)</option>
            </select>
          </div>
          <div className="form-group" style={nhom}>
            <label className="form-label">Cửa ghép</label>
            <select className="form-input" value={form.doorId ?? ''} onChange={e => setForm(c => ({ ...c, doorId: e.target.value || null }))}>
              <option value="">Không ghép</option>
              {cuaChon.map(d => <option key={d.id} value={d.id}>{d.ten || d.deviceId}{d.trangThai !== 'HOAT_DONG' ? ' (đã vô hiệu)' : ''}</option>)}
            </select>
          </div>
          <div className="form-group" style={nhom}>
            <label className="form-label">Cổng</label>
            <input className="form-input" type="text" placeholder="CONG_CHINH" maxLength={50} value={form.gate} onChange={e => set('gate', e.target.value)} />
          </div>
          <div className="form-group" style={nhom}>
            <label className="form-label">Chiều</label>
            <select className="form-input" value={form.direction} onChange={e => set('direction', e.target.value)}>
              <option value="IN">Vào</option>
              <option value="OUT">Ra</option>
            </select>
          </div>

          {isRtsp && (
            <div style={{ gridColumn: 'span 2', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem', padding: '.875rem', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)' }}>
              <label style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '.4rem', fontSize: '.85rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={nhapUrl} onChange={e => setNhapUrl(e.target.checked)} /> Nhập URL đầy đủ (camera hãng khác)
              </label>
              {nhapUrl ? (
                <div className="form-group" style={{ ...nhom, gridColumn: 'span 2' }}>
                  <label className="form-label">URL RTSP {sao}</label>
                  <input className="form-input" type="text" placeholder="rtsp://user:pass@192.168.1.10:554/..." maxLength={300} value={urlDayDu} onChange={e => setUrlDayDu(e.target.value)} />
                  {urlDayDu.includes('***') && <small style={{ color: 'var(--text-muted)' }}>Giữ nguyên *** để dùng lại mật khẩu cũ.</small>}
                </div>
              ) : (
                <>
                  <div className="form-group" style={nhom}>
                    <label className="form-label">Tài khoản camera {sao}</label>
                    <input className="form-input" type="text" autoComplete="off" value={taiKhoan} onChange={e => setTaiKhoan(e.target.value)} />
                  </div>
                  <div className="form-group" style={nhom}>
                    <label className="form-label">Mật khẩu {!daCoMatKhau && sao}</label>
                    <input className="form-input" type="password" autoComplete="new-password" placeholder={daCoMatKhau ? 'Để trống = giữ mật khẩu cũ' : ''} value={matKhau} onChange={e => setMatKhau(e.target.value)} />
                  </div>
                  <div className="form-group" style={nhom}>
                    <label className="form-label">Luồng</label>
                    <select className="form-input" value={luong} onChange={e => setLuong(e.target.value)}>
                      <option value="stream2">stream2 (nhẹ, khuyên dùng)</option>
                      <option value="stream1">stream1 (nét)</option>
                    </select>
                  </div>
                  <div style={{ alignSelf: 'end', fontSize: '.75rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                    rtsp://{taiKhoan || 'user'}:***@{form.ipAddress || 'ip'}:554/{luong}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="form-group" style={{ marginBottom: 0, gridColumn: 'span 2' }}>
            <label className="form-label">Trạng thái kết nối</label>
            <div style={{ display: 'flex', gap: '1rem' }}>
              {[
                { v: 'ONLINE', l: 'Trực tuyến' },
                { v: 'OFFLINE', l: 'Mất kết nối' },
                { v: 'MAINTENANCE', l: 'Bảo trì' }
              ].map(s => (
                <label key={s.v} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                  <input type="radio" name="cam_status" value={s.v} checked={form.status === s.v} onChange={e => set('status', e.target.value)} />
                  {s.l}
                </label>
              ))}
            </div>
          </div>
        </div>
        {error && <div style={{ margin: '0 1.5rem 1rem', padding: '.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--danger-color)', background: 'var(--danger-light)', color: 'var(--danger-color)', fontSize: '.82rem' }}><AlertTriangle className="w-4 h-4" style={{ verticalAlign: '-.15em', marginRight: '.35rem' }} />{error}</div>}
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> Lưu cấu hình</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─── Delete Confirm ─── */
function DeleteModal({ cam, onClose, onConfirm }: { cam: Camera; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const handle = async () => { setDeleting(true); setError(''); try { await camerasApi.remove(cam.id); onConfirm(); onClose(); } catch (err) { setError(errorText(err)); } finally { setDeleting(false); } };
  return (
    <Modal title="Xác nhận gỡ Camera" onClose={onClose} width={420}>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-color)', flexShrink: 0 }}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p style={{ fontWeight: 500, marginBottom: '0.375rem' }}>Bạn muốn xóa cấu hình <b style={{ color: 'var(--danger-color)' }}>"{cam.name}"</b>?</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Hệ thống sẽ mất kết nối với camera này.</p>
          </div>
        </div>
        {error && <p style={{ color: 'var(--danger-color)', fontSize: '.82rem' }}>{error}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={onClose}>Hủy bỏ</button>
          <button className="btn" style={{ background: 'var(--danger-color)', color: 'white' }} onClick={handle} disabled={deleting}>
            {deleting ? <><RefreshCw className="w-4 h-4 spin" /> Đang xóa...</> : <><Trash2 className="w-4 h-4" /> Gỡ camera</>}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ─── Main Page ─── */
export function CameraManagementPage() {
  const { chiXem } = useTrongCa();
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [doors, setDoors] = useState<Door[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<Camera | null>(null);
  const { toast, showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setCameras(await camerasApi.list()); }
    catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
    // Danh sách cửa chỉ để hiện tên cửa ghép và cho form chọn — lỗi thì bỏ qua, không chặn trang.
    try { setDoors(await doorsApi.list()); } catch { /* giữ danh sách cũ */ }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = cameras.filter(c =>
    (c.name.toLowerCase().includes(search.toLowerCase()) || c.location.toLowerCase().includes(search.toLowerCase()) || c.ipAddress.includes(search)) &&
    (statusFilter ? c.status === statusFilter : true)
  );

  const handleSave = (c: Camera) => {
    setCameras(prev => {
      const idx = prev.findIndex(x => x.id === c.id);
      return idx >= 0 ? prev.map(x => x.id === c.id ? c : x) : [c, ...prev];
    });
    showToast(modal === 'edit' ? 'Đã cập nhật camera.' : 'Đã thêm camera mới.');
  };

  const handleDelete = () => {
    setCameras(prev => prev.filter(x => x.id !== selected?.id));
    setSelected(null);
    showToast('Đã xóa camera.');
  };

  const onlineCount = cameras.filter(c => c.status === 'ONLINE').length;
  const offlineCount = cameras.filter(c => c.status === 'OFFLINE').length;
  const maintenanceCount = cameras.filter(c => c.status === 'MAINTENANCE').length;

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minHeight: 'calc(100vh - 4rem)' }}>
      {toast && (
        <div className="fade-in" style={{ position: 'fixed', bottom: '2rem', right: '2rem', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {error && <div role="alert" style={{ padding: '.75rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--danger-color)', background: 'var(--danger-light)', color: 'var(--danger-color)', fontSize: '.85rem', display: 'flex', alignItems: 'center', gap: '.5rem' }}><AlertTriangle className="w-4 h-4" />{error}</div>}

      {modal === 'create' && <CameraFormModal doors={doors} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <CameraFormModal cam={selected} doors={doors} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'delete' && selected && <DeleteModal cam={selected} onClose={() => setModal(null)} onConfirm={handleDelete} />}

      {chiXem && <NgoaiCaBanner />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Hệ thống Camera An Ninh</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Theo dõi trạng thái cấu hình camera an ninh trong khu vực</p>
        </div>
        <div style={{ display: 'flex', gap: '0.625rem' }}>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={handleRefresh}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới danh sách
          </button>
          <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.825rem' }} disabled={chiXem} onClick={() => setModal('create')}>
            <Plus className="w-4 h-4" /> Thêm Camera
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.125rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Tổng số Camera</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800 }}>{cameras.length}</div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.125rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#10b981', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Đang hoạt động</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#10b981' }}>{onlineCount}</div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.125rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#f43f5e', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Mất tín hiệu</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f43f5e' }}>{offlineCount}</div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.125rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#f59e0b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Đang bảo trì</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f59e0b' }}>{maintenanceCount}</div>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '1rem', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)' }}>
        <div style={{ position: 'relative', flex: '0 0 auto' }}>
          <Search className="w-4 h-4" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input type="text" className="form-input" placeholder="Tìm tên cam, vị trí, IP..." value={search} onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '2.25rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', fontSize: '0.825rem', width: 280 }} />
        </div>

        <select className="form-input" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ padding: '0.5rem', fontSize: '0.825rem', minWidth: 160 }}>
          <option value="">Tất cả trạng thái</option>
          <option value="ONLINE">Đang hoạt động</option>
          <option value="OFFLINE">Mất kết nối</option>
          <option value="MAINTENANCE">Bảo trì</option>
        </select>
        
        <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>Đang xem: {filtered.length} luồng</span>
      </div>

      {/* Grid: trạng thái và cấu hình camera */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 240, borderRadius: 'var(--radius-lg)' }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)' }}>
          <VideoOff className="w-12 h-12" style={{ margin: '0 auto 1rem', opacity: 0.3, display: 'block' }} />
          Không tìm thấy camera nào phù hợp.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
          {filtered.map(cam => {
            const isOnline = cam.status === 'ONLINE';
            return (
              <div key={cam.id} className="fade-in" style={{
                background: '#0f172a', /* Dark slate background for CCTV feel */
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                position: 'relative',
                display: 'flex', flexDirection: 'column',
                boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1), 0 4px 12px rgba(0,0,0,0.1)',
                height: 240
              }}>
                {/* The "Video Feed" area */}
                <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundImage: isOnline ? 'radial-gradient(circle at center, #1e293b 0%, #0f172a 100%)' : 'none', backgroundSize: '4px 4px' }}>
                  {isOnline ? (
                    <div style={{ opacity: 0.75, color: 'rgba(255,255,255,0.8)', textAlign: 'center' }}>
                      <Video className="w-16 h-16" />
                      <div style={{ fontSize: '0.72rem', marginTop: '0.35rem' }}>Đã cấu hình · Chưa có luồng trực tiếp</div>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', color: '#f43f5e' }}>
                      <VideoOff className="w-12 h-12" style={{ margin: '0 auto 0.5rem', opacity: 0.8 }} />
                      <div style={{ fontSize: '0.875rem', fontWeight: 800, letterSpacing: '2px', opacity: 0.9 }}>NO SIGNAL</div>
                    </div>
                  )}

                  {/* Top overlay */}
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ color: 'white', fontWeight: 600, fontSize: '0.875rem', textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>{cam.name}</div>
                      <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <MapPin className="w-3 h-3" /> {cam.location}
                      </div>
                      <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.2rem' }}>
                        {cam.type === 'RTSP' && <span title={cam.trucTuyen ? 'Đang nhận hình' : 'Không nhận được hình'} style={{ width: 7, height: 7, borderRadius: '50%', background: cam.trucTuyen ? '#10b981' : '#f43f5e' }} />}
                        <span style={{ fontWeight: 700 }}>{cam.type === 'RTSP' ? 'RTSP' : 'Kiosk'}</span>
                        <span>· {cam.gate} · {cam.direction === 'OUT' ? 'Ra' : 'Vào'}</span>
                        <span>· {cam.doorId ? `Cửa: ${(() => { const d = doors.find(x => x.id === cam.doorId); return d ? (d.ten || d.deviceId) : 'đã ghép'; })()}` : 'Chưa ghép cửa'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Overlay Settings Button (appears on hover) */}
                  <div style={{ position: 'absolute', top: '0.75rem', right: '0.75rem', display: 'flex', gap: '0.25rem' }}>
                     <button className="btn-icon" style={{ background: 'rgba(0,0,0,0.5)', color: 'white', border: 'none', padding: '0.35rem' }} disabled={chiXem} onClick={() => { setSelected(cam); setModal('edit'); }}>
                       <Settings className="w-4 h-4" />
                     </button>
                     <button className="btn-icon" style={{ background: 'rgba(0,0,0,0.5)', color: '#f43f5e', border: 'none', padding: '0.35rem' }} disabled={chiXem} onClick={() => { setSelected(cam); setModal('delete'); }}>
                       <Trash2 className="w-4 h-4" />
                     </button>
                  </div>
                </div>

                {/* Bottom info bar */}
                <div style={{ background: 'rgba(0,0,0,0.4)', padding: '0.625rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem' }}>
                      <Server className="w-3.5 h-3.5" />
                      <span style={{ fontFamily: 'monospace' }}>{cam.ipAddress}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem' }}>
                      <span style={{ fontWeight: 700 }}>{cam.resolution}</span>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: STATUS_CFG[cam.status].color, fontSize: '0.75rem', fontWeight: 600 }}>
                    {(() => { const Icon = STATUS_CFG[cam.status].icon; return <Icon className="w-3.5 h-3.5" />; })()}
                    {STATUS_CFG[cam.status].label}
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
