import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Package, RefreshCw } from 'lucide-react';
import { parcelsApi, type Parcel } from '../api/parcels';
import { ApiError } from '../api/client';
import { startTicker } from '../components/emergency/pollTicker';
import { NAV_BADGES_REFRESH } from '../components/useNavBadges';
import { Alert, Badge, EmptyState, LoadingState, Panel, useToast } from '../components/ui';

function timeText(value: string) { return new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }); }

/**
 * Mục "Đơn hàng" của cư dân (spec 2026-10-04 mục 6.2). Backend chỉ trả đơn có người nhận là
 * chính tài khoản này; đơn CANCELLED (bảo vệ nhập nhầm) không hiện. Poll 10 giây để thấy đơn
 * mới và lúc bảo vệ bấm Đã giao mà không phải F5.
 */
export function ResidentParcelSection() {
  const [tab, setTab] = useState<'pending' | 'done'>('pending');
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [loadError, setLoadError] = useState('');
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const page = await parcelsApi.list({ status: ['WAITING', 'REQUESTED', 'PICKED_UP'] }, 0, 100);
      setParcels(page.items);
      setLoadError('');
    } catch (err) { setLoadError(err instanceof Error ? err.message : 'Không tải được đơn hàng.'); }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => { void load(); return startTicker(10000, () => void load()); }, [load]);

  async function requestPickup(p: Parcel) {
    setBusyId(p.id);
    try {
      await parcelsApi.requestPickup(p.id);
      window.dispatchEvent(new Event(NAV_BADGES_REFRESH));
      toast.success('Đã báo bảo vệ chuẩn bị hàng cho bạn.');
    } catch (err) {
      toast.error(err instanceof ApiError && err.status === 409 ? 'Đơn này đã được xử lý.' : err instanceof Error ? err.message : 'Không gửi được yêu cầu.');
    } finally { setBusyId(''); await load(); }
  }

  const pending = parcels.filter(p => p.status === 'WAITING' || p.status === 'REQUESTED');
  const done = parcels.filter(p => p.status === 'PICKED_UP')
    .sort((a, b) => (b.closedAt ?? b.receivedAt).localeCompare(a.closedAt ?? a.receivedAt));
  const list = tab === 'pending' ? pending : done;
  const pendingKien = pending.reduce((s, p) => s + p.quantity, 0);

  return <Panel title="Hàng gửi tại chốt bảo vệ" icon={<Package className="w-4 h-4 text-accent" />}
    footer={<p className="text-xs text-muted m-0 flex-1">Bấm “Xác nhận lấy hàng” khi bạn chuẩn bị xuống quầy — bảo vệ sẽ thấy và chuẩn bị sẵn hàng cho bạn.</p>}>
    <div className="tabs" role="tablist">
      <button role="tab" type="button" aria-selected={tab === 'pending'} className={`tab ${tab === 'pending' ? 'active' : ''}`} onClick={() => setTab('pending')}>Chưa nhận{pending.length ? ` (${pendingKien} kiện)` : ''}</button>
      <button role="tab" type="button" aria-selected={tab === 'done'} className={`tab ${tab === 'done' ? 'active' : ''}`} onClick={() => setTab('done')}>Đã nhận</button>
    </div>
    {loadError && <Alert tone="danger" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>{loadError}</Alert>}
    {!loaded ? <LoadingState label="Đang tải đơn hàng…" />
      : list.length === 0 ? (loadError ? null : <EmptyState icon={<Package className="w-5 h-5" />} title={tab === 'pending' ? 'Không có hàng nào đang chờ bạn' : 'Chưa có đơn nào đã nhận'} description={tab === 'pending' ? 'Khi bảo vệ nhận hàng giúp bạn, đơn sẽ hiện ở đây.' : undefined} />)
      : list.map(p => <div key={p.id} className="list-row flex-wrap">
          <div className="flex-1">
            <div className="font-semibold">{p.quantity} kiện hàng</div>
            <div className="text-xs text-muted">
              {p.status === 'PICKED_UP' ? `Đã nhận lúc ${timeText(p.closedAt ?? p.receivedAt)}` : `Bảo vệ nhận lúc ${timeText(p.receivedAt)}`}{p.note ? ` · ${p.note}` : ''}
            </div>
          </div>
          {p.status === 'WAITING' && <button className="btn btn-primary" disabled={busyId === p.id} onClick={() => void requestPickup(p)}><CheckCircle2 className="w-4 h-4" /> Xác nhận lấy hàng</button>}
          {p.status === 'REQUESTED' && <Badge tone="warning"><Clock className="w-3.5 h-3.5" />&nbsp;Đang chờ bảo vệ giao</Badge>}
          {p.status === 'PICKED_UP' && <Badge tone="success">Đã nhận</Badge>}
        </div>)}
  </Panel>;
}
