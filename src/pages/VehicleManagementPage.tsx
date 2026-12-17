import { useState, useEffect, useCallback } from 'react';
import { vehiclesApi, type LicensePlateColor, type Vehicle, type VehicleInput } from '../api/vehicles';
import { residentsApi, type Resident } from '../api/residents';
import { ApiError } from '../api/client';
import {
  Car, Bike, Plus, Edit, Trash2, Save, RefreshCw, CheckCircle2, ShieldCheck, Clock, ShieldAlert, XCircle,
} from 'lucide-react';
import { Alert, Badge, EmptyState, Field, Modal, PageHeader, SearchBox, Skeleton, StatCard, useConfirm, useToast, type Tone } from '../components/ui';
import { RejectReasonModal } from './RejectReasonModal';
import '../styles/van-hanh.css';

/* ─── Config ─── */
const TYPE_CFG = {
  CAR: { icon: Car, label: 'Ô tô' },
  MOTORBIKE: { icon: Bike, label: 'Xe máy' },
  BICYCLE: { icon: Bike, label: 'Xe đạp' }, // Using Bike for bicycle as fallback
} as const;

const STATUS_CFG: Record<Vehicle['status'], { icon: typeof Clock; label: string; tone: Tone }> = {
  APPROVED: { icon: ShieldCheck, label: 'Đã duyệt', tone: 'success' },
  REJECTED: { icon: ShieldAlert, label: 'Từ chối', tone: 'danger' },
  PENDING: { icon: Clock, label: 'Chờ duyệt', tone: 'warning' },
};

/** Màu biển số là màu dữ liệu (biển trắng/vàng/xanh/đỏ theo quy định) nên giữ mã màu cứng. */
const PLATE_COLOR_CFG: Record<LicensePlateColor, { background: string; color: string }> = {
  WHITE: { background: '#ffffff', color: '#111827' },
  YELLOW: { background: '#fde047', color: '#111827' },
  BLUE: { background: '#2563eb', color: '#ffffff' },
  RED: { background: '#ef4444', color: '#ffffff' },
};

function errorText(error: unknown) {
  return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.';
}

function Plate({ veh }: { veh: Vehicle }) {
  if (!veh.licensePlate) return <span className="plate none">Không có biển số</span>;
  return <span className="plate" style={PLATE_COLOR_CFG[veh.licensePlateColor ?? 'WHITE']}>{veh.licensePlate}</span>;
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
  // So sánh thông tin để xét duyệt lại. Khi so biển số, bỏ khoảng trắng ở hai đầu và quy về chữ hoa.
  const vehicleInfoChanged = isEdit && (form.userId !== veh!.userId
    || form.vehicleType !== veh!.type
    || form.brand.trim() !== veh!.brand.trim()
    || form.color.trim() !== veh!.color.trim()
    || (form.licensePlate ?? '').trim().toUpperCase() !== (veh!.licensePlate ?? '').trim().toUpperCase()
    || form.licensePlateColor !== veh!.licensePlateColor);
  const set = <K extends keyof VehicleInput,>(key: K, value: VehicleInput[K]) => setForm(current => ({ ...current, [key]: value }));

  // [PL2 T04 - Trần Đoàn Khỏe] Kiểm tra chủ xe, biển số và trạng thái duyệt.
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.userId) { setError('Vui lòng chọn cư dân sở hữu phương tiện.'); return; }
    // Xe đạp được bỏ trống biển số. Với các loại xe còn lại, chuỗi toàn khoảng trắng cũng bị từ chối.
    if (plateRequired && !(form.licensePlate ?? '').trim()) { setError('Ô tô và xe máy phải có biển số xe.'); return; }
    setSaving(true);
    setError('');
    try {
      // Giữ trạng thái cũ nếu sửa mà thông tin xe không đổi. Xe mới hoặc có thay đổi phải chờ duyệt.
      const payload = { ...form, status: isEdit ? (vehicleInfoChanged ? 'PENDING' : veh!.status) : 'PENDING' } satisfies VehicleInput;
      const result = isEdit ? await vehiclesApi.update(veh!.id, payload) : await vehiclesApi.create(payload);
      onSave(result);
      onClose();
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  };

  const footer = <>
    <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
    <button type="submit" form="vehicle-form" className="btn btn-primary" disabled={saving || !eligibleResidents.length}>
      {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? (vehicleInfoChanged ? 'Lưu và chờ duyệt lại' : 'Lưu thay đổi') : 'Thêm vào danh sách chờ duyệt'}</>}
    </button>
  </>;

  return (
    <Modal title={isEdit ? 'Chỉnh sửa phương tiện' : 'Thêm phương tiện cho cư dân'} onClose={onClose} width={560} footer={footer}>
      <form id="vehicle-form" onSubmit={handleSubmit} className="stack">
        <Alert tone="info">
          {isEdit && vehicleInfoChanged ? 'Thông tin thay đổi sẽ quay về trạng thái Chờ duyệt để ban quản lý kiểm tra lại.' : 'Phương tiện mới luôn được lưu ở trạng thái Chờ duyệt. Ban quản lý sẽ là người quyết định duyệt hoặc từ chối.'}
        </Alert>
        <div className="form-grid">
          {plateRequired ? <>
            <Field label="Biển số xe" htmlFor="veh-plate" required>
              <input id="veh-plate" className="form-input" placeholder={form.vehicleType === 'MOTORBIKE' ? '59A1-123.45' : '30A-123.45'} value={form.licensePlate ?? ''} onChange={e => set('licensePlate', e.target.value)} required />
            </Field>
            <Field label="Màu biển số" htmlFor="veh-plate-color" required>
              <select id="veh-plate-color" className="form-input" value={form.licensePlateColor ?? 'WHITE'} onChange={e => set('licensePlateColor', e.target.value as LicensePlateColor)} required>
                <option value="WHITE">Trắng · cá nhân</option><option value="YELLOW">Vàng · kinh doanh</option><option value="BLUE">Xanh · cơ quan</option><option value="RED">Đỏ · đặc thù</option>
              </select>
            </Field>
          </> : <p className="span-2 form-hint mb-4">Xe đạp không cần biển số hoặc màu biển số.</p>}
          <Field label="Loại xe" htmlFor="veh-type" required>
            <select id="veh-type" className="form-input" value={form.vehicleType} onChange={e => { const vehicleType = e.target.value as VehicleInput['vehicleType']; setForm(current => ({ ...current, vehicleType, licensePlate: vehicleType === 'BICYCLE' ? null : current.licensePlate, licensePlateColor: vehicleType === 'BICYCLE' ? null : current.licensePlateColor ?? 'WHITE' })); }} required>
              <option value="CAR">Ô tô</option><option value="MOTORBIKE">Xe máy</option><option value="BICYCLE">Xe đạp</option>
            </select>
          </Field>
          <Field label="Hãng xe" htmlFor="veh-brand">
            <input id="veh-brand" className="form-input" placeholder="Honda, Toyota…" value={form.brand} onChange={e => set('brand', e.target.value)} />
          </Field>
          <Field label="Màu sắc" htmlFor="veh-color">
            <input id="veh-color" className="form-input" placeholder="Đen, Trắng…" value={form.color} onChange={e => set('color', e.target.value)} />
          </Field>
          <Field label="Cư dân sở hữu" htmlFor="veh-owner" required className="span-2">
            <select id="veh-owner" className="form-input" value={form.userId} onChange={e => set('userId', e.target.value)} required>
              <option value="">Chọn cư dân…</option>
              {eligibleResidents.map(resident => <option key={resident.userId} value={resident.userId!}>{resident.name} · Căn hộ {resident.apartment}</option>)}
            </select>
          </Field>
          <Field label="Căn hộ" htmlFor="veh-apartment">
            <input id="veh-apartment" className="form-input" value={owner?.apartment ?? veh?.apartment ?? '—'} readOnly disabled />
          </Field>
          <Field label="Ngày đăng ký" htmlFor="veh-date">
            <input id="veh-date" className="form-input" value={veh?.registerDate ?? 'Tự động khi lưu'} readOnly disabled />
          </Field>
          <div className="form-group span-2">
            <span className="form-label">Trạng thái</span>
            <Badge tone={STATUS_CFG[form.status].tone}>{STATUS_CFG[form.status].label}</Badge>
          </div>
        </div>
        {!eligibleResidents.length && <Alert tone="warning">Chưa có cư dân đang ở được liên kết tài khoản để gán phương tiện.</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
      </form>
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
  const [modal, setModal] = useState<'create' | 'edit' | 'reject' | null>(null);
  const [selected, setSelected] = useState<Vehicle | null>(null);
  const toast = useToast();
  const confirm = useConfirm();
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
    toast.success(modal === 'edit'
      ? (returnedToPending ? 'Đã cập nhật. Phương tiện đang chờ ban quản lý duyệt lại.' : 'Đã cập nhật phương tiện thành công.')
      : 'Đã thêm phương tiện vào danh sách chờ duyệt.');
  };

  /** Từ chối bắt buộc có lý do để cư dân biết cách bổ sung/sửa lại hồ sơ (nhập ở RejectReasonModal). */
  const updateVehicleStatus = async (veh: Vehicle, status: 'APPROVED' | 'REJECTED', reason?: string) => {
    if (status === 'REJECTED' && !reason) return;
    setSavingId(veh.id);
    try {
      const updated = await vehiclesApi.updateStatus(veh.id, status, reason);
      setVehicles(current => current.map(item => item.id === updated.id ? updated : item));
      toast.success(status === 'APPROVED' ? 'Đã duyệt phương tiện.' : 'Đã từ chối đăng ký phương tiện.');
    } catch (err) { toast.error(errorText(err)); }
    finally { setSavingId(''); }
  };

  const handleDelete = async (veh: Vehicle) => {
    const ok = await confirm({
      title: `Xóa phương tiện "${veh.licensePlate ?? 'xe đạp không có biển số'}"?`,
      message: 'Hành động này không thể hoàn tác.',
      confirmText: 'Xác nhận xóa', cancelText: 'Hủy bỏ', tone: 'danger',
    });
    if (!ok) return;
    setSavingId(veh.id);
    try {
      await vehiclesApi.remove(veh.id);
      setVehicles(prev => prev.filter(v => v.id !== veh.id));
      if (selected?.id === veh.id) setSelected(null);
      toast.success('Đã xóa phương tiện thành công.');
    } catch (err) { toast.error(errorText(err)); }
    finally { setSavingId(''); }
  };

  const carsCount = vehicles.filter(v => v.type === 'CAR').length;
  const motoCount = vehicles.filter(v => v.type === 'MOTORBIKE').length;

  const danhSach = () => {
    if (loading && !vehicles.length) return <div className="panel panel-body"><Skeleton lines={6} /></div>;
    if (error && !vehicles.length) return null;
    if (!filtered.length) {
      return (
        <div className="panel">
          {vehicles.length
            ? <EmptyState icon={<Car className="w-6 h-6" />} title="Không tìm thấy phương tiện nào phù hợp"
                description={statusFilter === 'PENDING' ? 'Không còn đăng ký nào chờ duyệt. Chọn "Tất cả trạng thái" để xem toàn bộ.' : 'Thử đổi từ khóa hoặc bộ lọc.'} />
            : <EmptyState icon={<Car className="w-6 h-6" />} title="Chưa có phương tiện nào"
                description="Cư dân đăng ký tại Cổng cư dân, hoặc ban quản lý thêm hộ."
                action={<button className="btn btn-primary" onClick={() => setModal('create')}><Plus className="w-4 h-4" /> Thêm phương tiện</button>} />}
        </div>
      );
    }
    return (
      <div className="table-container panel ops-table">
        <table>
          <thead>
            <tr><th>Biển số</th><th>Phương tiện</th><th>Chủ xe</th><th>Đăng ký</th><th>Trạng thái</th><th className="actions">Thao tác</th></tr>
          </thead>
          <tbody>
            {filtered.map(veh => {
              const typeCfg = TYPE_CFG[veh.type];
              const st = STATUS_CFG[veh.status];
              const ten = veh.licensePlate ?? 'xe đạp';
              const saving = savingId === veh.id;
              return (
                <tr key={veh.id}>
                  <td><Plate veh={veh} /></td>
                  <td>
                    <span className="row gap-1 font-semibold"><typeCfg.icon className="w-4 h-4 text-muted" /> {veh.brand || typeCfg.label}</span>
                    <span className="cell-sub">{typeCfg.label} · Màu {veh.color || '—'}</span>
                  </td>
                  <td><span className="font-medium">{veh.ownerName}</span><span className="cell-sub">Căn hộ {veh.apartment}</span></td>
                  <td className="tabular">{veh.registerDate}</td>
                  <td><Badge tone={st.tone}>{st.label}</Badge></td>
                  <td className="actions">
                    <span className="row-actions">
                      {veh.status === 'PENDING' && <>
                        <button className="btn btn-success btn-sm" disabled={saving} onClick={() => void updateVehicleStatus(veh, 'APPROVED')}><CheckCircle2 className="w-4 h-4" /> Duyệt</button>
                        <button className="btn btn-outline-danger btn-sm" disabled={saving} onClick={() => { setSelected(veh); setModal('reject'); }}><XCircle className="w-4 h-4" /> Từ chối</button>
                      </>}
                      <button className="btn-icon" aria-label={`Chỉnh sửa phương tiện ${ten}`} title="Chỉnh sửa" disabled={saving} onClick={() => { setSelected(veh); setModal('edit'); }}><Edit className="w-4 h-4" /></button>
                      <button className="btn-icon danger" aria-label={`Xóa phương tiện ${ten}`} title="Xóa" disabled={saving} onClick={() => void handleDelete(veh)}><Trash2 className="w-4 h-4" /></button>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="fade-in ops-page">
      {modal === 'create' && <VehicleFormModal residents={residents} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <VehicleFormModal veh={selected} residents={residents} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'reject' && selected && (
        <RejectReasonModal
          title="Từ chối đăng ký phương tiện?"
          message={<>Phương tiện <b>{selected.licensePlate ?? 'xe đạp không có biển số'}</b> của <b>{selected.ownerName}</b>.</>}
          hint="Cư dân sẽ thấy lý do này để bổ sung/sửa lại hồ sơ."
          onClose={() => setModal(null)}
          onConfirm={reason => void updateVehicleStatus(selected, 'REJECTED', reason)}
        />
      )}

      <PageHeader
        title="Duyệt & quản lý phương tiện"
        subtitle="Ban quản lý duyệt đăng ký của cư dân trước khi bảo vệ cho phép phương tiện ra vào."
        actions={<>
          <button className="btn btn-secondary" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới
          </button>
          <button className="btn btn-primary" onClick={() => setModal('create')}><Plus className="w-4 h-4" /> Thêm phương tiện</button>
        </>}
      />

      <div className="stack">
        <Alert tone="info" title="Quy trình duyệt">
          Cư dân đăng ký tại Cổng cư dân → phương tiện ở trạng thái <b>Chờ duyệt</b> → ban quản lý chọn <b>Duyệt</b> hoặc <b>Từ chối</b> → bảo vệ chỉ tra cứu được phương tiện đã duyệt.
        </Alert>

        {error && (
          <Alert tone="danger" title="Không tải được danh sách phương tiện" onClose={() => setError('')}
            action={<button className="btn btn-secondary btn-sm" onClick={handleRefresh}>Thử lại</button>}>
            {error}
          </Alert>
        )}

        <div className="ops-stats">
          <StatCard icon={<Car className="w-5 h-5" />} label="Tổng xe đăng ký" value={vehicles.length} />
          <StatCard icon={<Car className="w-5 h-5" />} label="Ô tô" value={carsCount} />
          <StatCard icon={<Bike className="w-5 h-5" />} label="Xe máy" value={motoCount} />
          <StatCard tone="warning" icon={<Clock className="w-5 h-5" />} label="Chờ ban quản lý duyệt" value={vehicles.filter(v => v.status === 'PENDING').length} />
          <StatCard tone="success" icon={<ShieldCheck className="w-5 h-5" />} label="Đã duyệt" value={vehicles.filter(v => v.status === 'APPROVED').length} />
          <StatCard tone="danger" icon={<ShieldAlert className="w-5 h-5" />} label="Từ chối" value={vehicles.filter(v => v.status === 'REJECTED').length} />
        </div>

        <div>
          <div className="toolbar">
            <SearchBox value={search} onChange={setSearch} placeholder="Tìm biển số, chủ xe, căn hộ…" />
            <select className="form-input compact" value={typeFilter} onChange={e => setTypeFilter(e.target.value)} aria-label="Lọc theo loại xe">
              <option value="">Tất cả loại xe</option>
              <option value="CAR">Ô tô</option>
              <option value="MOTORBIKE">Xe máy</option>
              <option value="BICYCLE">Xe đạp</option>
            </select>
            <select className="form-input compact" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Lọc theo trạng thái">
              <option value="">Tất cả trạng thái</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="PENDING">Chờ ban quản lý duyệt</option>
              <option value="REJECTED">Từ chối</option>
            </select>
            <span className="ml-auto text-xs text-muted">Hiển thị {filtered.length} kết quả</span>
          </div>
          {danhSach()}
        </div>
      </div>
    </div>
  );
}
