import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Package } from 'lucide-react';
import { parcelsApi, type Parcel } from '../api/parcels';
import { ApiError } from '../api/client';
import { startTicker } from '../components/emergency/pollTicker';
import { NAV_BADGES_REFRESH } from '../components/useNavBadges';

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
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const page = await parcelsApi.list({ status: ['WAITING', 'REQUESTED', 'PICKED_UP'] }, 0, 100);
      setParcels(page.items);
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Không tải được đơn hàng.'); }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => { void load(); return startTicker(10000, () => void load()); }, [load]);

  async function requestPickup(p: Parcel) {
    setBusyId(p.id); setMessage('');
    try {
      await parcelsApi.requestPickup(p.id);
      window.dispatchEvent(new Event(NAV_BADGES_REFRESH));
    } catch (err) {
      setMessage(err instanceof ApiError && err.status === 409 ? 'Đơn này đã được xử lý.' : err instanceof Error ? err.message : 'Không gửi được yêu cầu.');
    } finally { setBusyId(''); await load(); }
  }

  const pending = parcels.filter(p => p.status === 'WAITING' || p.status === 'REQUESTED');
  const done = parcels.filter(p => p.status === 'PICKED_UP')
    .sort((a, b) => (b.closedAt ?? b.receivedAt).localeCompare(a.closedAt ?? a.receivedAt));
  const list = tab === 'pending' ? pending : done;
  const pendingKien = pending.reduce((s, p) => s + p.quantity, 0);

  return <section className="glass-panel" style={{ padding: '1.25rem' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', margin: 0 }}><Package className="w-4 h-4" /> Hàng gửi tại chốt bảo vệ</h2>
      <div role="tablist" style={{ display: 'flex', gap: '.35rem' }}>
        <button role="tab" aria-selected={tab === 'pending'} className={`btn ${tab === 'pending' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('pending')}>Chưa nhận{pending.length ? ` (${pendingKien} kiện)` : ''}</button>
        <button role="tab" aria-selected={tab === 'done'} className={`btn ${tab === 'done' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('done')}>Đã nhận</button>
      </div>
    </div>
    {message && <p role="alert" style={{ color: 'var(--danger-color)' }}>{message}</p>}
    {!loaded ? <p style={{ color: 'var(--text-muted)' }}>Đang tải…</p>
      : list.length === 0 ? <p style={{ color: 'var(--text-muted)', padding: '1.5rem 0', textAlign: 'center' }}>{tab === 'pending' ? 'Không có hàng nào đang chờ bạn.' : 'Chưa có đơn nào đã nhận.'}</p>
      : list.map(p => <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '.9rem 0', borderTop: '1px solid var(--surface-border)', flexWrap: 'wrap' }}>
          <div>
            <b>{p.quantity} kiện hàng</b>
            <small style={{ display: 'block', color: 'var(--text-muted)' }}>
              {p.status === 'PICKED_UP' ? `Đã nhận lúc ${timeText(p.closedAt ?? p.receivedAt)}` : `Bảo vệ nhận lúc ${timeText(p.receivedAt)}`}{p.note ? ` · ${p.note}` : ''}
            </small>
          </div>
          {p.status === 'WAITING' && <button className="btn btn-primary" disabled={busyId === p.id} onClick={() => void requestPickup(p)}><CheckCircle2 className="w-4 h-4" /> Xác nhận lấy hàng</button>}
          {p.status === 'REQUESTED' && <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}><Clock className="w-4 h-4" /> Đang chờ bảo vệ giao</span>}
          {p.status === 'PICKED_UP' && <span className="badge badge-success">Đã nhận</span>}
        </div>)}
    <p style={{ color: 'var(--text-muted)', fontSize: '.8rem', marginTop: '.75rem' }}>Bấm “Xác nhận lấy hàng” khi bạn chuẩn bị xuống quầy — bảo vệ sẽ thấy và chuẩn bị sẵn hàng cho bạn.</p>
  </section>;
}
