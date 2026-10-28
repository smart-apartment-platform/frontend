import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bot, ChevronLeft, ChevronRight, MessageSquare, RefreshCw, SearchX, ThumbsDown, ThumbsUp } from 'lucide-react';
import {
  agentAdminApi, type AgentConversation, type AgentConversationDetail, type AgentConversationPage, type AgentToolCall,
} from '../api/agentAdmin';
import { Alert, Badge, EmptyState, LoadingState, Modal, PageHeader, Panel, Skeleton } from '../components/ui';
import { loiAgent as doiLoi } from '../api/agent';
import '../styles/quan-tri.css';

const PAGE_SIZE = 20;
const VAI_TRO = ['ADMIN', 'MANAGER', 'SECURITY', 'RESIDENT'];

const thoiGian = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** `date` (yyyy-mm-dd) → đầu ngày / cuối ngày theo giờ Việt Nam (+07:00); rỗng → undefined. */
const dauNgay = (v: string) => (v ? `${v}T00:00:00+07:00` : undefined);
const cuoiNgay = (v: string) => (v ? `${v}T23:59:59.999+07:00` : undefined);

const TOOL_TONE = { OK: 'success', LOI: 'danger', TU_CHOI: 'warning' } as const;
const TOOL_NHAN = { OK: 'Thành công', LOI: 'Lỗi', TU_CHOI: 'Từ chối' } as const;

function ToolCall({ t }: { t: AgentToolCall }) {
  return (
    <li className="row gap-2 text-xs" style={{ flexWrap: 'wrap' }}>
      <span className="mono font-semibold">{t.name}</span>
      <Badge tone={TOOL_TONE[t.status] ?? 'neutral'}>{TOOL_NHAN[t.status] ?? t.status}</Badge>
      <span className="text-muted tabular">{t.ms} ms</span>
      {t.resultSummary && <span className="text-secondary">{t.resultSummary}</span>}
    </li>
  );
}

function ChiTiet({ id, onClose }: { id: string; onClose: () => void }) {
  const [d, setD] = useState<AgentConversationDetail | null>(null);
  const [loi, setLoi] = useState('');

  useEffect(() => {
    let huy = false;
    agentAdminApi.conversation(id)
      .then(r => { if (!huy) setD(r); })
      .catch((err: unknown) => { if (!huy) setLoi(doiLoi(err)); });
    return () => { huy = true; };
  }, [id]);

  return (
    <Modal title={d ? d.conversation.title || 'Hội thoại' : 'Hội thoại'} icon={<MessageSquare className="w-5 h-5" />}
      onClose={onClose} width={760}
      footer={<button className="btn btn-secondary btn-sm" onClick={onClose}>Đóng</button>}>
      {loi && <Alert tone="danger">{loi}</Alert>}
      {!d && !loi && <LoadingState />}
      {d && (
        <div className="stack">
          <div className="text-sm text-secondary">
            {d.conversation.username} · {d.conversation.roles.join(', ')} · {d.conversation.messageCount} tin nhắn
          </div>
          {d.messages.map(m => (
            <div key={m.id} className="panel panel-body stack">
              <div className="row gap-2">
                <Badge tone={m.role === 'USER' ? 'primary' : 'neutral'}>{m.role === 'USER' ? 'Người dùng' : 'Trợ lý'}</Badge>
                <span className="text-xs text-muted tabular">{thoiGian(m.at)}</span>
                {m.refused && <Badge tone="danger">Bị từ chối</Badge>}
              </div>
              <div className="text-sm" style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
              {m.refused && <div className="text-xs text-danger">Lý do: {m.refused}</div>}
              {m.toolCalls && m.toolCalls.length > 0 && (
                <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-label="Công cụ đã gọi">
                  {m.toolCalls.map((t, i) => <ToolCall key={i} t={t} />)}
                </ul>
              )}
              {m.cards && m.cards.length > 0 && m.cards.map(c => (
                <div key={c.actionId} className="text-xs panel panel-body">
                  <div className="font-semibold">Thẻ xác nhận: {c.tieuDe}</div>
                  {c.dongMoTa.map((l, i) => <div key={i} className="text-secondary">{l}</div>)}
                  <div className="text-muted">Hết hạn: {thoiGian(c.hetHanLuc)}</div>
                </div>
              ))}
              {m.role === 'ASSISTANT' && m.feedback && (
                <div className="row gap-2 text-sm" style={{ flexWrap: 'wrap' }}>
                  <Badge tone={m.feedback === 'UP' ? 'success' : 'danger'}>
                    {m.feedback === 'UP' ? <ThumbsUp className="w-3 h-3" aria-hidden /> : <ThumbsDown className="w-3 h-3" aria-hidden />}
                    {' '}{m.feedback === 'UP' ? 'Hữu ích' : 'Chưa tốt'}
                  </Badge>
                  {m.feedbackComment && <span className="text-secondary">“{m.feedbackComment}”</span>}
                </div>
              )}
              {m.role === 'ASSISTANT' && (m.model || m.tokensIn != null || m.tokensOut != null) && (
                <div className="text-xs text-muted tabular">
                  {m.model ?? '—'} · {m.tokensIn ?? 0} token vào / {m.tokensOut ?? 0} token ra
                  {m.latencyMs != null && ` · ${m.latencyMs} ms`}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

/** Lịch sử trò chuyện với trợ lý AI của mọi người dùng (ADMIN, chỉ xem). */
export function AgentHistoryPage() {
  const [role, setRole] = useState('');
  const [refused, setRefused] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AgentConversationPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loi, setLoi] = useState('');
  const [lanTai, setLanTai] = useState(0);
  const [params] = useSearchParams();
  const [xem, setXem] = useState<string | null>(params.get('open'));

  useEffect(() => {
    let huy = false;
    setLoading(true);
    setLoi('');
    agentAdminApi.conversations({
      role: role || undefined, refused, from: dauNgay(from), to: cuoiNgay(to), page, size: PAGE_SIZE,
    })
      .then(d => { if (!huy) setData(d); })
      .catch((err: unknown) => { if (!huy) setLoi(doiLoi(err)); })
      .finally(() => { if (!huy) setLoading(false); });
    return () => { huy = true; };
  }, [role, refused, from, to, page, lanTai]);

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const dangLoc = !!(role || refused || from || to);
  const xoaLoc = () => { setRole(''); setRefused(false); setFrom(''); setTo(''); setPage(0); };

  const dong = (c: AgentConversation) => (
    <tr key={c.id} className="clickable" onClick={() => setXem(c.id)}>
      <td className="text-sm font-semibold">{c.username}</td>
      <td className="text-sm">{c.roles.join(', ')}</td>
      <td className="text-sm truncate" style={{ maxWidth: 280 }}>{c.title || '—'}</td>
      <td className="text-sm tabular">{c.messageCount}</td>
      <td>{c.refusedCount > 0 ? <Badge tone="danger">{c.refusedCount}</Badge> : <span className="text-muted">0</span>}</td>
      <td className="text-sm tabular nowrap">{thoiGian(c.updatedAt)}</td>
      <td className="actions">
        <button className="btn btn-secondary btn-sm" aria-label={`Xem hội thoại ${c.title || c.username}`}
          onClick={e => { e.stopPropagation(); setXem(c.id); }}>Xem</button>
      </td>
    </tr>
  );

  return (
    <div className="fade-in stack-lg quan-tri-page">
      {xem && <ChiTiet id={xem} onClose={() => setXem(null)} />}

      <PageHeader
        title="Lịch sử trợ lý AI"
        subtitle="Các cuộc trò chuyện của người dùng với trợ lý AI"
        icon={<Bot className="w-5 h-5" />}
        actions={
          <button className="btn btn-secondary btn-sm" onClick={() => setLanTai(n => n + 1)} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới
          </button>
        }
      />

      {loi && (
        <Alert tone="danger" title="Không tải được lịch sử"
          action={<button className="btn btn-secondary btn-sm" onClick={() => setLanTai(n => n + 1)}>Thử lại</button>}>
          {loi}
        </Alert>
      )}

      <Panel flush
        footer={<>
          <span className="text-xs text-muted mr-auto">
            {total > 0 ? <>Hiển thị <b className="text-secondary">{page * PAGE_SIZE + 1}–{Math.min(total, (page + 1) * PAGE_SIZE)}</b> / <b className="text-secondary">{total}</b> hội thoại</> : '0 hội thoại'}
          </span>
          {pages > 1 && <div className="row gap-2">
            <button className="btn btn-secondary btn-sm" disabled={page === 0 || loading} onClick={() => setPage(p => p - 1)} aria-label="Trang trước"><ChevronLeft className="w-4 h-4" /></button>
            <span className="text-sm tabular">Trang {page + 1}/{pages}</span>
            <button className="btn btn-secondary btn-sm" disabled={page + 1 >= pages || loading} onClick={() => setPage(p => p + 1)} aria-label="Trang sau"><ChevronRight className="w-4 h-4" /></button>
          </div>}
        </>}>
        <div className="panel-body">
          <div className="toolbar m-0">
            <select className="form-input compact" value={role} onChange={e => { setRole(e.target.value); setPage(0); }} aria-label="Lọc theo vai trò">
              <option value="">Tất cả vai trò</option>
              {VAI_TRO.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <label className="row gap-1 text-sm text-secondary nowrap">
              <input type="checkbox" className="custom-checkbox" checked={refused} onChange={e => { setRefused(e.target.checked); setPage(0); }} />
              Chỉ bị từ chối
            </label>
            <label className="row gap-1 text-sm text-secondary nowrap">
              Từ <input type="date" className="form-input compact" value={from} max={to || undefined} onChange={e => { setFrom(e.target.value); setPage(0); }} aria-label="Từ ngày" />
            </label>
            <label className="row gap-1 text-sm text-secondary nowrap">
              Đến <input type="date" className="form-input compact" value={to} min={from || undefined} onChange={e => { setTo(e.target.value); setPage(0); }} aria-label="Đến ngày" />
            </label>
            {dangLoc && <button className="btn btn-secondary btn-sm" onClick={xoaLoc}>Xóa bộ lọc</button>}
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Người dùng</th><th>Vai trò</th><th>Tiêu đề</th><th>Số tin</th>
                <th>Bị từ chối</th><th>Cập nhật lúc</th><th className="actions">Thao tác</th>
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
                        title={dangLoc ? 'Không có hội thoại nào khớp bộ lọc' : 'Chưa có hội thoại nào'}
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
