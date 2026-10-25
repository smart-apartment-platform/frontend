import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Siren } from 'lucide-react';
import { Alert, EmptyState, LoadingState, Panel } from '../ui';
import { emergencyApi, type EmergencyPage, type EmergencyStatus } from '../../api/emergency';
import { ApiError } from '../../api/client';
import { durationText, locationText, statusLabel, typeLabel } from './emergencyText';

const FILTERS: Array<{ value: EmergencyStatus | ''; label: string }> = [
  { value: '', label: 'Tất cả' }, { value: 'NEW', label: 'Chờ tiếp nhận' }, { value: 'ACKNOWLEDGED', label: 'Đang xử lý' },
  { value: 'RESOLVED', label: 'Đã xử lý' }, { value: 'CANCELLED', label: 'Đã hủy' },
];

/**
 * Lịch sử ca khẩn cấp, dùng chung cho bảo vệ và quản lý. Chỉ đọc: thao tác tiếp nhận/đóng ca
 * nằm ở banner toàn cục để bảo vệ không phải tìm trong bảng lúc gấp.
 */
export function EmergencyBoard({ refreshKey = 0 }: { refreshKey?: number }) {
  const [status, setStatus] = useState<EmergencyStatus | ''>('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<EmergencyPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setData(await emergencyApi.history(status, page)); setError(null); }
    catch (err) { setError(err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.'); }
  }, [status, page]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 10_000);
    return () => window.clearInterval(timer);
  }, [load, refreshKey]);

  const loc = <select aria-label="Lọc trạng thái" className="form-input compact" value={status} onChange={e => { setStatus(e.target.value as EmergencyStatus | ''); setPage(0); }}>
    {FILTERS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
  </select>;

  return <Panel title="Ca khẩn cấp" icon={<Siren className="w-4 h-4 text-danger" />} actions={loc}>
    <div className="stack">
      {error && <Alert tone="danger" title="Không tải được lịch sử khẩn cấp" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>{error}</Alert>}
      {!data ? !error && <LoadingState />
        : data.items.length === 0 ? <EmptyState icon={<ShieldCheck className="w-5 h-5" />} title="Chưa có ca khẩn cấp nào" description={status ? 'Thử chọn “Tất cả” ở bộ lọc trạng thái.' : 'Khi cư dân bấm SOS, ca sẽ hiện ở đây kèm thời gian phản hồi.'} />
        : <div className="table-container">
          <table>
            <thead><tr><th>Lúc báo</th><th>Loại</th><th>Vị trí</th><th>Người báo</th><th>Trạng thái</th><th>Phản hồi</th><th>Xử lý</th><th>Ghi chú</th></tr></thead>
            <tbody>
              {data.items.map(e => <tr key={e.id}>
                <td>{new Date(e.createdAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td><b className={e.type === 'FIRE' || e.type === 'GAS_LEAK' ? 'text-danger' : undefined}>{typeLabel(e.type)}</b></td>
                <td>{locationText(e)}</td>
                <td>{e.reporterName}{e.reporterPhone && <span className="cell-sub">{e.reporterPhone}</span>}</td>
                <td>{statusLabel(e.status)}</td>
                <td className="tabular">{durationText(e.responseSeconds)}</td>
                <td className="tabular">{durationText(e.handleSeconds)}</td>
                <td>{[e.note, e.resolutionNote].filter(Boolean).join(' — ') || '—'}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
      {data && data.pages > 1 && <div className="row justify-end">
        <button className="btn btn-secondary" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Trước</button>
        <span className="text-sm tabular">Trang {page + 1}/{data.pages}</span>
        <button className="btn btn-secondary" disabled={page + 1 >= data.pages} onClick={() => setPage(p => p + 1)}>Sau</button>
      </div>}
    </div>
  </Panel>;
}
