import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Car, Plus, RefreshCw } from 'lucide-react';
import { residentPortalApi, type LicensePlateColor, type ResidentVehicle } from '../../api/residentPortal';
import { Alert, Field, LoadingState, useConfirm, useToast } from '../../components/ui';
import { Panel, Status, Empty, PageHeader } from './ui';
import '../../styles/cu-dan.css';
import { statusLabel } from './dinhDang';

const VEHICLE_COLORS = ['Đen', 'Trắng', 'Đỏ', 'Xanh', 'Xám', 'Bạc', 'Vàng', 'Nâu'];
const PLATE_COLORS: { value: LicensePlateColor; label: string }[] = [
  { value: 'WHITE', label: 'Trắng · cá nhân' },
  { value: 'YELLOW', label: 'Vàng · kinh doanh' },
  { value: 'BLUE', label: 'Xanh · cơ quan' },
  { value: 'RED', label: 'Đỏ · đặc thù' },
];

/** Phương tiện của căn hộ: đăng ký mới, hủy khi còn chờ, gửi duyệt lại khi bị từ chối. */
export function ResidentVehiclePage() {
  const [vehicles, setVehicles] = useState<ResidentVehicle[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [vehicleForm, setVehicleForm] = useState<{ vehicleType: string; brand: string; color: string; licensePlate: string; licensePlateColor: LicensePlateColor | null }>({ vehicleType: 'MOTORBIKE', brand: '', color: '', licensePlate: '', licensePlateColor: 'WHITE' });
  const [resubmittingId, setResubmittingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const toast = useToast();
  const confirm = useConfirm();

  const tai = () => {
    setLoadError('');
    residentPortalApi.apartment().then(v => setVehicles(v.vehicles)).catch(err => setLoadError(err instanceof Error ? err.message : 'Không tải được phương tiện.'));
  };
  useEffect(tai, []);

  async function addVehicle(e: FormEvent) {
    e.preventDefault();
    if (!vehicleForm.color) { setMessage('Vui lòng chọn màu xe.'); return; }
    setSaving(true); setMessage('');
    const bicycle = vehicleForm.vehicleType === 'BICYCLE';
    try {
      const input = { ...vehicleForm, licensePlate: bicycle ? null : vehicleForm.licensePlate, licensePlateColor: bicycle ? null : vehicleForm.licensePlateColor };
      const saved = resubmittingId ? await residentPortalApi.updateVehicle(resubmittingId, input) : await residentPortalApi.createVehicle(input);
      setVehicles(current => current && (resubmittingId ? current.map(v => v.id === saved.id ? saved : v) : [saved, ...current]));
      toast.success(resubmittingId ? 'Đã gửi duyệt lại phương tiện.' : 'Đã đăng ký phương tiện, chờ ban quản lý duyệt.');
      setResubmittingId(null);
      setVehicleForm({ vehicleType: 'MOTORBIKE', brand: '', color: '', licensePlate: '', licensePlateColor: 'WHITE' });
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể đăng ký phương tiện.'); }
    finally { setSaving(false); }
  }

  async function removeVehicle(vehicle: ResidentVehicle) {
    if (!(await confirm({ title: 'Hủy đăng ký phương tiện?', message: `${vehicle.brand || statusLabel(vehicle.vehicleType)} · ${vehicle.licensePlate ?? 'không biển số'}`, confirmText: 'Hủy đăng ký', tone: 'danger' }))) return;
    const id = vehicle.id;
    try { await residentPortalApi.deleteVehicle(id); setVehicles(current => current && current.filter(v => v.id !== id)); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Không thể xóa phương tiện.'); }
  }

  function startResubmit(vehicle: ResidentVehicle) {
    setResubmittingId(vehicle.id);
    setVehicleForm({ vehicleType: vehicle.vehicleType, brand: vehicle.brand ?? '', color: vehicle.color ?? '', licensePlate: vehicle.licensePlate ?? '', licensePlateColor: vehicle.licensePlateColor ?? 'WHITE' });
    setMessage('Bạn có thể chỉnh lại thông tin rồi gửi duyệt lại.');
  }

  function cancelResubmit() {
    setResubmittingId(null);
    setVehicleForm({ vehicleType: 'MOTORBIKE', brand: '', color: '', licensePlate: '', licensePlateColor: 'WHITE' });
    setMessage('');
  }

  return <div className="fade-in stack-lg">
    <PageHeader title="Phương tiện" icon={<Car className="w-5 h-5" />} sub="Xe của căn hộ đăng ký với ban quản lý để ra vào bãi." />
    {message && <Alert tone={message.startsWith('Bạn có thể') ? 'info' : 'danger'} onClose={() => setMessage('')}>{message}</Alert>}
    <Panel title={resubmittingId ? 'Gửi duyệt lại phương tiện' : 'Đăng ký phương tiện'} icon={<Plus className="w-4 h-4 text-accent" />}>
      <p className="form-hint mb-4">{resubmittingId ? 'Cập nhật thông tin bị từ chối rồi gửi lại cho ban quản lý duyệt.' : 'Chọn đúng màu xe và màu biển số để bảo vệ đối chiếu khi phương tiện ra vào. Đăng ký mới sẽ chờ ban quản lý duyệt.'}</p>
      <form onSubmit={addVehicle} className="form-grid">
        <Field label="Loại xe" htmlFor="cd-vtype"><select id="cd-vtype" className="form-input" value={vehicleForm.vehicleType} onChange={e => { const vehicleType = e.target.value; setVehicleForm(current => ({ ...current, vehicleType, licensePlate: vehicleType === 'BICYCLE' ? '' : current.licensePlate, licensePlateColor: vehicleType === 'BICYCLE' ? null : current.licensePlateColor ?? 'WHITE' })); }}><option value="MOTORBIKE">Xe máy</option><option value="CAR">Ô tô</option><option value="BICYCLE">Xe đạp</option></select></Field>
        <Field label="Nhãn hiệu" htmlFor="cd-brand"><input id="cd-brand" className="form-input" value={vehicleForm.brand} onChange={e => setVehicleForm({ ...vehicleForm, brand: e.target.value })} placeholder="Honda, Toyota…" /></Field>
        <Field label="Màu xe" htmlFor="cd-vcolor" required><select id="cd-vcolor" className="form-input" required value={vehicleForm.color} onChange={e => setVehicleForm({ ...vehicleForm, color: e.target.value })}><option value="">Chọn màu xe…</option>{VEHICLE_COLORS.map(color => <option key={color} value={color}>{color}</option>)}</select></Field>
        {vehicleForm.vehicleType === 'BICYCLE' ? <p className="form-hint">Xe đạp không cần biển số hoặc màu biển số.</p> : <>
          <Field label="Biển số xe" htmlFor="cd-plate" required><input id="cd-plate" className="form-input" required value={vehicleForm.licensePlate} onChange={e => setVehicleForm({ ...vehicleForm, licensePlate: e.target.value })} placeholder={vehicleForm.vehicleType === 'MOTORBIKE' ? '59A1-123.45' : '30A-123.45'} /></Field>
          <Field label="Màu biển số" htmlFor="cd-pcolor" required><select id="cd-pcolor" className="form-input" required value={vehicleForm.licensePlateColor ?? 'WHITE'} onChange={e => setVehicleForm({ ...vehicleForm, licensePlateColor: e.target.value as LicensePlateColor })}>{PLATE_COLORS.map(color => <option key={color.value} value={color.value}>{color.label}</option>)}</select></Field>
        </>}
        <div className="row span-2 cd-actions-stack"><button className="btn btn-primary" disabled={saving} type="submit"><Plus className="w-4 h-4" /> {resubmittingId ? 'Gửi duyệt lại' : 'Đăng ký'}</button>{resubmittingId && <button className="btn btn-secondary" disabled={saving} type="button" onClick={cancelResubmit}>Hủy sửa</button>}</div>
      </form>
    </Panel>
    <Panel title="Phương tiện đã đăng ký" icon={<Car className="w-4 h-4 text-accent" />}>
      {loadError ? <Alert tone="danger" action={<button type="button" className="btn btn-secondary btn-sm" onClick={tai}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>{loadError}</Alert>
        : vehicles === null ? <LoadingState label="Đang tải phương tiện…" />
        : vehicles.length ? vehicles.map(v => <div key={v.id} className="list-row flex-wrap">
          <div className="flex-1"><div className="font-semibold">{v.brand || statusLabel(v.vehicleType)}</div><div className="text-xs text-muted">{v.licensePlate ?? 'Xe đạp không có biển số'} · Màu xe: {v.color || 'Chưa cập nhật'}{v.licensePlate ? ` · Biển ${PLATE_COLORS.find(color => color.value === v.licensePlateColor)?.label.split(' · ')[0] ?? 'Trắng'}` : ''}</div></div>
          <div className="row gap-1"><Status tone={v.status === 'APPROVED' ? 'success' : v.status === 'REJECTED' ? 'danger' : 'warning'}>{statusLabel(v.status)}</Status>{v.status === 'PENDING' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void removeVehicle(v)}>Hủy</button>}{v.status === 'REJECTED' && <button type="button" className="btn btn-secondary btn-sm" onClick={() => startResubmit(v)}>Đăng ký lại</button>}</div>
        </div>)
        : <Empty icon={<Car className="w-5 h-5" />}>Chưa có phương tiện đăng ký.</Empty>}
    </Panel>
  </div>;
}
