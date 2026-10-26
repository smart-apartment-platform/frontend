import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, ScrollText, SearchX } from 'lucide-react';
import { auditApi, type AuditEntry, type AuditFilter, type AuditPage } from '../api/audit';
import { ApiError } from '../api/client';
import { Alert, Badge, EmptyState, PageHeader, Panel, SearchBox, Skeleton } from '../components/ui';
import '../styles/quan-tri.css';

const PAGE_SIZE = 50;

/** `datetime-local` (giờ máy) → ISO; rỗng → undefined. */
const toIso = (v: string) => (v ? new Date(v).toISOString() : undefined);

const thoiGian = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

function KetQua({ status }: { status: number }) {
  const tone = status < 400 ? 'success' : status === 401 || status === 403 || status === 423 ? 'warning' : 'danger';
  return <Badge tone={tone}>{status < 400 ? 'Thành công' : 'Lỗi'} · {status}</Badge>;
}

/** Nhật ký thao tác (ADMIN): mọi thao tác ghi và truy cập nhạy cảm đi qua gateway. */
export function AuditLogPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [username, setUsername] = useState('');
  const [action, setAction] = useState('');
  const [status, setStatus] = useState<'' | 'success' | 'error'>('');
  const [q, setQ] = useState('');
  // Ô gõ chữ đợi người dùng ngừng gõ mới gọi API.
  const [goTre, setGoTre] = useState({ username: '', q: '' });
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AuditPage | null>(null);
  const [actions, setActions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loi, setLoi] = useState('');
  const [lanTai, setLanTai] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setGoTre({ username: username.trim(), q: q.trim() }), 400);
    return () => clearTimeout(t);
  }, [username, q]);

  useEffect(() => { auditApi.actions().then(setActions).catch(() => setActions([])); }, []);

  // Đổi bộ lọc thì về trang đầu.
  useEffect(() => { setPage(0); }, [from, to, action, status, goTre.username, goTre.q]);

  useEffect(() => {
    let huy = false;
    const filter: AuditFilter = {
      from: toIso(from), to: toIso(to), username: goTre.username || undefined,
      action: action || undefined, status: status || undefined, q: goTre.q || undefined,
    };
    setLoading(true);
    setLoi('');
    auditApi.list(filter, page, PAGE_SIZE)
      .then(d => { if (!huy) setData(d); })
      .catch((err: unknown) => { if (!huy) setLoi(err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.'); })
      .finally(() => { if (!huy) setLoading(false); });
    return () => { huy = true; };
  }, [from, to, action, status, goTre.username, goTre.q, page, lanTai]);

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const dangLoc = !!(from || to || username || action || status || q);
  const xoaLoc = () => { setFrom(''); setTo(''); setUsername(''); setAction(''); setStatus(''); setQ(''); };

  const dong = (e: AuditEntry, i: number) => (
    <tr key={e.id ?? `${e.at}-${i}`}>
      <td className="text-sm tabular nowrap">{thoiGian(e.at)}</td>
      <td>
        <div className="font-semibold text-sm">{e.username ?? <span className="text-muted">—</span>}</div>
        {e.roles && e.roles.length > 0 && <span className="cell-sub">{e.roles.join(', ')}</span>}
      </td>
      <td className="text-sm">{e.action}</td>
      <td>
        <span className="mono text-xs" title={e.path}><b>{e.method}</b> {e.path}</span>
      </td>
      <td><KetQua status={e.status} /></td>
      <td className="text-sm tabular text-secondary nowrap">{e.durationMs} ms</td>
      <td className="text-sm mono text-secondary" title={e.userAgent ?? undefined}>{e.ip ?? '—'}</td>
    </tr>
  );

  return (
    <div className="fade-in stack-lg quan-tri-page">
      <PageHeader
        title="Nhật ký thao tác"
        subtitle="Các thao tác thay đổi dữ liệu, đăng nhập và truy cập dữ liệu nhạy cảm — lưu 180 ngày"
        icon={<ScrollText className="w-5 h-5" />}
        actions={
          <button className="btn btn-secondary btn-sm" onClick={() => setLanTai(n => n + 1)} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới
          </button>
        }
      />

      {loi && (
        <Alert tone="danger" title="Không tải được nhật ký"
          action={<button className="btn btn-secondary btn-sm" onClick={() => setLanTai(n => n + 1)}>Thử lại</button>}>
          {loi}
        </Alert>
      )}

      <Panel flush
        footer={<>
          <span className="text-xs text-muted mr-auto">
            {total > 0 ? <>Hiển thị <b className="text-secondary">{page * PAGE_SIZE + 1}–{Math.min(total, (page + 1) * PAGE_SIZE)}</b> / <b className="text-secondary">{total}</b> bản ghi</> : '0 bản ghi'}
          </span>
          {pages > 1 && <div className="row gap-2">
            <button className="btn btn-secondary btn-sm" disabled={page === 0 || loading} onClick={() => setPage(p => p - 1)} aria-label="Trang trước"><ChevronLeft className="w-4 h-4" /></button>
            <span className="text-sm tabular">Trang {page + 1}/{pages}</span>
            <button className="btn btn-secondary btn-sm" disabled={page + 1 >= pages || loading} onClick={() => setPage(p => p + 1)} aria-label="Trang sau"><ChevronRight className="w-4 h-4" /></button>
          </div>}
        </>}>
        <div className="panel-body">
          <div className="toolbar m-0">
            <SearchBox value={q} onChange={setQ} placeholder="Tìm theo đường dẫn, IP, hành động…" label="Tìm trong nhật ký" />
            <input className="form-input compact" value={username} onChange={e => setUsername(e.target.value)}
              placeholder="Tên đăng nhập" aria-label="Lọc theo người dùng" autoCapitalize="none" spellCheck={false} style={{ maxWidth: 170 }} />
            <select className="form-input compact" value={action} onChange={e => setAction(e.target.value)} aria-label="Lọc theo hành động">
              <option value="">Tất cả hành động</option>
              {actions.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <select className="form-input compact" value={status} onChange={e => setStatus(e.target.value as typeof status)} aria-label="Lọc theo kết quả">
              <option value="">Mọi kết quả</option>
              <option value="success">Thành công</option>
              <option value="error">Lỗi</option>
            </select>
            <label className="row gap-1 text-sm text-secondary nowrap">
              Từ <input type="datetime-local" className="form-input compact" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} aria-label="Từ thời điểm" />
            </label>
            <label className="row gap-1 text-sm text-secondary nowrap">
              Đến <input type="datetime-local" className="form-input compact" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} aria-label="Đến thời điểm" />
            </label>
            {dangLoc && <button className="btn btn-secondary btn-sm" onClick={xoaLoc}>Xóa bộ lọc</button>}
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Người dùng</th>
                <th>Hành động</th>
                <th>Yêu cầu</th>
                <th>Kết quả</th>
                <th>Thời lượng</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {loading && !data
                ? Array.from({ length: 6 }, (_, i) => <tr key={i}><td colSpan={7}><Skeleton lines={1} /></td></tr>)
                : data && data.items.length > 0
                  ? data.items.map(dong)
                  : !loi && (
                    <tr><td colSpan={7}>
                      <EmptyState icon={<SearchX className="w-5 h-5" />}
                        title={dangLoc ? 'Không có bản ghi nào khớp bộ lọc' : 'Chưa có bản ghi nào'}
                        description={dangLoc ? 'Thử nới khoảng thời gian hoặc bỏ bớt điều kiện lọc.' : undefined}
                        action={dangLoc ? <button className="btn btn-secondary btn-sm" onClick={xoaLoc}>Xóa bộ lọc</button> : undefined} />
                    </td></tr>
                  )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
