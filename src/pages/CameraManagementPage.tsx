import { useState, useEffect, useCallback } from 'react';
import { camerasApi, type Camera, type CameraInput } from '../api/cameras';
import { ApiError } from '../api/client';
import { Alert, EmptyState, Field, Modal, PageHeader, SearchBox, Skeleton, StatCard, useToast } from '../components/ui';
import { useTrongCa } from '../auth/useTrongCa';
import { useQuyen } from '../auth/useQuyen';
import { NgoaiCaBanner } from '../components/NgoaiCaBanner';
import { AnhTrucTiep } from '../components/camera/AnhTrucTiep';
import {
  Video, Plus, Trash2, Save, RefreshCw, AlertTriangle,
  MapPin, Settings, Server, Activity, WifiOff, Settings2,
  VideoOff, Cctv, Maximize2,
} from 'lucide-react';
import '../styles/security.css';

/* ─── Config ─── */
const STATUS_CFG = {
  ONLINE: { label: 'Trực tuyến', cls: 'text-success', icon: Activity },
  OFFLINE: { label: 'Mất kết nối', cls: 'text-danger', icon: WifiOff },
  MAINTENANCE: { label: 'Đang bảo trì', cls: 'text-warning', icon: Settings2 },
} as const;

function errorText(error: unknown) {
  return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.';
}

/** URL đã che do backend trả: `rtsp://user:***@ip[:port]/duong-dan` → tài khoản, cổng, đường dẫn. */
const RTSP_TACH = /^rtsp:\/\/([^:/@]+):.*@[^:/@]+(?::(\d+))?\/(.+)$/;
/** Luồng hay gặp; còn lại chọn "Khác" và gõ đường dẫn. */
const LUONG_MAU = [
  { v: 'stream2', l: 'stream2 — Tapo, nhẹ (nên dùng)' },
  { v: 'stream1', l: 'stream1 — Tapo, nét' },
  { v: 'Streaming/Channels/102', l: 'Hikvision — luồng phụ' },
  { v: 'Streaming/Channels/101', l: 'Hikvision — luồng chính' },
  { v: 'cam/realmonitor?channel=1&subtype=1', l: 'Dahua/Imou — luồng phụ' },
];

/* ─── Form Modal ─── */
function CameraFormModal({ cam, onClose, onSave }: { cam?: Camera; onClose: () => void; onSave: (c: Camera) => void }) {
  const isEdit = !!cam;
  const tach = cam?.rtspUrl ? RTSP_TACH.exec(cam.rtspUrl) : null;
  const [taiKhoan, setTaiKhoan] = useState(tach?.[1] ?? '');
  const [matKhau, setMatKhau] = useState('');
  const [cong, setCong] = useState(tach?.[2] ?? '554');
  const [luong, setLuong] = useState(tach?.[3] ?? 'stream2');
  const luongKhac = !LUONG_MAU.some(o => o.v === luong);
  /** Camera đã có URL: để trống mật khẩu = gửi `***`, backend giữ mật khẩu cũ. */
  const daCoMatKhau = !!tach;

  /** null = không xem trực tiếp (bỏ trống tài khoản). */
  function ghepRtsp(): { url: string | null } | { loi: string } {
    const user = taiKhoan.trim();
    if (!user) return matKhau ? { loi: 'Nhập tài khoản camera.' } : { url: null };
    const ip = form.ipAddress.trim();
    if (!/^[A-Za-z0-9.-]+$/.test(ip) || ip.endsWith('.')) return { loi: 'Nhập đủ địa chỉ IP của camera.' };
    if (/[:/@]/.test(user)) return { loi: 'Tài khoản camera không được chứa : / @' };
    if (!matKhau && !daCoMatKhau) return { loi: 'Nhập mật khẩu camera.' };
    if (!/^\d{1,5}$/.test(cong.trim())) return { loi: 'Cổng RTSP phải là số (thường là 554).' };
    const duongDan = luong.trim().replace(/^\/+/, '');
    if (!duongDan) return { loi: 'Nhập đường dẫn luồng của camera.' };
    return { url: `rtsp://${user}:${matKhau || '***'}@${ip}:${cong.trim()}/${duongDan}` };
  }
  const [form, setForm] = useState<CameraInput>({
    name: cam?.name ?? '',
    location: cam?.location ?? '',
    status: cam?.status ?? 'ONLINE' as Camera['status'],
    ipAddress: cam?.ipAddress ?? '192.168.1.',
    resolution: cam?.resolution ?? '1080p',
    brand: cam?.brand ?? 'Hikvision',
    rtspUrl: null,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (key: keyof CameraInput, value: string) => setForm(current => ({ ...current, [key]: value } as CameraInput));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rtsp = ghepRtsp();
    if ('loi' in rtsp) { setError(rtsp.loi); return; }
    setSaving(true);
    setError('');
    try {
      const body = { ...form, rtspUrl: rtsp.url };
      const result = isEdit ? await camerasApi.update(cam!.id, body) : await camerasApi.create(body);
      onSave(result);
      onClose();
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  };

  return (
    <Modal title={isEdit ? 'Cài đặt Camera' : 'Thêm Camera mới'} icon={<Cctv className="w-5 h-5 text-accent" />} onClose={onClose} width={560}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
        <button type="submit" form="camera-form" className="btn btn-primary" disabled={saving}>
          {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> Lưu cấu hình</>}
        </button>
      </>}>
      <form id="camera-form" onSubmit={handleSubmit}>
        <div className="form-grid">
          {[
            { k: 'name', l: 'Tên Camera', p: 'VD: Cam Sảnh 01', r: true, span: 2 },
            { k: 'location', l: 'Vị trí lắp đặt', p: 'Sảnh Tòa A, Hầm...', r: true },
            { k: 'ipAddress', l: 'Địa chỉ IP', p: '192.168.1.x', r: true },
            { k: 'resolution', l: 'Độ phân giải', select: [{v:'720p',l:'720p HD'}, {v:'1080p',l:'1080p Full HD'}, {v:'2K',l:'2K QHD'}, {v:'4K',l:'4K UHD'}], r: true },
            { k: 'brand', l: 'Hãng sản xuất', p: 'Hikvision, Dahua...', r: true },
          ].map(f => (
            <Field key={f.k} label={f.l} htmlFor={`cam-${f.k}`} required={f.r} className={f.span ? 'span-2' : ''}>
              {f.select ? (
                <select id={`cam-${f.k}`} className="form-input" value={form[f.k as keyof CameraInput] ?? ''} onChange={e => set(f.k as keyof CameraInput, e.target.value)} required>
                  {f.select.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
                </select>
              ) : (
                <input id={`cam-${f.k}`} className="form-input" type="text" placeholder={f.p} value={form[f.k as keyof CameraInput] ?? ''} onChange={e => set(f.k as keyof CameraInput, e.target.value)} required={!!f.r} />
              )}
            </Field>
          ))}

          <fieldset className="form-group span-2 m-0">
            <legend className="form-label">Xem trực tiếp (RTSP)</legend>
            <div className="text-xs text-muted mb-2">
              Tài khoản camera tạo trong app của hãng (Tapo: Cài đặt nâng cao → Tài khoản camera). Bỏ trống tài khoản nếu chỉ theo dõi trạng thái.
            </div>
            <div className="form-grid">
              <Field label="Tài khoản" htmlFor="cam-taiKhoan" className="m-0">
                <input id="cam-taiKhoan" className="form-input" type="text" autoComplete="off" value={taiKhoan} onChange={e => setTaiKhoan(e.target.value)} />
              </Field>
              <Field label="Mật khẩu" htmlFor="cam-matKhau" className="m-0"
                hint={daCoMatKhau ? 'Để trống = giữ mật khẩu cũ.' : undefined}>
                <input id="cam-matKhau" className="form-input" type="password" autoComplete="new-password"
                  placeholder={daCoMatKhau ? '••••••' : ''} value={matKhau} onChange={e => setMatKhau(e.target.value)} />
              </Field>
              <Field label="Luồng" htmlFor="cam-luong" className="m-0">
                <select id="cam-luong" className="form-input" value={luongKhac ? '' : luong} onChange={e => setLuong(e.target.value)}>
                  {LUONG_MAU.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
                  <option value="">Khác (tự nhập đường dẫn)</option>
                </select>
              </Field>
              <Field label="Cổng RTSP" htmlFor="cam-cong" className="m-0">
                <input id="cam-cong" className="form-input" type="text" inputMode="numeric" value={cong} onChange={e => setCong(e.target.value)} />
              </Field>
              {luongKhac && (
                <Field label="Đường dẫn luồng" htmlFor="cam-duongDan" className="span-2 m-0" hint="Phần sau ip:cổng/ trong URL RTSP của hãng.">
                  <input id="cam-duongDan" className="form-input mono" type="text" autoComplete="off" placeholder="VD: live/ch0" value={luong} onChange={e => setLuong(e.target.value)} />
                </Field>
              )}
            </div>
          </fieldset>

          <fieldset className="form-group span-2 m-0">
            <legend className="form-label">Trạng thái kết nối</legend>
            <div className="row">
              {[
                { v: 'ONLINE', l: 'Trực tuyến' },
                { v: 'OFFLINE', l: 'Mất kết nối' },
                { v: 'MAINTENANCE', l: 'Bảo trì' }
              ].map(s => (
                <label key={s.v} className="row sec-tight text-sm">
                  <input type="radio" name="cam_status" value={s.v} checked={form.status === s.v} onChange={e => set('status', e.target.value)} />
                  {s.l}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        {error && <div className="mt-6"><Alert tone="danger">{error}</Alert></div>}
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
    <Modal title="Xác nhận gỡ Camera" icon={<AlertTriangle className="w-5 h-5 text-danger" />} onClose={onClose} width={420}
      footer={<>
        <button className="btn btn-secondary" onClick={onClose}>Hủy bỏ</button>
        <button className="btn btn-danger" onClick={handle} disabled={deleting}>
          {deleting ? <><RefreshCw className="w-4 h-4 spin" /> Đang xóa...</> : <><Trash2 className="w-4 h-4" /> Gỡ camera</>}
        </button>
      </>}>
      <div className="stack-sm">
        <p className="m-0 font-medium">Bạn muốn xóa cấu hình <b className="text-danger">"{cam.name}"</b>?</p>
        <p className="m-0 text-sm text-muted">Hệ thống sẽ mất kết nối với camera này.</p>
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    </Modal>
  );
}

/* ─── Xem phóng to ─── */
function XemCameraModal({ cam, onClose }: { cam: Camera; onClose: () => void }) {
  return (
    <Modal title={cam.name} icon={<Cctv className="w-5 h-5 text-accent" />} onClose={onClose} width={1100}>
      <div className="stack-sm">
        <AnhTrucTiep cameraId={cam.id} height={null} />
        <div className="row text-sm text-muted"><MapPin className="w-4 h-4" /> {cam.location} · <span className="mono">{cam.ipAddress}</span> · {cam.resolution}</div>
      </div>
    </Modal>
  );
}

/* ─── Main Page ─── */
export function CameraManagementPage() {
  const { ngoaiCa } = useTrongCa();
  // Thêm/sửa/gỡ theo quyền CAMERA_MANAGE (bảo vệ sẵn có, ban quản lý được cấp thêm); ca trực chỉ khóa bảo vệ.
  const { co } = useQuyen();
  const chiXem = ngoaiCa || !co('CAMERA_MANAGE');
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | 'view' | null>(null);
  const [selected, setSelected] = useState<Camera | null>(null);
  const toast = useToast();
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setCameras(await camerasApi.list()); }
    catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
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
    toast.success(modal === 'edit' ? 'Đã cập nhật camera.' : 'Đã thêm camera mới.');
  };

  const handleDelete = () => {
    setCameras(prev => prev.filter(x => x.id !== selected?.id));
    setSelected(null);
    toast.success('Đã xóa camera.');
  };

  const onlineCount = cameras.filter(c => c.status === 'ONLINE').length;
  const offlineCount = cameras.filter(c => c.status === 'OFFLINE').length;
  const maintenanceCount = cameras.filter(c => c.status === 'MAINTENANCE').length;

  return (
    <div className="fade-in stack-lg">
      {modal === 'create' && <CameraFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <CameraFormModal cam={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'delete' && selected && <DeleteModal cam={selected} onClose={() => setModal(null)} onConfirm={handleDelete} />}
      {modal === 'view' && selected && <XemCameraModal cam={selected} onClose={() => setModal(null)} />}

      <PageHeader
        icon={<Cctv className="w-5 h-5" />}
        title="Hệ thống Camera An Ninh"
        subtitle="Xem trực tiếp và theo dõi trạng thái camera an ninh trong khu vực"
        actions={<>
          <button className="btn btn-secondary" onClick={handleRefresh}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới danh sách
          </button>
          <button className="btn btn-primary" disabled={chiXem} onClick={() => setModal('create')}>
            <Plus className="w-4 h-4" /> Thêm Camera
          </button>
        </>}
      />

      {ngoaiCa && <NgoaiCaBanner />}

      {error && <Alert tone="danger" title="Không tải được danh sách camera" action={<button className="btn btn-secondary btn-sm" onClick={handleRefresh}>Thử lại</button>}>{error}</Alert>}

      {/* Metrics */}
      <div className="sec-stat-grid">
        <StatCard icon={<Video className="w-5 h-5" />} label="Tổng số Camera" value={loading ? '—' : cameras.length} />
        <StatCard icon={<Activity className="w-5 h-5" />} tone="success" label="Đang hoạt động" value={loading ? '—' : onlineCount} />
        <StatCard icon={<WifiOff className="w-5 h-5" />} tone={offlineCount > 0 ? 'danger' : 'success'} label="Mất tín hiệu" value={loading ? '—' : offlineCount} />
        <StatCard icon={<Settings2 className="w-5 h-5" />} tone="warning" label="Đang bảo trì" value={loading ? '—' : maintenanceCount} />
      </div>

      {/* Filters */}
      <div className="toolbar m-0">
        <SearchBox value={search} onChange={setSearch} placeholder="Tìm tên cam, vị trí, IP..." />
        <select aria-label="Lọc trạng thái" className="form-input compact" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          <option value="ONLINE">Đang hoạt động</option>
          <option value="OFFLINE">Mất kết nối</option>
          <option value="MAINTENANCE">Bảo trì</option>
        </select>
        <span className="ml-auto text-xs text-muted font-medium">Đang xem: {filtered.length} luồng</span>
      </div>

      {/* Grid: trạng thái và cấu hình camera */}
      {loading ? (
        <div className="sec-grid">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} height={240} />)}
        </div>
      ) : filtered.length === 0 ? (
        !error && <div className="panel">
          <EmptyState icon={<VideoOff className="w-5 h-5" />}
            title={cameras.length ? 'Không tìm thấy camera nào phù hợp' : 'Chưa có camera nào'}
            description={cameras.length ? 'Thử đổi từ khóa hoặc bộ lọc trạng thái.' : 'Thêm camera để theo dõi trạng thái kết nối.'}
            action={!cameras.length && <button className="btn btn-primary" disabled={chiXem} onClick={() => setModal('create')}><Plus className="w-4 h-4" /> Thêm Camera</button>} />
        </div>
      ) : (
        <div className="sec-grid">
          {filtered.map(cam => {
            const isOnline = cam.status === 'ONLINE';
            const st = STATUS_CFG[cam.status];
            const Icon = st.icon;
            return (
              <div key={cam.id} className="cctv-card fade-in">
                {/* The "Video Feed" area */}
                <div className={`cctv-feed ${isOnline ? 'online' : ''}`}>
                  {cam.rtspUrl ? (
                    <button type="button" className="cctv-play" aria-label={`Phóng to camera ${cam.name}`} onClick={() => { setSelected(cam); setModal('view'); }}>
                      <AnhTrucTiep cameraId={cam.id} height={null} />
                      <span className="cctv-zoom"><Maximize2 className="w-4 h-4" /></span>
                    </button>
                  ) : isOnline ? (
                    <div>
                      <Video className="w-16 h-16" />
                      <div className="text-xs mt-2">Chưa có URL RTSP · Vào cài đặt để xem trực tiếp</div>
                    </div>
                  ) : (
                    <div className="cctv-nosignal">
                      <VideoOff className="w-12 h-12" />
                      <div>NO SIGNAL</div>
                    </div>
                  )}

                  {/* Tên + vị trí, nút cài đặt / gỡ */}
                  <div className="cctv-top">
                    <div className="flex-1">
                      <div className="cctv-name">{cam.name}</div>
                      <div className="cctv-loc"><MapPin className="w-3 h-3" /> {cam.location}</div>
                    </div>
                    <div className="cctv-actions">
                      <button className="btn-icon" aria-label={`Cài đặt camera ${cam.name}`} disabled={chiXem} onClick={() => { setSelected(cam); setModal('edit'); }}>
                        <Settings className="w-4 h-4" />
                      </button>
                      <button className="btn-icon danger" aria-label={`Gỡ camera ${cam.name}`} disabled={chiXem} onClick={() => { setSelected(cam); setModal('delete'); }}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bottom info bar */}
                <div className="cctv-bar">
                  <div className="row">
                    <span className="row sec-tight nowrap"><Server className="w-3.5 h-3.5" /><span className="mono">{cam.ipAddress}</span></span>
                    <span className="font-bold">{cam.resolution}</span>
                  </div>
                  <span className={`row sec-tight nowrap font-semibold ${st.cls}`}><Icon className="w-3.5 h-3.5" />{st.label}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
