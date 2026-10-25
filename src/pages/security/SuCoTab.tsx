import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { accessApi, type CreateIncidentInput, type SecurityIncident } from '../../api/access';
import { errorText, statusText, timeText, useSecurityOutlet } from './shared';

const initialIncident: CreateIncidentInput = { title: '', incidentType: 'UNUSUAL_ACCESS', severity: 'MEDIUM', location: '', description: '' };

export function SuCoTab() {
  const { refreshKey, notify, chiXem } = useSecurityOutlet();
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [incidentForm, setIncidentForm] = useState(initialIncident);
  const [incidentSaving, setIncidentSaving] = useState(false);

  const load = useCallback(async () => {
    try { setIncidents(await accessApi.incidents()); }
    catch (err) { notify(errorText(err), 'error'); }
  }, [notify]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey
  useEffect(() => { void load(); }, [refreshKey]);

  async function createIncident(e: FormEvent) {
    e.preventDefault(); setIncidentSaving(true);
    try {
      const created = await accessApi.createIncident(incidentForm);
      setIncidents(current => [created, ...current]); setIncidentForm(initialIncident); notify('Đã ghi nhận sự cố và đưa vào danh sách xử lý.');
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setIncidentSaving(false); }
  }

  async function changeIncidentStatus(incident: SecurityIncident, status: SecurityIncident['status']) {
    if (incident.status === status) return;
    try {
      const updated = await accessApi.updateIncident(incident.id, status);
      setIncidents(current => current.map(item => item.id === updated.id ? updated : item));
      notify('Đã cập nhật trạng thái sự cố.');
    } catch (err) { notify(errorText(err), 'error'); }
  }

  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    <section className="glass-panel" style={{ padding: '1.25rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}><AlertTriangle className="w-4 h-4" style={{ color: 'var(--warning-color)' }} /> Ghi nhận sự cố</h2><form onSubmit={createIncident} style={{ display: 'grid', gap: '.8rem' }}><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem' }}><label className="form-group">Tiêu đề<input className="form-input" required value={incidentForm.title} onChange={e => setIncidentForm({ ...incidentForm, title: e.target.value })} placeholder="Ví dụ: Cửa từ báo động" /></label><label className="form-group">Loại sự cố<select className="form-input" value={incidentForm.incidentType} onChange={e => setIncidentForm({ ...incidentForm, incidentType: e.target.value })}><option value="UNUSUAL_ACCESS">Truy cập bất thường</option><option value="EQUIPMENT">Thiết bị</option><option value="FIRE">Cháy / khói</option><option value="OTHER">Khác</option></select></label></div><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem' }}><label className="form-group">Mức độ<select className="form-input" value={incidentForm.severity} onChange={e => setIncidentForm({ ...incidentForm, severity: e.target.value })}><option value="LOW">Thấp</option><option value="MEDIUM">Trung bình</option><option value="HIGH">Cao</option><option value="CRITICAL">Nghiêm trọng</option></select></label><label className="form-group">Vị trí<input className="form-input" required value={incidentForm.location} onChange={e => setIncidentForm({ ...incidentForm, location: e.target.value })} placeholder="Ví dụ: Sảnh tòa A" /></label></div><label className="form-group">Mô tả<textarea className="form-input" rows={3} required value={incidentForm.description} onChange={e => setIncidentForm({ ...incidentForm, description: e.target.value })} placeholder="Mô tả diễn biến và xử lý ban đầu" /></label><button className="btn btn-secondary" type="submit" disabled={incidentSaving || chiXem}><AlertTriangle className="w-4 h-4" />{incidentSaving ? 'Đang lưu…' : 'Tạo phiếu sự cố'}</button></form><div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--surface-border)', paddingTop: '1rem' }}><h3 style={{ fontSize: '.95rem', marginBottom: '.65rem' }}>Sự cố gần đây</h3>{incidents.length ? incidents.slice(0, 5).map(incident => <div key={incident.id} style={{ padding: '.7rem 0', borderBottom: '1px solid var(--surface-border)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem' }}><b>{incident.title}</b><select aria-label={`Trạng thái ${incident.title}`} className="form-input" style={{ width: 140, padding: '.3rem .45rem' }} disabled={chiXem} value={incident.status} onChange={e => void changeIncidentStatus(incident, e.target.value as SecurityIncident['status'])}><option value="OPEN">Mới</option><option value="INVESTIGATING">Đang xử lý</option><option value="RESOLVED">Đã xử lý</option><option value="DISMISSED">Bỏ qua</option></select></div><small style={{ color: 'var(--text-muted)' }}>{incident.location} · {statusText(incident.status)} · {timeText(incident.createdAt)}</small></div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Chưa có sự cố được ghi nhận.</p>}</div></section>
  </div>;
}
