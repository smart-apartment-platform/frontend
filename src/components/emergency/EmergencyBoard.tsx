import { useCallback, useEffect, useState } from 'react';
import { Siren } from 'lucide-react';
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

  return <section className="glass-panel" style={{ padding: '1.25rem', display: 'grid', gap: '1rem' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem' }}><Siren className="w-4 h-4" style={{ color: 'var(--danger-color)' }} /> Ca khẩn cấp</h2>
      <select aria-label="Lọc trạng thái" className="form-input" style={{ width: 180, marginLeft: 'auto' }} value={status} onChange={e => { setStatus(e.target.value as EmergencyStatus | ''); setPage(0); }}>
        {FILTERS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
      </select>
    </div>
    {error && <div role="alert" style={{ color: 'var(--danger-color)' }}>{error}</div>}
    <div className="table-container">
      <table>
        <thead><tr><th>Lúc báo</th><th>Loại</th><th>Vị trí</th><th>Người báo</th><th>Trạng thái</th><th>Phản hồi</th><th>Xử lý</th><th>Ghi chú</th></tr></thead>
        <tbody>
          {data?.items.map(e => <tr key={e.id}>
            <td>{new Date(e.createdAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</td>
            <td><b style={{ color: e.type === 'FIRE' || e.type === 'GAS_LEAK' ? 'var(--danger-color)' : undefined }}>{typeLabel(e.type)}</b></td>
            <td>{locationText(e)}</td>
            <td>{e.reporterName}{e.reporterPhone && <small style={{ display: 'block', color: 'var(--text-muted)' }}>{e.reporterPhone}</small>}</td>
            <td>{statusLabel(e.status)}</td>
            <td>{durationText(e.responseSeconds)}</td>
            <td>{durationText(e.handleSeconds)}</td>
            <td>{[e.note, e.resolutionNote].filter(Boolean).join(' — ') || '—'}</td>
          </tr>)}
          {data && data.items.length === 0 && <tr><td colSpan={8} style={{ color: 'var(--text-muted)' }}>Chưa có ca khẩn cấp nào.</td></tr>}
        </tbody>
      </table>
    </div>
    {data && data.pages > 1 && <div style={{ display: 'flex', gap: '.5rem', justifyContent: 'flex-end', alignItems: 'center' }}>
      <button className="btn btn-secondary" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Trước</button>
      <span style={{ fontSize: '.85rem' }}>Trang {page + 1}/{data.pages}</span>
      <button className="btn btn-secondary" disabled={page + 1 >= data.pages} onClick={() => setPage(p => p + 1)}>Sau</button>
    </div>}
  </section>;
}
