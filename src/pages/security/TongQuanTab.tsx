import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ClipboardCheck } from 'lucide-react';
import { accessApi, type SecurityIncident, type SecurityVisitor } from '../../api/access';
import { Stat } from './Stat';
import { errorText, h2Style, panelStyle, statusText, timeText, useSecurityOutlet } from './shared';

export function TongQuanTab() {
  const { refreshKey, notify } = useSecurityOutlet();
  const [dashboard, setDashboard] = useState({ totalEvents: 0, allowedEvents: 0, deniedEvents: 0, openIncidents: 0, activePeople: 0 });
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [deliveries, setDeliveries] = useState<SecurityVisitor[]>([]);

  const load = useCallback(async () => {
    try {
      const [d, i, s] = await Promise.all([accessApi.dashboard(), accessApi.incidents(), accessApi.deliveries()]);
      setDashboard(d); setIncidents(i); setDeliveries(s);
    } catch (err) { notify(errorText(err), 'error'); }
  }, [notify]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey, notify đổi mỗi lần render layout
  useEffect(() => { void load(); }, [refreshKey]);

  const openIncidents = incidents.filter(i => i.status === 'OPEN' || i.status === 'INVESTIGATING');
  const waiting = deliveries.filter(d => d.status === 'PENDING');

  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    <div className="stat-grid security-stat-grid"><Stat label="Lượt kiểm tra gần đây" value={dashboard.totalEvents} /><Stat label="Lượt được phép" value={dashboard.allowedEvents} tone="var(--success-color)" /><Stat label="Lượt bị từ chối" value={dashboard.deniedEvents} tone="var(--danger-color)" /><Stat label="Chênh lệch vào - ra" value={dashboard.activePeople} tone="var(--warning-color)" /><Stat label="Sự cố cần xử lý" value={dashboard.openIncidents} tone="var(--danger-color)" /></div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>
      <section className="glass-panel" style={panelStyle}>
        <h2 style={h2Style}><AlertTriangle className="w-4 h-4" style={{ color: 'var(--warning-color)' }} /> Sự cố đang mở</h2>
        {openIncidents.length ? openIncidents.slice(0, 5).map(i => <div key={i.id} style={{ padding: '.6rem 0', borderTop: '1px solid var(--surface-border)' }}><b>{i.title}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{i.location} · {statusText(i.status)} · {timeText(i.createdAt)}</small></div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Không có sự cố đang mở.</p>}
        <Link to="/security/su-co" style={{ fontSize: '.85rem' }}>Xem tất cả sự cố →</Link>
      </section>
      <section className="glass-panel" style={panelStyle}>
        <h2 style={h2Style}><ClipboardCheck className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Shipper đang chờ cư dân</h2>
        {waiting.length ? waiting.slice(0, 5).map(d => <div key={d.id} style={{ padding: '.6rem 0', borderTop: '1px solid var(--surface-border)' }}><b>{d.visitorName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>Căn {d.apartmentCode} · {d.phone}</small></div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Không có shipper đang chờ.</p>}
        <Link to="/security/giao-hang" style={{ fontSize: '.85rem' }}>Mở tab Giao hàng →</Link>
      </section>
    </div>
  </div>;
}
