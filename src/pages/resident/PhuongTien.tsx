import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Car, Plus } from 'lucide-react';
import { residentPortalApi, type LicensePlateColor, type ResidentVehicle } from '../../api/residentPortal';
import { Panel, Status, Empty, PageHeader } from './ui';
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

  useEffect(() => {
    residentPortalApi.apartment().then(v => setVehicles(v.vehicles)).catch(err => setLoadError(err instanceof Error ? err.message : 'Không tải được phương tiện.'));
  }, []);

  async function addVehicle(e: FormEvent) {
    e.preventDefault();
    if (!vehicleForm.color) { setMessage('Vui lòng chọn màu xe.'); return; }
    setSaving(true); setMessage('');
    const bicycle = vehicleForm.vehicleType === 'BICYCLE';
    try {
      const input = { ...vehicleForm, licensePlate: bicycle ? null : vehicleForm.licensePlate, licensePlateColor: bicycle ? null : vehicleForm.licensePlateColor };
      const saved = resubmittingId ? await residentPortalApi.updateVehicle(resubmittingId, input) : await residentPortalApi.createVehicle(input);
      setVehicles(current => current && (resubmittingId ? current.map(v => v.id === saved.id ? saved : v) : [saved, ...current]));
      setResubmittingId(null);
      setVehicleForm({ vehicleType: 'MOTORBIKE', brand: '', color: '', licensePlate: '', licensePlateColor: 'WHITE' });
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể đăng ký phương tiện.'); }
    finally { setSaving(false); }
  }

  async function removeVehicle(id: string) {
    try { await residentPortalApi.deleteVehicle(id); setVehicles(current => current && current.filter(v => v.id !== id)); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể xóa phương tiện.'); }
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

  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
    <PageHeader title="Phương tiện" sub="Xe của căn hộ đăng ký với ban quản lý để ra vào bãi." />
    {message && <p style={{ color: 'var(--danger-color)', margin: 0 }}>{message}</p>}
    <Panel title={resubmittingId ? 'Gửi duyệt lại phương tiện' : 'Đăng ký phương tiện'} icon={<Car className="w-4 h-4" />}>
      <p style={{ color: 'var(--text-muted)', fontSize: '.82rem', marginBottom: '.9rem' }}>{resubmittingId ? 'Cập nhật thông tin bị từ chối rồi gửi lại cho ban quản lý duyệt.' : 'Chọn đúng màu xe và màu biển số để bảo vệ đối chiếu khi phương tiện ra vào. Đăng ký mới sẽ chờ ban quản lý duyệt.'}</p>
      <form onSubmit={addVehicle} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '.75rem', alignItems: 'end' }}>
        <label className="form-group">Loại xe<select className="form-input" value={vehicleForm.vehicleType} onChange={e => { const vehicleType = e.target.value; setVehicleForm(current => ({ ...current, vehicleType, licensePlate: vehicleType === 'BICYCLE' ? '' : current.licensePlate, licensePlateColor: vehicleType === 'BICYCLE' ? null : current.licensePlateColor ?? 'WHITE' })); }}><option value="MOTORBIKE">Xe máy</option><option value="CAR">Ô tô</option><option value="BICYCLE">Xe đạp</option></select></label>
        <label className="form-group">Nhãn hiệu<input className="form-input" value={vehicleForm.brand} onChange={e => setVehicleForm({ ...vehicleForm, brand: e.target.value })} placeholder="Honda, Toyota…" /></label>
        <label className="form-group">Màu xe <span style={{ color: 'var(--danger-color)' }}>*</span><select className="form-input" required value={vehicleForm.color} onChange={e => setVehicleForm({ ...vehicleForm, color: e.target.value })}><option value="">Chọn màu xe…</option>{VEHICLE_COLORS.map(color => <option key={color} value={color}>{color}</option>)}</select></label>
        {vehicleForm.vehicleType === 'BICYCLE' ? <div style={{ padding: '.75rem 0', color: 'var(--text-muted)', fontSize: '.78rem' }}>Xe đạp không cần biển số hoặc màu biển số.</div> : <><label className="form-group">Biển số xe <span style={{ color: 'var(--danger-color)' }}>*</span><input className="form-input" required value={vehicleForm.licensePlate} onChange={e => setVehicleForm({ ...vehicleForm, licensePlate: e.target.value })} placeholder={vehicleForm.vehicleType === 'MOTORBIKE' ? '59A1-123.45' : '30A-123.45'} /></label><label className="form-group">Màu biển số <span style={{ color: 'var(--danger-color)' }}>*</span><select className="form-input" required value={vehicleForm.licensePlateColor ?? 'WHITE'} onChange={e => setVehicleForm({ ...vehicleForm, licensePlateColor: e.target.value as LicensePlateColor })}>{PLATE_COLORS.map(color => <option key={color.value} value={color.value}>{color.label}</option>)}</select></label></>}
        <span style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}><button className="btn btn-primary" disabled={saving} type="submit"><Plus className="w-4 h-4" /> {resubmittingId ? 'Gửi duyệt lại' : 'Đăng ký'}</button>{resubmittingId && <button className="btn btn-secondary" disabled={saving} type="button" onClick={cancelResubmit}>Hủy sửa</button>}</span>
      </form>
    </Panel>
    <Panel title="Phương tiện đã đăng ký" icon={<Car className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>
      {loadError ? <p style={{ color: 'var(--danger-color)' }}>{loadError}</p> : vehicles === null ? <Empty>Đang tải…</Empty> : vehicles.length ? vehicles.map(v => <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.75rem', padding: '.65rem 0', borderBottom: '1px solid var(--surface-border)', flexWrap: 'wrap' }}><span><b>{v.brand || statusLabel(v.vehicleType)}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{v.licensePlate ?? 'Xe đạp không có biển số'} · Màu xe: {v.color || 'Chưa cập nhật'}{v.licensePlate ? ` · Biển ${PLATE_COLORS.find(color => color.value === v.licensePlateColor)?.label.split(' · ')[0] ?? 'Trắng'}` : ''}</small></span><span style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}><Status tone={v.status === 'APPROVED' ? 'success' : v.status === 'REJECTED' ? 'danger' : 'warning'}>{statusLabel(v.status)}</Status>{v.status === 'PENDING' && <button className="btn btn-secondary" onClick={() => removeVehicle(v.id)}>Hủy</button>}{v.status === 'REJECTED' && <button className="btn btn-secondary" onClick={() => startResubmit(v)}>Đăng ký lại</button>}</span></div>) : <Empty>Chưa có phương tiện đăng ký.</Empty>}
    </Panel>
  </div>;
}
