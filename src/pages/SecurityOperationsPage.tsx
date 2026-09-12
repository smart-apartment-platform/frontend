import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, CheckCircle2, ClipboardCheck, RefreshCw, Search, ShieldAlert, UserRound } from 'lucide-react';
import { accessApi, type AccessEvent, type CreateIncidentInput, type SecurityIncident, type VerifyAccessInput } from '../api/access';
import { ApiError } from '../api/client';

const initialVerify: VerifyAccessInput = { subjectType: 'RESIDENT', subjectName: '', identifier: '', apartmentCode: '', accessMethod: 'MANUAL', direction: 'IN', decision: 'ALLOWED', note: '' };
const initialIncident: CreateIncidentInput = { title: '', incidentType: 'UNUSUAL_ACCESS', severity: 'MEDIUM', location: '', description: '' };

function errorText(error: unknown) { return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.'; }
function timeText(value: string) { return new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }); }
function decisionText(value: AccessEvent['decision']) { return value === 'ALLOWED' ? 'Đã cho phép' : 'Đã từ chối'; }
function statusText(value: SecurityIncident['status']) { return { OPEN: 'Mới', INVESTIGATING: 'Đang xử lý', RESOLVED: 'Đã xử lý', DISMISSED: 'Bỏ qua' }[value]; }

function Stat({ label, value, tone = 'var(--primary-color)' }: { label: string; value: number; tone?: string }) {
  return <div className="glass-panel stat-card"><div className="stat-header"><span style={{ color: tone }}><ShieldAlert className="w-5 h-5" /></span></div><div style={{ fontSize: '1.45rem', fontWeight: 800 }}>{value}</div><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{label}</span></div>;
}

export function SecurityOperationsPage() {
  const [dashboard, setDashboard] = useState({ totalEvents: 0, allowedEvents: 0, deniedEvents: 0, openIncidents: 0, activePeople: 0 });
  const [events, setEvents] = useState<AccessEvent[]>([]);
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [verifyForm, setVerifyForm] = useState(initialVerify);
  const [incidentForm, setIncidentForm] = useState(initialIncident);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [incidentSaving, setIncidentSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async (search = query) => {
    setLoading(true); setError('');
    try {
      const [nextDashboard, nextEvents, nextIncidents] = await Promise.all([accessApi.dashboard(), accessApi.events(search), accessApi.incidents()]);
      setDashboard(nextDashboard); setEvents(nextEvents); setIncidents(nextIncidents);
    } catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
  }, [query]);

  useEffect(() => { void load(''); }, [load]);

  async function verify(e: FormEvent) {
    e.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      await accessApi.verify(verifyForm);
      setVerifyForm(initialVerify); setMessage('Đã ghi nhận kết quả kiểm tra ra/vào.'); await load();
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  }

  async function createIncident(e: FormEvent) {
    e.preventDefault(); setIncidentSaving(true); setError(''); setMessage('');
    try {
      const created = await accessApi.createIncident(incidentForm);
      setIncidents(current => [created, ...current]); setIncidentForm(initialIncident); setMessage('Đã ghi nhận sự cố và đưa vào danh sách xử lý.');
      setDashboard(current => ({ ...current, openIncidents: current.openIncidents + 1 }));
    } catch (err) { setError(errorText(err)); }
    finally { setIncidentSaving(false); }
  }

  async function changeIncidentStatus(incident: SecurityIncident, status: SecurityIncident['status']) {
    if (incident.status === status) return;
    try {
      const updated = await accessApi.updateIncident(incident.id, status);
      setIncidents(current => current.map(item => item.id === updated.id ? updated : item));
      const wasOpen = incident.status === 'OPEN' || incident.status === 'INVESTIGATING';
      const isOpen = status === 'OPEN' || status === 'INVESTIGATING';
      setDashboard(current => ({ ...current, openIncidents: current.openIncidents + Number(isOpen) - Number(wasOpen) }));
      setMessage('Đã cập nhật trạng thái sự cố.');
    } catch (err) { setError(errorText(err)); }
  }

  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div><h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '.25rem' }}>Kiểm soát ra vào & sự cố</h1><p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Màn hình làm việc của bảo vệ: kiểm tra người ra vào, lưu nhật ký và xử lý sự cố tại chốt.</p></div>
      <button className="btn btn-secondary" onClick={() => void load()} disabled={loading}><RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới</button>
    </div>
    {message && <div style={{ color: 'var(--success-color)', display: 'flex', alignItems: 'center', gap: '.5rem' }}><CheckCircle2 className="w-4 h-4" />{message}</div>}
    {error && <div role="alert" style={{ color: 'var(--danger-color)' }}>{error}</div>}
    <div className="stat-grid security-stat-grid"><Stat label="Lượt kiểm tra gần đây" value={dashboard.totalEvents} /><Stat label="Lượt được phép" value={dashboard.allowedEvents} tone="var(--success-color)" /><Stat label="Lượt bị từ chối" value={dashboard.deniedEvents} tone="var(--danger-color)" /><Stat label="Chênh lệch vào - ra" value={dashboard.activePeople} tone="var(--warning-color)" /><Stat label="Sự cố cần xử lý" value={dashboard.openIncidents} tone="var(--danger-color)" /></div>

    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, .85fr) minmax(420px, 1.15fr)', gap: '1.25rem', alignItems: 'start' }}>
      <section className="glass-panel" style={{ padding: '1.25rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.35rem' }}><ClipboardCheck className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Ghi nhận kiểm tra tại chốt</h2><p style={{ color: 'var(--text-muted)', fontSize: '.82rem', marginBottom: '1rem' }}>Dùng cho trường hợp kiểm tra thủ công hoặc quét mã ra vào.</p><form onSubmit={verify} style={{ display: 'grid', gap: '.8rem' }}>
        <label className="form-group">Loại đối tượng<select className="form-input" value={verifyForm.subjectType} onChange={e => setVerifyForm({ ...verifyForm, subjectType: e.target.value })}><option value="RESIDENT">Cư dân</option><option value="VISITOR">Khách</option><option value="SHIPPER">Shipper</option><option value="STAFF">Nhân viên</option></select></label>
        <label className="form-group">Họ tên {verifyForm.subjectType === 'VISITOR' && <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(tự lấy theo mã khách)</span>}<input className="form-input" required={verifyForm.subjectType !== 'VISITOR'} value={verifyForm.subjectName} onChange={e => setVerifyForm({ ...verifyForm, subjectName: e.target.value })} placeholder={verifyForm.subjectType === 'VISITOR' ? 'Không cần nhập khi quét mã khách' : 'Nhập họ tên cần kiểm tra'} /></label>
        <label className="form-group">Mã ra vào / giấy tờ<input className="form-input" required value={verifyForm.identifier} onChange={e => setVerifyForm({ ...verifyForm, identifier: e.target.value })} placeholder="Ví dụ: SRP-AB12CD34 hoặc mã khách" /></label>
        <label className="form-group">Căn hộ (nếu có)<input className="form-input" value={verifyForm.apartmentCode} onChange={e => setVerifyForm({ ...verifyForm, apartmentCode: e.target.value })} placeholder="Ví dụ: A-101" /></label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem' }}><label className="form-group">Phương thức<select className="form-input" value={verifyForm.accessMethod} onChange={e => setVerifyForm({ ...verifyForm, accessMethod: e.target.value })}><option value="MANUAL">Thủ công</option><option value="QR">QR / mã ra vào</option></select></label><label className="form-group">Chiều<select className="form-input" value={verifyForm.direction} onChange={e => setVerifyForm({ ...verifyForm, direction: e.target.value as 'IN' | 'OUT' })}><option value="IN">Vào</option><option value="OUT">Ra</option></select></label></div>
        {verifyForm.subjectType === 'VISITOR' ? <div style={{ padding: '.7rem .8rem', borderRadius: '.6rem', background: 'rgba(56, 189, 248, .08)', color: 'var(--text-muted)', fontSize: '.82rem' }}>Kết quả khách sẽ được hệ thống tự động xác minh theo mã, ngày đăng ký và trạng thái duyệt.</div> : <label className="form-group">Kết quả<select className="form-input" value={verifyForm.decision} onChange={e => setVerifyForm({ ...verifyForm, decision: e.target.value as 'ALLOWED' | 'DENIED' })}><option value="ALLOWED">Cho phép</option><option value="DENIED">Từ chối</option></select></label>}
        <label className="form-group">Ghi chú {verifyForm.decision === 'DENIED' && <span style={{ color: 'var(--danger-color)' }}>*</span>}<textarea className="form-input" rows={2} required={verifyForm.decision === 'DENIED'} value={verifyForm.note} onChange={e => setVerifyForm({ ...verifyForm, note: e.target.value })} placeholder="Lý do từ chối hoặc ghi chú ca trực" /></label>
        <button className="btn btn-primary" type="submit" disabled={saving}><ClipboardCheck className="w-4 h-4" />{saving ? 'Đang ghi nhận…' : 'Ghi nhận kết quả'}</button>
      </form></section>

      <section className="glass-panel" style={{ padding: '1.25rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}><AlertTriangle className="w-4 h-4" style={{ color: 'var(--warning-color)' }} /> Ghi nhận sự cố</h2><form onSubmit={createIncident} style={{ display: 'grid', gap: '.8rem' }}><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem' }}><label className="form-group">Tiêu đề<input className="form-input" required value={incidentForm.title} onChange={e => setIncidentForm({ ...incidentForm, title: e.target.value })} placeholder="Ví dụ: Cửa từ báo động" /></label><label className="form-group">Loại sự cố<select className="form-input" value={incidentForm.incidentType} onChange={e => setIncidentForm({ ...incidentForm, incidentType: e.target.value })}><option value="UNUSUAL_ACCESS">Truy cập bất thường</option><option value="EQUIPMENT">Thiết bị</option><option value="FIRE">Cháy / khói</option><option value="OTHER">Khác</option></select></label></div><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem' }}><label className="form-group">Mức độ<select className="form-input" value={incidentForm.severity} onChange={e => setIncidentForm({ ...incidentForm, severity: e.target.value })}><option value="LOW">Thấp</option><option value="MEDIUM">Trung bình</option><option value="HIGH">Cao</option><option value="CRITICAL">Nghiêm trọng</option></select></label><label className="form-group">Vị trí<input className="form-input" required value={incidentForm.location} onChange={e => setIncidentForm({ ...incidentForm, location: e.target.value })} placeholder="Ví dụ: Sảnh tòa A" /></label></div><label className="form-group">Mô tả<textarea className="form-input" rows={3} required value={incidentForm.description} onChange={e => setIncidentForm({ ...incidentForm, description: e.target.value })} placeholder="Mô tả diễn biến và xử lý ban đầu" /></label><button className="btn btn-secondary" type="submit" disabled={incidentSaving}><AlertTriangle className="w-4 h-4" />{incidentSaving ? 'Đang lưu…' : 'Tạo phiếu sự cố'}</button></form><div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--surface-border)', paddingTop: '1rem' }}><h3 style={{ fontSize: '.95rem', marginBottom: '.65rem' }}>Sự cố gần đây</h3>{incidents.length ? incidents.slice(0, 5).map(incident => <div key={incident.id} style={{ padding: '.7rem 0', borderBottom: '1px solid var(--surface-border)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem' }}><b>{incident.title}</b><select aria-label={`Trạng thái ${incident.title}`} className="form-input" style={{ width: 140, padding: '.3rem .45rem' }} value={incident.status} onChange={e => void changeIncidentStatus(incident, e.target.value as SecurityIncident['status'])}><option value="OPEN">Mới</option><option value="INVESTIGATING">Đang xử lý</option><option value="RESOLVED">Đã xử lý</option><option value="DISMISSED">Bỏ qua</option></select></div><small style={{ color: 'var(--text-muted)' }}>{incident.location} · {statusText(incident.status)} · {timeText(incident.createdAt)}</small></div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Chưa có sự cố được ghi nhận.</p>}</div></section>
    </div>

    <section className="glass-panel" style={{ padding: '1.25rem' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem' }}><UserRound className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Lịch sử ra/vào</h2><form onSubmit={e => { e.preventDefault(); void load(query); }} style={{ display: 'flex', gap: '.5rem' }}><input className="form-input" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm tên, mã, căn hộ" /><button className="btn btn-secondary" type="submit"><Search className="w-4 h-4" /> Tìm</button></form></div>{events.length ? <div className="table-container"><table><thead><tr><th>Đối tượng</th><th>Mã / căn hộ</th><th>Chiều</th><th>Kết quả</th><th>Thời gian</th></tr></thead><tbody>{events.map(event => <tr key={event.id}><td><b>{event.subjectName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{event.subjectType} · {event.accessMethod}</small></td><td>{event.identifier}<small style={{ display: 'block', color: 'var(--text-muted)' }}>{event.apartmentCode || '—'}</small></td><td style={{ color: event.direction === 'IN' ? 'var(--success-color)' : 'var(--primary-color)' }}>{event.direction === 'IN' ? <><ArrowDownToLine className="w-4 h-4" /> Vào</> : <><ArrowUpFromLine className="w-4 h-4" /> Ra</>}</td><td><span className={`badge ${event.decision === 'ALLOWED' ? 'badge-success' : 'badge-warning'}`}>{decisionText(event.decision)}</span></td><td>{timeText(event.occurredAt)}<small style={{ display: 'block', color: 'var(--text-muted)' }}>{event.note || 'Không có ghi chú'}</small></td></tr>)}</tbody></table></div> : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>{loading ? 'Đang tải…' : 'Chưa có lịch sử ra/vào.'}</div>}</section>
  </div>;
}
