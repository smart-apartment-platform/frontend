import { useState, type FormEvent } from 'react';
import { Car, ClipboardCheck, RefreshCw, Search, UserCheck } from 'lucide-react';
import { accessApi, type SecurityResident, type SecurityVehicle, type SecurityVisitor, type VerifyAccessInput } from '../../api/access';
import { errorText, localDateValue, useSecurityOutlet } from './shared';

const initialVerify: VerifyAccessInput = { subjectType: 'RESIDENT', subjectName: '', identifier: '', apartmentCode: '', accessMethod: 'MANUAL', direction: 'IN', decision: 'ALLOWED', note: '' };

type LookupType = 'RESIDENT' | 'VEHICLE' | 'VISITOR' | 'SHIPPER';
type LookupItem = {
  type: LookupType;
  id: string;
  name: string;
  identifier: string;
  apartmentCode: string;
  status: string;
  secondary: string;
  valid: boolean;
  validityLabel: string;
};

export function TraCuuTab() {
  const { notify } = useSecurityOutlet();
  const [verifyForm, setVerifyForm] = useState(initialVerify);
  const [saving, setSaving] = useState(false);
  const [lookupType, setLookupType] = useState<LookupType>('RESIDENT');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<LookupItem[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  async function lookup(event: FormEvent) {
    event.preventDefault();
    const query = lookupQuery.trim();
    if (query.length < 2) {
      setLookupError('Nhập ít nhất 2 ký tự để tra cứu.');
      setLookupResults([]);
      return;
    }
    setLookupLoading(true); setLookupError('');
    try {
      if (lookupType === 'RESIDENT') {
        const residents = await accessApi.residents(query);
        setLookupResults(residents.map((resident: SecurityResident) => ({
          type: 'RESIDENT', id: resident.id, name: resident.fullName, identifier: resident.idCard,
          apartmentCode: resident.apartmentCode, status: resident.status,
          secondary: `${resident.block} · CCCD ${resident.idCard}`,
          valid: resident.status === 'ACTIVE', validityLabel: resident.status === 'ACTIVE' ? 'Hợp lệ' : 'Đã chuyển đi',
        })));
      } else if (lookupType === 'VEHICLE') {
        const vehicles = await accessApi.vehicles(query);
        setLookupResults(vehicles.map((vehicle: SecurityVehicle) => ({
          type: 'VEHICLE', id: vehicle.id, name: vehicle.ownerName, identifier: vehicle.licensePlate,
          apartmentCode: vehicle.apartmentCode, status: vehicle.status,
          secondary: `${vehicle.brand || vehicle.vehicleType} · ${vehicle.color || 'Chưa có màu'} · Biển ${vehicle.licensePlateColor === 'YELLOW' ? 'vàng' : vehicle.licensePlateColor === 'BLUE' ? 'xanh' : vehicle.licensePlateColor === 'RED' ? 'đỏ' : 'trắng'}`,
          valid: vehicle.status === 'APPROVED', validityLabel: vehicle.status === 'APPROVED' ? 'Hợp lệ' : 'Chưa được duyệt',
        })));
      } else {
        const visitors = await accessApi.visitors(query, lookupType);
        setLookupResults(visitors.map((visitor: SecurityVisitor) => {
          const flexibleDelivery = lookupType === 'SHIPPER' && visitor.visitDate === null;
          const dateMatches = flexibleDelivery || visitor.visitDate === localDateValue();
          return {
          type: lookupType, id: visitor.id, name: visitor.visitorName, identifier: visitor.accessCode,
          apartmentCode: visitor.apartmentCode, status: visitor.status,
          secondary: `${visitor.purpose} · ${visitor.visitDate ? `Đến ${new Date(`${visitor.visitDate}T00:00:00`).toLocaleDateString('vi-VN')}` : 'Ngày giao linh hoạt'} · ${visitor.phone}`,
          valid: visitor.status === 'APPROVED' && dateMatches,
          validityLabel: visitor.status !== 'APPROVED' ? 'Chưa được duyệt' : flexibleDelivery ? 'Hợp lệ khi giao đến' : visitor.visitDate === localDateValue() ? 'Hợp lệ hôm nay' : 'Không đúng ngày',
        };
        }));
      }
    } catch (err) {
      setLookupResults([]);
      setLookupError(errorText(err));
    } finally { setLookupLoading(false); }
  }


  function fillFromLookup(item: LookupItem) {
    const allowed = item.valid;
    setVerifyForm(current => ({
      ...current,
      subjectType: item.type,
      subjectName: item.name,
      identifier: item.identifier,
      apartmentCode: item.apartmentCode,
      accessMethod: item.type === 'RESIDENT' ? 'ID_CARD' : item.type === 'VEHICLE' ? 'PLATE' : 'QR',
      decision: allowed ? 'ALLOWED' : 'DENIED',
      note: '',
    }));
    const subjectLabel = item.type === 'RESIDENT' ? 'cư dân' : item.type === 'VEHICLE' ? 'phương tiện' : item.type === 'SHIPPER' ? 'shipper' : 'khách thăm';
    notify(`Đã điền ${subjectLabel} vào biểu mẫu xác minh.`);
  }

  async function verify(e: FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      await accessApi.verify(verifyForm);
      setVerifyForm(initialVerify); notify('Đã ghi nhận kết quả kiểm tra ra/vào.');
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setSaving(false); }
  }

  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    <section className="glass-panel" style={{ padding: '1.25rem' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.35rem' }}><Search className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Tra cứu nhanh tại chốt</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '.82rem', marginBottom: '1rem' }}>Tìm cư dân, phương tiện, khách thăm hoặc shipper bằng dữ liệu đăng ký rồi đưa thẳng vào biểu mẫu xác minh.</p>
      <form onSubmit={lookup} style={{ display: 'grid', gridTemplateColumns: '180px minmax(0, 1fr) auto', gap: '.65rem', alignItems: 'end' }}>
        <label className="form-group" style={{ marginBottom: 0 }}>Đối tượng<select className="form-input" value={lookupType} onChange={event => { setLookupType(event.target.value as LookupType); setLookupResults([]); setLookupError(''); }}><option value="RESIDENT">Cư dân</option><option value="VEHICLE">Phương tiện</option><option value="VISITOR">Khách thăm</option><option value="SHIPPER">Shipper</option></select></label>
        <label className="form-group" style={{ marginBottom: 0 }}>Từ khóa<input className="form-input" value={lookupQuery} onChange={event => setLookupQuery(event.target.value)} placeholder={lookupType === 'RESIDENT' ? 'Họ tên, CCCD, căn hộ…' : lookupType === 'VEHICLE' ? 'Biển số, chủ xe, căn hộ…' : 'Tên, số điện thoại hoặc mã ra vào…'} /></label>
        <button className="btn btn-secondary" type="submit" disabled={lookupLoading}>{lookupLoading ? <RefreshCw className="w-4 h-4 spin" /> : <Search className="w-4 h-4" />} Tra cứu</button>
      </form>
      {lookupError && <p role="alert" style={{ color: 'var(--danger-color)', marginTop: '.8rem', fontSize: '.84rem' }}>{lookupError}</p>}
      {!lookupError && lookupQuery.trim().length >= 2 && !lookupLoading && lookupResults.length === 0 && <p style={{ color: 'var(--text-muted)', marginTop: '.8rem', fontSize: '.84rem' }}>Không tìm thấy dữ liệu phù hợp.</p>}
      {lookupResults.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '.65rem', marginTop: '1rem' }}>
        {lookupResults.map(item => <button key={`${item.type}-${item.id}`} type="button" onClick={() => fillFromLookup(item)} style={{ display: 'flex', alignItems: 'center', gap: '.75rem', textAlign: 'left', padding: '.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--surface-border)', background: 'var(--surface-color)', color: 'var(--text-primary)', cursor: 'pointer' }}>
          <span style={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: '50%', background: 'var(--primary-light)', color: 'var(--primary-color)', flexShrink: 0 }}>{item.type === 'RESIDENT' ? <UserCheck className="w-4 h-4" /> : item.type === 'VEHICLE' ? <Car className="w-4 h-4" /> : <ClipboardCheck className="w-4 h-4" />}</span>
          <span style={{ minWidth: 0, flex: 1 }}><b style={{ display: 'block' }}>{item.name}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{item.identifier} · {item.apartmentCode}</small><small style={{ display: 'block', color: item.valid ? 'var(--success-color)' : 'var(--warning-color)' }}>{item.secondary} · {item.validityLabel}</small></span>
        </button>)}
      </div>}
    </section>

      <section className="glass-panel" style={{ padding: '1.25rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.35rem' }}><ClipboardCheck className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Ghi nhận kiểm tra tại chốt</h2><p style={{ color: 'var(--text-muted)', fontSize: '.82rem', marginBottom: '1rem' }}>Dùng cho trường hợp kiểm tra thủ công hoặc quét mã ra vào.</p><form onSubmit={verify} style={{ display: 'grid', gap: '.8rem' }}>
        <label className="form-group">Loại đối tượng<select className="form-input" value={verifyForm.subjectType} onChange={e => setVerifyForm({ ...verifyForm, subjectType: e.target.value })}><option value="RESIDENT">Cư dân</option><option value="VEHICLE">Phương tiện</option><option value="VISITOR">Khách</option><option value="SHIPPER">Shipper</option><option value="STAFF">Nhân viên</option></select></label>
        <label className="form-group">Họ tên {(verifyForm.subjectType === 'VISITOR' || verifyForm.subjectType === 'SHIPPER') && <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(tự lấy theo mã ra vào)</span>}<input className="form-input" required={!['VISITOR', 'VEHICLE', 'SHIPPER'].includes(verifyForm.subjectType)} value={verifyForm.subjectName} onChange={e => setVerifyForm({ ...verifyForm, subjectName: e.target.value })} placeholder={verifyForm.subjectType === 'VISITOR' || verifyForm.subjectType === 'SHIPPER' ? 'Không cần nhập khi dùng mã ra vào' : verifyForm.subjectType === 'VEHICLE' ? 'Tự lấy từ biển số đã tra cứu' : 'Nhập họ tên cần kiểm tra'} /></label>
        <label className="form-group">{verifyForm.subjectType === 'VEHICLE' ? 'Biển số xe' : verifyForm.subjectType === 'RESIDENT' ? 'Số CCCD cư dân' : 'Mã ra vào / giấy tờ'}<input className="form-input" required value={verifyForm.identifier} onChange={e => setVerifyForm({ ...verifyForm, identifier: e.target.value })} placeholder={verifyForm.subjectType === 'VEHICLE' ? 'Ví dụ: 59A1-123.45' : verifyForm.subjectType === 'RESIDENT' ? 'Nhập CCCD hoặc chọn từ tra cứu' : 'Ví dụ: SRP-AB12CD34 hoặc mã khách'} /></label>
        <label className="form-group">Căn hộ (nếu có)<input className="form-input" value={verifyForm.apartmentCode} onChange={e => setVerifyForm({ ...verifyForm, apartmentCode: e.target.value })} placeholder="Ví dụ: A-101" /></label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem' }}><label className="form-group">Phương thức<select className="form-input" value={verifyForm.accessMethod} onChange={e => setVerifyForm({ ...verifyForm, accessMethod: e.target.value })}><option value="MANUAL">Thủ công</option><option value="ID_CARD">CCCD</option><option value="PLATE">Biển số</option><option value="QR">QR / mã ra vào</option></select></label><label className="form-group">Chiều<select className="form-input" value={verifyForm.direction} onChange={e => setVerifyForm({ ...verifyForm, direction: e.target.value as 'IN' | 'OUT' })}><option value="IN">Vào</option><option value="OUT">Ra</option></select></label></div>
        {verifyForm.subjectType === 'VISITOR' || verifyForm.subjectType === 'SHIPPER' ? <div style={{ padding: '.7rem .8rem', borderRadius: '.6rem', background: 'rgba(56, 189, 248, .08)', color: 'var(--text-muted)', fontSize: '.82rem' }}>Hệ thống tự xác minh mã và trạng thái duyệt. Khách thăm phải đúng ngày đăng ký; shipper có thể dùng mã giao hàng linh hoạt nếu cư dân chưa biết ngày shop giao.</div> : verifyForm.subjectType === 'RESIDENT' || verifyForm.subjectType === 'VEHICLE' ? <div style={{ padding: '.7rem .8rem', borderRadius: '.6rem', background: 'rgba(56, 189, 248, .08)', color: 'var(--text-muted)', fontSize: '.82rem' }}>Hệ thống sẽ đối chiếu CCCD/biển số với dữ liệu đã đăng ký và tự quyết định cho phép hoặc từ chối.</div> : <label className="form-group">Kết quả<select className="form-input" value={verifyForm.decision} onChange={e => setVerifyForm({ ...verifyForm, decision: e.target.value as 'ALLOWED' | 'DENIED' })}><option value="ALLOWED">Cho phép</option><option value="DENIED">Từ chối</option></select></label>}
        <label className="form-group">Ghi chú {verifyForm.decision === 'DENIED' && <span style={{ color: 'var(--danger-color)' }}>*</span>}<textarea className="form-input" rows={2} required={verifyForm.decision === 'DENIED'} value={verifyForm.note} onChange={e => setVerifyForm({ ...verifyForm, note: e.target.value })} placeholder="Lý do từ chối hoặc ghi chú ca trực" /></label>
        <button className="btn btn-primary" type="submit" disabled={saving}><ClipboardCheck className="w-4 h-4" />{saving ? 'Đang ghi nhận…' : 'Ghi nhận kết quả'}</button>
      </form></section>
  </div>;
}
