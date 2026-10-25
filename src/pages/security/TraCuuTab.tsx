import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Car, ClipboardCheck, RefreshCw, Search, UserCheck } from 'lucide-react';
import { accessApi, type AccessEvent, type SecurityResident, type SecurityVehicle, type VerifyAccessInput } from '../../api/access';
import { Alert, Badge, EmptyState, Field, LoadingState, Panel } from '../../components/ui';
import { errorText, useSecurityOutlet } from './shared';
import { Verdict } from './Verdict';

const initialVerify: VerifyAccessInput = { subjectType: 'RESIDENT', subjectName: '', identifier: '', apartmentCode: '', accessMethod: 'MANUAL', direction: 'IN', decision: 'ALLOWED', note: '' };

type LookupType = 'RESIDENT' | 'VEHICLE';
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
  const { notify, chiXem } = useSecurityOutlet();
  const [verifyForm, setVerifyForm] = useState(initialVerify);
  const [saving, setSaving] = useState(false);
  const [lookupType, setLookupType] = useState<LookupType>('RESIDENT');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<LookupItem[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  /** Kết quả của lần ghi nhận gần nhất (response của verify) — hiện khối lớn cho bảo vệ. */
  const [ketQua, setKetQua] = useState<AccessEvent | null>(null);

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
      } else {
        const vehicles = await accessApi.vehicles(query);
        setLookupResults(vehicles.map((vehicle: SecurityVehicle) => ({
          type: 'VEHICLE', id: vehicle.id, name: vehicle.ownerName, identifier: vehicle.licensePlate,
          apartmentCode: vehicle.apartmentCode, status: vehicle.status,
          secondary: `${vehicle.brand || vehicle.vehicleType} · ${vehicle.color || 'Chưa có màu'} · Biển ${vehicle.licensePlateColor === 'YELLOW' ? 'vàng' : vehicle.licensePlateColor === 'BLUE' ? 'xanh' : vehicle.licensePlateColor === 'RED' ? 'đỏ' : 'trắng'}`,
          valid: vehicle.status === 'APPROVED', validityLabel: vehicle.status === 'APPROVED' ? 'Hợp lệ' : 'Chưa được duyệt',
        })));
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
    const subjectLabel = item.type === 'RESIDENT' ? 'cư dân' : 'phương tiện';
    notify(`Đã điền ${subjectLabel} vào biểu mẫu xác minh.`);
  }

  async function verify(e: FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      setKetQua(await accessApi.verify(verifyForm));
      setVerifyForm(initialVerify); notify('Đã ghi nhận kết quả kiểm tra ra/vào.');
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setSaving(false); }
  }

  const isAuto = verifyForm.subjectType === 'RESIDENT' || verifyForm.subjectType === 'VEHICLE';

  return <div className="grid-2 items-start">
    <Panel title="Tra cứu nhanh tại chốt" icon={<Search className="w-4 h-4 text-accent" />}>
      <p className="text-sm text-muted mb-4">Tìm cư dân hoặc phương tiện bằng dữ liệu đăng ký rồi đưa thẳng vào biểu mẫu xác minh. Khách thăm quét mã ở tab <Link to="/security/khach">Khách thăm</Link>; hàng shipper ghi nhận ở tab <Link to="/security/giao-hang">Giao hàng</Link>.</p>
      <form onSubmit={lookup} className="row items-end">
        <Field label="Đối tượng" htmlFor="tracuu-loai" className="m-0"><select id="tracuu-loai" className="form-input" value={lookupType} onChange={event => { setLookupType(event.target.value as LookupType); setLookupResults([]); setLookupError(''); }}><option value="RESIDENT">Cư dân</option><option value="VEHICLE">Phương tiện</option></select></Field>
        <Field label="Từ khóa" htmlFor="tracuu-tu-khoa" className="m-0 flex-1"><input id="tracuu-tu-khoa" className="form-input" type="search" value={lookupQuery} onChange={event => setLookupQuery(event.target.value)} placeholder={lookupType === 'RESIDENT' ? 'Họ tên, CCCD, căn hộ…' : 'Biển số, chủ xe, căn hộ…'} /></Field>
        <button className="btn btn-primary" type="submit" disabled={lookupLoading}>{lookupLoading ? <RefreshCw className="w-4 h-4 spin" /> : <Search className="w-4 h-4" />} Tra cứu</button>
      </form>
      <div className="mt-6">
        {lookupError ? <Alert tone="danger">{lookupError}</Alert>
          : lookupLoading ? <LoadingState label="Đang tra cứu…" />
          : lookupResults.length > 0 ? <div className="stack-sm">
            {lookupResults.map(item => <button key={`${item.type}-${item.id}`} type="button" className="pick-card" onClick={() => fillFromLookup(item)}>
              <span className="pick-icon">{item.type === 'RESIDENT' ? <UserCheck className="w-4 h-4" /> : <Car className="w-4 h-4" />}</span>
              <span className="flex-1">
                <span className="font-semibold">{item.name}</span>
                <span className="sec-sub">{item.identifier} · {item.apartmentCode} · {item.secondary}</span>
              </span>
              <Badge tone={item.valid ? 'success' : 'warning'}>{item.validityLabel}</Badge>
            </button>)}
          </div>
          : lookupQuery.trim().length >= 2
            ? <EmptyState icon={<Search className="w-5 h-5" />} title="Không tìm thấy dữ liệu phù hợp" description="Kiểm tra lại chính tả, hoặc thử tìm theo căn hộ." />
            : <EmptyState icon={<Search className="w-5 h-5" />} title="Nhập từ khóa để tra cứu" description="Bấm vào kết quả để điền sẵn biểu mẫu xác minh bên cạnh." />}
      </div>
    </Panel>

    <Panel title="Ghi nhận kiểm tra tại chốt" icon={<ClipboardCheck className="w-4 h-4 text-accent" />}>
      <p className="text-sm text-muted mb-4">Dùng cho trường hợp kiểm tra thủ công hoặc quét mã ra vào. Mã khách thăm quét ở tab <Link to="/security/khach">Khách thăm</Link>.</p>
      {ketQua && <div className="mb-4">
        <Verdict tone={ketQua.decision === 'ALLOWED' ? 'allow' : 'deny'}
          title={ketQua.decision === 'ALLOWED' ? (ketQua.direction === 'IN' ? 'CHO VÀO' : 'CHO RA') : 'TỪ CHỐI'}
          name={ketQua.subjectName || ketQua.identifier}
          meta={[ketQua.apartmentCode && `Căn ${ketQua.apartmentCode}`, ketQua.identifier, ketQua.note].filter(Boolean).join(' · ')} />
      </div>}
      <form onSubmit={verify}>
        <div className="form-grid">
          <Field label="Loại đối tượng" htmlFor="xm-loai"><select id="xm-loai" className="form-input" value={verifyForm.subjectType} onChange={e => setVerifyForm({ ...verifyForm, subjectType: e.target.value })}><option value="RESIDENT">Cư dân</option><option value="VEHICLE">Phương tiện</option><option value="STAFF">Nhân viên</option></select></Field>
          <Field label="Chiều" htmlFor="xm-chieu"><select id="xm-chieu" className="form-input" value={verifyForm.direction} onChange={e => setVerifyForm({ ...verifyForm, direction: e.target.value as 'IN' | 'OUT' })}><option value="IN">Vào</option><option value="OUT">Ra</option></select></Field>
          <Field label="Họ tên" htmlFor="xm-ten" required={verifyForm.subjectType !== 'VEHICLE'} className="span-2"><input id="xm-ten" className="form-input" required={verifyForm.subjectType !== 'VEHICLE'} value={verifyForm.subjectName} onChange={e => setVerifyForm({ ...verifyForm, subjectName: e.target.value })} placeholder={verifyForm.subjectType === 'VEHICLE' ? 'Tự lấy từ biển số đã tra cứu' : 'Nhập họ tên cần kiểm tra'} /></Field>
          <Field label={verifyForm.subjectType === 'VEHICLE' ? 'Biển số xe' : verifyForm.subjectType === 'RESIDENT' ? 'Số CCCD cư dân' : 'Mã ra vào / giấy tờ'} htmlFor="xm-ma" required><input id="xm-ma" className="form-input" required value={verifyForm.identifier} onChange={e => setVerifyForm({ ...verifyForm, identifier: e.target.value })} placeholder={verifyForm.subjectType === 'VEHICLE' ? 'Ví dụ: 59A1-123.45' : verifyForm.subjectType === 'RESIDENT' ? 'Nhập CCCD hoặc chọn từ tra cứu' : 'Ví dụ: SRP-AB12CD34'} /></Field>
          <Field label="Căn hộ (nếu có)" htmlFor="xm-can-ho"><input id="xm-can-ho" className="form-input" value={verifyForm.apartmentCode} onChange={e => setVerifyForm({ ...verifyForm, apartmentCode: e.target.value })} placeholder="Ví dụ: A-101" /></Field>
          <Field label="Phương thức" htmlFor="xm-pt" className={isAuto ? 'span-2' : ''}><select id="xm-pt" className="form-input" value={verifyForm.accessMethod} onChange={e => setVerifyForm({ ...verifyForm, accessMethod: e.target.value })}><option value="MANUAL">Thủ công</option><option value="ID_CARD">CCCD</option><option value="PLATE">Biển số</option><option value="QR">QR / mã ra vào</option></select></Field>
          {!isAuto && <Field label="Kết quả" htmlFor="xm-kq"><select id="xm-kq" className="form-input" value={verifyForm.decision} onChange={e => setVerifyForm({ ...verifyForm, decision: e.target.value as 'ALLOWED' | 'DENIED' })}><option value="ALLOWED">Cho phép</option><option value="DENIED">Từ chối</option></select></Field>}
          {isAuto && <div className="span-2 mb-4"><Alert tone="info">Hệ thống sẽ đối chiếu CCCD/biển số với dữ liệu đã đăng ký và tự quyết định cho phép hoặc từ chối.</Alert></div>}
          <Field label="Ghi chú" htmlFor="xm-ghi-chu" required={verifyForm.decision === 'DENIED'} className="span-2"><textarea id="xm-ghi-chu" className="form-input" rows={2} required={verifyForm.decision === 'DENIED'} value={verifyForm.note} onChange={e => setVerifyForm({ ...verifyForm, note: e.target.value })} placeholder="Lý do từ chối hoặc ghi chú ca trực" /></Field>
        </div>
        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={saving || chiXem}><ClipboardCheck className="w-4 h-4" />{saving ? 'Đang ghi nhận…' : 'Ghi nhận kết quả'}</button>
      </form>
    </Panel>
  </div>;
}
