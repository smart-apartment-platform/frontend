import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Loader2, Play, RefreshCw } from 'lucide-react';
import { ApiError } from '../api/client';
import { invoicesApi, type AutoGenerateRun } from '../api/invoices';
import { Alert, Badge, EmptyState, Panel, Skeleton, useConfirm, useToast } from '../components/ui';
import { doiLoi, formatPeriod } from './billingShared';

const kyHienTai = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const gio = (iso: string | null) => (iso ? new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—');

/**
 * Khối "Tạo hóa đơn tự động": các lần chạy gần nhất của job đầu tháng và nút chạy tay cho kỳ
 * hiện tại. Backend chống chạy hai lần theo kỳ (UNIQUE period) nên kỳ đã chạy trả 409.
 */
export function BillingAutoRunPanel({ onRan }: { onRan: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [runs, setRuns] = useState<AutoGenerateRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [loi, setLoi] = useState('');
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setLoi('');
    try { setRuns(await invoicesApi.autoRuns()); }
    catch (e) { setLoi(doiLoi(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const ky = kyHienTai();
  const daChayKyNay = runs.some(r => r.period === ky);

  const chayNgay = async () => {
    const ok = await confirm({
      title: `Tạo hóa đơn kỳ ${formatPeriod(ky)} ngay?`,
      message: 'Tạo hóa đơn phí cho mọi căn chưa có hóa đơn kỳ này. Căn đã có hóa đơn sẽ được bỏ qua.',
      confirmText: 'Chạy ngay', tone: 'primary',
    });
    if (!ok) return;
    setRunning(true);
    try {
      const r = await invoicesApi.runAutoNow();
      if (r.error) toast.error(`Chạy kỳ ${formatPeriod(r.period)} gặp lỗi: ${r.error}`);
      else toast.success(`Đã tạo ${r.createdCount ?? 0} hóa đơn kỳ ${formatPeriod(r.period)}, bỏ qua ${r.skippedCount ?? 0} căn.`);
      onRan();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) toast.warning(`Kỳ ${formatPeriod(ky)} đã tạo hóa đơn tự động rồi.`);
      else toast.error(doiLoi(e));
    } finally {
      setRunning(false);
      void load();
    }
  };

  const trangThai = (r: AutoGenerateRun) => {
    if (r.error) return <Badge tone="danger">Lỗi</Badge>;
    if (!r.finishedAt) return <Badge tone="warning">Đang chạy</Badge>;
    return <Badge tone="success">Xong</Badge>;
  };

  return (
    <Panel title="Tạo hóa đơn tự động" icon={<CalendarClock className="w-4 h-4" />} flush
      actions={<>
        <button className="btn-icon" onClick={() => void load()} disabled={loading} aria-label="Tải lại lần chạy" title="Tải lại">
          <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} />
        </button>
        <button className="btn btn-secondary btn-sm" onClick={() => void chayNgay()} disabled={running}
          title={daChayKyNay ? `Kỳ ${formatPeriod(ky)} đã chạy` : undefined}>
          {running ? <Loader2 className="w-4 h-4 spin" /> : <Play className="w-4 h-4" />} Chạy ngay kỳ này
        </button>
      </>}>
      {loi && <div className="panel-body"><Alert tone="danger" title="Không tải được lịch sử chạy">{loi}</Alert></div>}
      {loading && !runs.length ? <div className="panel-body"><Skeleton lines={3} /></div>
        : !runs.length ? (!loi && <EmptyState icon={<CalendarClock className="w-6 h-6" />} title="Chưa có lần chạy nào"
            description="Hệ thống tự tạo hóa đơn vào đầu mỗi tháng; có thể bấm “Chạy ngay kỳ này”." />)
        : (
          <div className="table-container ops-table compact-table">
            <table>
              <thead>
                <tr><th>Kỳ</th><th>Lúc chạy</th><th className="text-right">Tạo</th><th className="text-right">Bỏ qua</th><th>Kiểu</th><th>Kết quả</th></tr>
              </thead>
              <tbody>
                {runs.map(r => (
                  <tr key={r.period}>
                    <td className="tabular font-semibold">{formatPeriod(r.period)}</td>
                    <td className="tabular nowrap">{gio(r.startedAt)}</td>
                    <td className="text-right tabular">{r.createdCount ?? '—'}</td>
                    <td className="text-right tabular">{r.skippedCount ?? '—'}</td>
                    <td><Badge tone="neutral">{r.trigger === 'MANUAL' ? 'Thủ công' : 'Tự động'}</Badge></td>
                    <td>{trangThai(r)}{r.error && <span className="cell-sub">{r.error}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </Panel>
  );
}
