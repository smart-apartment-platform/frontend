import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Package, Search } from 'lucide-react';
import { parcelsApi, type Parcel, type ParcelStatus } from '../api/parcels';
import type { Trang } from '../api/trang';
import { ApiError } from '../api/client';

const STATUS_TEXT: Record<ParcelStatus, { text: string; className: string }> = {
  WAITING: { text: 'Đang giữ', className: 'badge badge-warning' },
  REQUESTED: { text: 'Cư dân chờ lấy', className: 'badge badge-warning' },
  PICKED_UP: { text: 'Đã giao', className: 'badge badge-success' },
  CANCELLED: { text: 'Đã hủy', className: 'badge badge-danger' },
};
const PAGE_SIZE = 20;

function timeText(value: string | null) { return value ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—'; }

/** Admin / quản lý xem đơn hàng bảo vệ nhận hộ — chỉ xem (spec 2026-10-04 mục 6.3). */
export function ParcelsPage() {
  const [status, setStatus] = useState<'' | ParcelStatus>('');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Trang<Parcel> | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { const t = window.setTimeout(() => { setDebounced(query); setPage(0); }, 300); return () => window.clearTimeout(t); }, [query]);

  useEffect(() => {
    let alive = true;
    parcelsApi.list({ status: status ? [status] : undefined, query: debounced }, page, PAGE_SIZE)
      .then(d => { if (alive) { setData(d); setError(''); } })
      .catch(err => { if (alive) setError(err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.'); });
    return () => { alive = false; };
  }, [status, debounced, page]);

  const pages = Math.max(1, data?.pages ?? 1);

  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
    <div>
      <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '.25rem' }}>Đơn hàng</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Hàng shipper gửi bảo vệ nhận hộ. Bảo vệ ghi nhận và giao tại tab Giao hàng; cư dân xác nhận lấy trên app.</p>
    </div>
    <section className="glass-panel" style={{ padding: '1.25rem' }}>
      <div className="filter-bar solid-panel" style={{ marginBottom: '1rem' }}>
        <div className="filter-group" style={{ flex: 1 }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}><Search className="w-4 h-4" style={{ position: 'absolute', left: '.75rem', top: '.75rem', color: 'var(--text-muted)' }} /><input className="form-input" style={{ paddingLeft: '2.25rem' }} value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm căn hộ hoặc tên người nhận" aria-label="Tìm đơn hàng" /></div>
          <select className="form-input" style={{ minWidth: 170 }} value={status} onChange={e => { setStatus(e.target.value as '' | ParcelStatus); setPage(0); }} aria-label="Lọc trạng thái">
            <option value="">Tất cả trạng thái</option>
            {(Object.keys(STATUS_TEXT) as ParcelStatus[]).map(s => <option key={s} value={s}>{STATUS_TEXT[s].text}</option>)}
          </select>
        </div>
        <span style={{ color: 'var(--text-muted)', fontSize: '.8rem', display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}><Package className="w-4 h-4" /> {data?.total ?? 0} đơn</span>
      </div>
      {error && <p role="alert" style={{ color: 'var(--danger-color)' }}>{error}</p>}
      {data && data.items.length ? <div className="table-container"><table>
        <thead><tr><th>Người nhận</th><th>Căn hộ</th><th>Số kiện</th><th>Ghi chú</th><th>Bảo vệ nhận</th><th>Giao / hủy</th><th>Trạng thái</th></tr></thead>
        <tbody>{data.items.map(p => <tr key={p.id}>
          <td><b>{p.residentName}</b></td><td>{p.apartmentCode}</td><td>{p.quantity}</td><td>{p.note ?? '—'}</td>
          <td>{timeText(p.receivedAt)}</td><td>{timeText(p.closedAt)}</td>
          <td><span className={STATUS_TEXT[p.status].className}>{STATUS_TEXT[p.status].text}</span></td>
        </tr>)}</tbody>
      </table></div> : <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem' }}>{data ? 'Không có đơn phù hợp.' : 'Đang tải…'}</p>}
      {pages > 1 && <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '.5rem', marginTop: '1rem' }}>
        <button className="btn btn-secondary" disabled={page === 0} onClick={() => setPage(p => p - 1)} aria-label="Trang trước"><ChevronLeft className="w-4 h-4" /></button>
        <span style={{ fontSize: '.85rem' }}>Trang {page + 1}/{pages}</span>
        <button className="btn btn-secondary" disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)} aria-label="Trang sau"><ChevronRight className="w-4 h-4" /></button>
      </div>}
    </section>
  </div>;
}
