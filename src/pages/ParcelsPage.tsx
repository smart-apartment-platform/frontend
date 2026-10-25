import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { parcelsApi, type Parcel, type ParcelStatus } from '../api/parcels';
import type { Trang } from '../api/trang';
import { ApiError } from '../api/client';
import { Alert, Badge, EmptyState, LoadingState, PageHeader, SearchBox, type Tone } from '../components/ui';
import '../styles/van-hanh.css';

const STATUS_TEXT: Record<ParcelStatus, { text: string; tone: Tone }> = {
  WAITING: { text: 'Đang giữ', tone: 'warning' },
  REQUESTED: { text: 'Cư dân chờ lấy', tone: 'primary' },
  PICKED_UP: { text: 'Đã giao', tone: 'success' },
  CANCELLED: { text: 'Đã hủy', tone: 'neutral' },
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
  // Tăng để bấm "Thử lại" chạy lại effect tải dữ liệu với cùng bộ lọc.
  const [reload, setReload] = useState(0);

  useEffect(() => { const t = window.setTimeout(() => { setDebounced(query); setPage(0); }, 300); return () => window.clearTimeout(t); }, [query]);

  useEffect(() => {
    let alive = true;
    parcelsApi.list({ status: status ? [status] : undefined, query: debounced }, page, PAGE_SIZE)
      .then(d => { if (alive) { setData(d); setError(''); } })
      .catch(err => { if (alive) setError(err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.'); });
    return () => { alive = false; };
  }, [status, debounced, page, reload]);

  const pages = Math.max(1, data?.pages ?? 1);
  const coLoc = !!(status || debounced);

  return <div className="fade-in ops-page">
    <PageHeader
      title="Đơn hàng"
      subtitle="Hàng shipper gửi bảo vệ nhận hộ. Bảo vệ ghi nhận và giao tại tab Giao hàng; cư dân xác nhận lấy trên app."
    />
    <div className="stack">
      {error && (
        <Alert tone="danger" title="Không tải được danh sách đơn hàng"
          action={<button className="btn btn-secondary btn-sm" onClick={() => setReload(n => n + 1)}>Thử lại</button>}>
          {error}
        </Alert>
      )}

      <div>
        <div className="toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Tìm căn hộ hoặc tên người nhận" label="Tìm đơn hàng" />
          <select className="form-input compact" value={status} onChange={e => { setStatus(e.target.value as '' | ParcelStatus); setPage(0); }} aria-label="Lọc trạng thái">
            <option value="">Tất cả trạng thái</option>
            {(Object.keys(STATUS_TEXT) as ParcelStatus[]).map(s => <option key={s} value={s}>{STATUS_TEXT[s].text}</option>)}
          </select>
          <span className="ml-auto text-xs text-muted row gap-1"><Package className="w-4 h-4" /> {data?.total ?? 0} đơn</span>
        </div>

        {!data ? (!error && <div className="panel"><LoadingState /></div>)
          : data.items.length ? <div className="table-container panel ops-table"><table>
            <thead><tr><th>Người nhận</th><th>Căn hộ</th><th className="text-right">Số kiện</th><th>Ghi chú</th><th>Bảo vệ nhận</th><th>Giao / hủy</th><th>Trạng thái</th></tr></thead>
            <tbody>{data.items.map(p => <tr key={p.id}>
              <td className="font-semibold">{p.residentName}</td><td>{p.apartmentCode}</td><td className="text-right tabular">{p.quantity}</td><td>{p.note ?? '—'}</td>
              <td className="tabular">{timeText(p.receivedAt)}</td><td className="tabular">{timeText(p.closedAt)}</td>
              <td><Badge tone={STATUS_TEXT[p.status].tone}>{STATUS_TEXT[p.status].text}</Badge></td>
            </tr>)}</tbody>
          </table></div>
          : <div className="panel"><EmptyState icon={<Package className="w-6 h-6" />}
              title={coLoc ? 'Không có đơn phù hợp' : 'Chưa có đơn hàng nào'}
              description={coLoc ? 'Thử đổi từ khóa hoặc bộ lọc trạng thái.' : 'Khi bảo vệ ghi nhận hàng shipper gửi, đơn sẽ hiện ở đây.'} /></div>}

        {pages > 1 && <div className="row justify-end mt-2">
          <button className="btn btn-secondary btn-sm" disabled={page === 0} onClick={() => setPage(p => p - 1)} aria-label="Trang trước"><ChevronLeft className="w-4 h-4" /></button>
          <span className="text-sm tabular">Trang {page + 1}/{pages}</span>
          <button className="btn btn-secondary btn-sm" disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)} aria-label="Trang sau"><ChevronRight className="w-4 h-4" /></button>
        </div>}
      </div>
    </div>
  </div>;
}
