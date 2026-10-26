import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, ClipboardList, ShieldCheck } from 'lucide-react';
import { accessApi, type CreateIncidentInput, type SecurityIncident } from '../../api/access';
import { Alert, Badge, EmptyState, Field, Panel, Skeleton } from '../../components/ui';
import { useQuyen } from '../../auth/useQuyen';
import { errorText, statusText, statusTone, timeText, useSecurityOutlet } from './shared';

const initialIncident: CreateIncidentInput = { title: '', incidentType: 'UNUSUAL_ACCESS', severity: 'MEDIUM', location: '', description: '' };

export function SuCoTab() {
  const { refreshKey, notify, ngoaiCa } = useSecurityOutlet();
  // Không có quyền INCIDENT_HANDLE (ban quản lý chưa được cấp) thì chỉ xem: bỏ biểu mẫu ghi
  // nhận, xem toàn bộ danh sách thay vì 5 dòng gần nhất. Có quyền thì làm như bảo vệ.
  const chiTheoDoi = !useQuyen().co('INCIDENT_HANDLE');
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [incidentForm, setIncidentForm] = useState(initialIncident);
  const [incidentSaving, setIncidentSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loi, setLoi] = useState('');

  const load = useCallback(async () => {
    try { setIncidents(await accessApi.incidents()); setLoi(''); }
    catch (err) { setLoi(errorText(err)); }
    finally { setLoaded(true); }
  }, []);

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

  const danhSach = (
    <Panel title={chiTheoDoi ? 'Sự cố an ninh' : 'Sự cố gần đây'} icon={<ClipboardList className="w-4 h-4 text-accent" />}>
      {loi && <div className="mb-4"><Alert tone="danger" title="Không tải được danh sách sự cố" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>{loi}</Alert></div>}
      {!loaded ? <Skeleton lines={4} />
        : incidents.length ? (chiTheoDoi ? incidents : incidents.slice(0, 5)).map(incident => <div key={incident.id} className="list-row items-start">
          <div className="flex-1">
            <div className={incident.status === 'OPEN' ? 'font-bold' : 'font-medium'}>{incident.title}</div>
            <div className="text-xs text-muted">{incident.location} · {timeText(incident.createdAt)}</div>
            {chiTheoDoi && incident.description && <div className="text-sm text-secondary mt-2">{incident.description}</div>}
            <div className="mt-2"><Badge tone={statusTone(incident.status)} dot={incident.status === 'OPEN'}>{statusText(incident.status)}</Badge></div>
          </div>
          {!chiTheoDoi && <select aria-label={`Trạng thái ${incident.title}`} className="form-input compact" disabled={ngoaiCa} value={incident.status} onChange={e => void changeIncidentStatus(incident, e.target.value as SecurityIncident['status'])}><option value="OPEN">Mới</option><option value="INVESTIGATING">Đang xử lý</option><option value="RESOLVED">Đã xử lý</option><option value="DISMISSED">Bỏ qua</option></select>}
        </div>)
        : !loi && <EmptyState icon={<ShieldCheck className="w-5 h-5" />} title="Chưa có sự cố được ghi nhận" description={chiTheoDoi ? 'Sự cố do bảo vệ ghi nhận tại chốt sẽ hiện ở đây.' : 'Dùng biểu mẫu bên cạnh khi phát hiện bất thường tại chốt.'} />}
    </Panel>
  );

  if (chiTheoDoi) return danhSach;

  return <div className="grid-main-side">
    <Panel title="Ghi nhận sự cố" icon={<AlertTriangle className="w-4 h-4 text-warning" />}>
      <form onSubmit={createIncident}>
        <div className="form-grid">
          <Field label="Tiêu đề" htmlFor="suco-tieu-de" required><input id="suco-tieu-de" className="form-input" required value={incidentForm.title} onChange={e => setIncidentForm({ ...incidentForm, title: e.target.value })} placeholder="Ví dụ: Cửa từ báo động" /></Field>
          <Field label="Loại sự cố" htmlFor="suco-loai"><select id="suco-loai" className="form-input" value={incidentForm.incidentType} onChange={e => setIncidentForm({ ...incidentForm, incidentType: e.target.value })}><option value="UNUSUAL_ACCESS">Truy cập bất thường</option><option value="EQUIPMENT">Thiết bị</option><option value="FIRE">Cháy / khói</option><option value="OTHER">Khác</option></select></Field>
          <Field label="Mức độ" htmlFor="suco-muc-do"><select id="suco-muc-do" className="form-input" value={incidentForm.severity} onChange={e => setIncidentForm({ ...incidentForm, severity: e.target.value })}><option value="LOW">Thấp</option><option value="MEDIUM">Trung bình</option><option value="HIGH">Cao</option><option value="CRITICAL">Nghiêm trọng</option></select></Field>
          <Field label="Vị trí" htmlFor="suco-vi-tri" required><input id="suco-vi-tri" className="form-input" required value={incidentForm.location} onChange={e => setIncidentForm({ ...incidentForm, location: e.target.value })} placeholder="Ví dụ: Sảnh tòa A" /></Field>
          <Field label="Mô tả" htmlFor="suco-mo-ta" required className="span-2"><textarea id="suco-mo-ta" className="form-input" rows={3} required value={incidentForm.description} onChange={e => setIncidentForm({ ...incidentForm, description: e.target.value })} placeholder="Mô tả diễn biến và xử lý ban đầu" /></Field>
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={incidentSaving || ngoaiCa}><AlertTriangle className="w-4 h-4" />{incidentSaving ? 'Đang lưu…' : 'Tạo phiếu sự cố'}</button>
      </form>
    </Panel>

    {danhSach}
  </div>;
}
