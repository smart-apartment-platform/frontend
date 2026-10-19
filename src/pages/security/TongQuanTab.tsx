import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ClipboardCheck } from 'lucide-react';
import { accessApi, type SecurityIncident } from '../../api/access';
import { parcelsApi, type Parcel } from '../../api/parcels';
import { Stat } from './Stat';
import { errorText, h2Style, panelStyle, statusText, timeText, useSecurityOutlet } from './shared';

export function TongQuanTab() {
  const { refreshKey, notify } = useSecurityOutlet();
  const [dashboard, setDashboard] = useState({ totalEvents: 0, allowedEvents: 0, deniedEvents: 0, openIncidents: 0, activePeople: 0 });
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [requested, setRequested] = useState<Parcel[]>([]);

  const load = useCallback(async () => {
    try {
      const [d, i, p] = await Promise.all([accessApi.dashboard(), accessApi.incidents(), parcelsApi.list({ status: ['REQUESTED'] }, 0, 20)]);
      setDashboard(d); setIncidents(i); setRequested(p.items);
    } catch (err) { notify(errorText(err), 'error'); }
  }, [notify]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại mỗi khi refreshKey của layout đổi
  useEffect(() => { void load(); }, [refreshKey]);

  const openIncidents = incidents.filter(i => i.status === 'OPEN' || i.status === 'INVESTIGATING');

  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    <div className="stat-grid security-stat-grid"><Stat label="Lượt kiểm tra gần đây" value={dashboard.totalEvents} /><Stat label="Lượt được phép" value={dashboard.allowedEvents} tone="var(--success-color)" /><Stat label="Lượt bị từ chối" value={dashboard.deniedEvents} tone="var(--danger-color)" /><Stat label="Chênh lệch vào - ra" value={dashboard.activePeople} tone="var(--warning-color)" /><Stat label="Sự cố cần xử lý" value={dashboard.openIncidents} tone="var(--danger-color)" /></div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>
      <section className="glass-panel" style={panelStyle}>
        <h2 style={h2Style}><AlertTriangle className="w-4 h-4" style={{ color: 'var(--warning-color)' }} /> Sự cố đang mở</h2>
        {openIncidents.length ? openIncidents.slice(0, 5).map(i => <div key={i.id} style={{ padding: '.6rem 0', borderTop: '1px solid var(--surface-border)' }}><b>{i.title}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{i.location} · {statusText(i.status)} · {timeText(i.createdAt)}</small></div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Không có sự cố đang mở.</p>}
        <Link to="/security/su-co" style={{ fontSize: '.85rem' }}>Xem tất cả sự cố →</Link>
      </section>
      <section className="glass-panel" style={panelStyle}>
        <h2 style={h2Style}><ClipboardCheck className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Cư dân đang chờ lấy hàng</h2>
        {requested.length ? requested.slice(0, 5).map(p => <div key={p.id} style={{ padding: '.6rem 0', borderTop: '1px solid var(--surface-border)' }}><b>{p.residentName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>Căn {p.apartmentCode} · {p.quantity} kiện</small></div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Không có cư dân đang chờ lấy hàng.</p>}
        <Link to="/security/giao-hang" style={{ fontSize: '.85rem' }}>Mở tab Giao hàng →</Link>
      </section>
    </div>
  </div>;
}
