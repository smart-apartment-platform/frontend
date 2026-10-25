import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowLeftRight, CheckCircle2, ClipboardCheck, PackageCheck, ShieldX } from 'lucide-react';
import { accessApi, type SecurityIncident } from '../../api/access';
import { parcelsApi, type Parcel } from '../../api/parcels';
import { Alert, Badge, EmptyState, Panel, Skeleton, StatCard } from '../../components/ui';
import { errorText, statusText, statusTone, timeText, useSecurityOutlet } from './shared';

export function TongQuanTab() {
  const { refreshKey } = useSecurityOutlet();
  const [dashboard, setDashboard] = useState({ totalEvents: 0, allowedEvents: 0, deniedEvents: 0, openIncidents: 0, activePeople: 0 });
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [requested, setRequested] = useState<Parcel[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [d, i, p] = await Promise.all([accessApi.dashboard(), accessApi.incidents(), parcelsApi.list({ status: ['REQUESTED'] }, 0, 20)]);
      setDashboard(d); setIncidents(i); setRequested(p.items); setError('');
    } catch (err) { setError(errorText(err)); }
    finally { setLoaded(true); }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại mỗi khi refreshKey của layout đổi
  useEffect(() => { void load(); }, [refreshKey]);

  // Sự cố mới (OPEN) lên trước sự cố đang xử lý để bảo vệ thấy việc chưa ai nhận.
  const openIncidents = incidents.filter(i => i.status === 'OPEN' || i.status === 'INVESTIGATING')
    .sort((a, b) => (a.status === 'OPEN' ? 0 : 1) - (b.status === 'OPEN' ? 0 : 1));
  const dash = (v: number) => loaded ? v : '—';

  return <div className="stack-lg">
    {error && <Alert tone="danger" title="Không tải được tổng quan" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>{error}</Alert>}
    <div className="sec-stat-grid">
      <StatCard icon={<Activity className="w-5 h-5" />} label="Lượt kiểm tra gần đây" value={dash(dashboard.totalEvents)} />
      <StatCard icon={<CheckCircle2 className="w-5 h-5" />} tone="success" label="Lượt được phép" value={dash(dashboard.allowedEvents)} />
      <StatCard icon={<ShieldX className="w-5 h-5" />} tone={dashboard.deniedEvents > 0 ? 'danger' : 'primary'} label="Lượt bị từ chối" value={dash(dashboard.deniedEvents)} />
      <StatCard icon={<ArrowLeftRight className="w-5 h-5" />} tone="warning" label="Chênh lệch vào - ra" value={dash(dashboard.activePeople)} />
      <StatCard icon={<AlertTriangle className="w-5 h-5" />} tone={dashboard.openIncidents > 0 ? 'danger' : 'success'} label="Sự cố cần xử lý" value={dash(dashboard.openIncidents)} to="/security/su-co" />
    </div>
    <div className="grid-2 items-start">
      <Panel title="Sự cố đang mở" icon={<AlertTriangle className="w-4 h-4 text-warning" />} actions={<Link to="/security/su-co" className="text-sm">Xem tất cả →</Link>}>
        {!loaded ? <Skeleton lines={3} />
          : openIncidents.length ? openIncidents.slice(0, 5).map(i => <div key={i.id} className="list-row">
            <div className="flex-1">
              <div className={i.status === 'OPEN' ? 'font-bold' : 'font-medium'}>{i.title}</div>
              <div className="text-xs text-muted">{i.location} · {timeText(i.createdAt)}</div>
            </div>
            <Badge tone={statusTone(i.status)} dot={i.status === 'OPEN'}>{statusText(i.status)}</Badge>
          </div>)
          : <EmptyState icon={<CheckCircle2 className="w-5 h-5" />} title="Không có sự cố đang mở" description="Sự cố mới ghi ở tab Sự cố sẽ hiện ở đây." />}
      </Panel>
      <Panel title="Cư dân đang chờ lấy hàng" icon={<ClipboardCheck className="w-4 h-4 text-accent" />} actions={<Link to="/security/giao-hang" className="text-sm">Mở Giao hàng →</Link>}>
        {!loaded ? <Skeleton lines={3} />
          : requested.length ? requested.slice(0, 5).map(p => <div key={p.id} className="list-row">
            <div className="flex-1">
              <div className="font-semibold">{p.residentName}</div>
              <div className="text-xs text-muted">Căn {p.apartmentCode}</div>
            </div>
            <Badge tone="warning">{p.quantity} kiện</Badge>
          </div>)
          : <EmptyState icon={<PackageCheck className="w-5 h-5" />} title="Không có cư dân đang chờ" description="Khi cư dân bấm xác nhận xuống lấy hàng, tên sẽ hiện ở đây." />}
      </Panel>
    </div>
  </div>;
}
