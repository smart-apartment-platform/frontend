import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, MessageSquare, RefreshCw, Save, ThumbsDown, ThumbsUp } from 'lucide-react';
import {
  agentAdminApi, type AgentStats, type QuotaDefaults, type QuotaGroup, type QuotaValues,
} from '../api/agentAdmin';
import { loiAgent } from '../api/agent';
import { Alert, Badge, EmptyState, LoadingState, PageHeader, Panel, StatCard, useConfirm, useToast } from '../components/ui';
import '../styles/quan-tri.css';

const MAX_QUOTA = 1_000_000_000;
const NHOM: { key: QuotaGroup; label: string }[] = [{ key: 'RESIDENT', label: 'Cư dân' }, { key: 'STAFF', label: 'Nhân viên' }];
const O_SO: { key: keyof QuotaValues; label: string }[] = [
  { key: 'per5Min', label: 'Lượt / 5 phút' }, { key: 'dailyMessages', label: 'Tin / ngày' }, { key: 'dailyTokens', label: 'Token / ngày' },
];
const VAI_TRO: Record<string, string> = { ADMIN: 'Quản trị', MANAGER: 'Quản lý', SECURITY: 'Bảo vệ', RESIDENT: 'Cư dân' };

const so = (n: number) => n.toLocaleString('vi-VN');
const pct = (a: number, b: number) => (b > 0 ? `${(a / b * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%` : '0%');
const thoiGian = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const ngayVN = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
const lui = (n: number) => ngayVN(new Date(Date.now() - n * 86_400_000));

/** Biểu đồ cột lượt hỏi theo ngày, vẽ bằng SVG; phần từ chối chồng màu cảnh báo. */
function BieuDoNgay({ data }: { data: AgentStats['byDay'] }) {
  const W = 720, H = 180, PAD_B = 24, PAD_T = 8;
  const max = Math.max(1, ...data.map(d => d.turns));
  const slot = W / Math.max(1, data.length);
  const bw = Math.max(2, Math.min(40, slot * 0.7));
  const cao = (v: number) => (v / max) * (H - PAD_B - PAD_T);
  const buoc = Math.ceil(data.length / 10);
  const tong = data.reduce((a, d) => a + d.turns, 0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="bd-title bd-desc" style={{ width: '100%', height: 'auto', maxHeight: 220 }}>
      <title id="bd-title">Số lượt hỏi trợ lý AI theo ngày</title>
      <desc id="bd-desc">{`Tổng ${tong} lượt trong ${data.length} ngày. ` + data.map(d => `${d.date}: ${d.turns} lượt, ${d.refused} bị từ chối`).join('; ')}</desc>
      <line x1={0} x2={W} y1={H - PAD_B} y2={H - PAD_B} stroke="var(--surface-border)" />
      {data.map((d, i) => {
        const x = i * slot + (slot - bw) / 2;
        const h = cao(d.turns), hr = Math.min(h, cao(d.refused));
        return (
          <g key={d.date}>
            <title>{`${d.date}: ${d.turns} lượt, ${so(d.tokens)} token, ${d.refused} bị từ chối`}</title>
            <rect x={x} y={H - PAD_B - h} width={bw} height={Math.max(h, d.turns ? 1 : 0)} rx={2} fill="var(--primary-color)" />
            {hr > 0 && <rect x={x} y={H - PAD_B - hr} width={bw} height={hr} fill="var(--warning-color, #d97706)" />}
            {d.turns > 0 && <text x={x + bw / 2} y={H - PAD_B - h - 3} textAnchor="middle" fontSize={10} fill="var(--text-secondary)">{d.turns}</text>}
            {i % buoc === 0 && <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--text-muted)">{d.date.slice(8)}/{d.date.slice(5, 7)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

type Form = Record<QuotaGroup, Record<keyof QuotaValues, string>>;
const toForm = (q: QuotaDefaults): Form => Object.fromEntries(NHOM.map(g => [g.key, {
  per5Min: String(q[g.key].per5Min), dailyMessages: String(q[g.key].dailyMessages), dailyTokens: String(q[g.key].dailyTokens),
}])) as Form;
const hopLe = (v: string) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= MAX_QUOTA;

function HanMucMacDinh() {
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState<QuotaDefaults | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [loi, setLoi] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let huy = false;
    agentAdminApi.quotaDefaults()
      .then(r => { if (!huy) { setQ(r); setForm(toForm(r)); } })
      .catch((e: unknown) => { if (!huy) setLoi(loiAgent(e)); });
    return () => { huy = true; };
  }, []);

  const doi = (g: QuotaGroup) => !!q && !!form && O_SO.some(o => form[g][o.key] !== String(q[g][o.key]));
  const nhomDoi = NHOM.filter(g => doi(g.key));
  const sai = form ? NHOM.some(g => O_SO.some(o => !hopLe(form[g.key][o.key]))) : false;

  const luu = async () => {
    if (!form || sai || nhomDoi.length === 0) return;
    if (!(await confirm({ title: 'Lưu hạn mức mặc định?', message: 'Áp dụng cho mọi tài khoản chưa có hạn mức riêng (có hiệu lực trong vòng vài chục giây).', confirmText: 'Lưu' }))) return;
    setSaving(true);
    try {
      const body = Object.fromEntries(nhomDoi.map(g => [g.key, {
        per5Min: Number(form[g.key].per5Min), dailyMessages: Number(form[g.key].dailyMessages), dailyTokens: Number(form[g.key].dailyTokens),
      }])) as Partial<Record<QuotaGroup, QuotaValues>>;
      const r = await agentAdminApi.saveQuotaDefaults(body);
      setQ(r); setForm(toForm(r));
      toast.success('Đã lưu hạn mức mặc định');
    } catch (e) { toast.error(loiAgent(e)); }
    finally { setSaving(false); }
  };

  return (
    <Panel title="Hạn mức mặc định" footer={form && <>
      <span className="text-xs text-muted mr-auto">Giá trị từ 1 đến {so(MAX_QUOTA)}. Hạn mức riêng của từng tài khoản (nếu có) vẫn được ưu tiên.</span>
      <button className="btn btn-primary btn-sm" onClick={() => void luu()} disabled={sai || saving || nhomDoi.length === 0}><Save className="w-4 h-4" /> {saving ? 'Đang lưu…' : 'Lưu'}</button>
    </>}>
      <div className="panel-body stack">
        {loi && <Alert tone="danger">{loi}</Alert>}
        {!form && !loi && <LoadingState />}
        {form && q && NHOM.map(g => (
          <fieldset key={g.key} className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="row gap-2 text-sm font-semibold">
              {g.label}
              <Badge tone={q[g.key].source === 'DB' ? 'primary' : 'neutral'}>{q[g.key].source === 'DB' ? 'Đã chỉnh' : 'Cấu hình'}</Badge>
              {q[g.key].updatedBy && <span className="text-xs text-muted font-normal">Sửa bởi {q[g.key].updatedBy}{q[g.key].updatedAt && ` lúc ${thoiGian(q[g.key].updatedAt!)}`}</span>}
            </legend>
            <div className="row gap-3" style={{ flexWrap: 'wrap' }}>
              {O_SO.map(o => {
                const id = `hm-${g.key}-${o.key}`, v = form[g.key][o.key], ok = hopLe(v);
                return (
                  <label key={o.key} htmlFor={id} className="stack text-sm text-secondary" style={{ minWidth: 150 }}>
                    {o.label}
                    <input id={id} className="form-input compact tabular" inputMode="numeric" value={v} aria-invalid={!ok}
                      onChange={e => setForm(f => f && ({ ...f, [g.key]: { ...f[g.key], [o.key]: e.target.value.trim() } }))} />
                    {!ok && <span className="text-xs text-danger" role="alert">Số nguyên từ 1 đến {so(MAX_QUOTA)}</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </Panel>
  );
}

/** Thống kê dùng trợ lý AI + hạn mức mặc định (ADMIN). */
export function AgentDashboardPage() {
  const [from, setFrom] = useState(lui(6));
  const [to, setTo] = useState(lui(0));
  const [data, setData] = useState<AgentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loi, setLoi] = useState('');
  const [lanTai, setLanTai] = useState(0);

  const soNgay = from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1 : 0;
  const khoangSai = !from || !to || from > to || soNgay > 92;

  useEffect(() => {
    if (khoangSai) return;
    let huy = false;
    setLoading(true);
    setLoi('');
    agentAdminApi.stats(from, to)
      .then(d => { if (!huy) setData(d); })
      .catch((e: unknown) => { if (!huy) setLoi(loiAgent(e)); })
      .finally(() => { if (!huy) setLoading(false); });
    return () => { huy = true; };
  }, [from, to, lanTai, khoangSai]);

  const fb = data ? data.feedback.up + data.feedback.down : 0;

  return (
    <div className="fade-in stack-lg quan-tri-page">
      <PageHeader title="Thống kê trợ lý AI" subtitle="Mức dùng, chất lượng trả lời và hạn mức mặc định" icon={<BarChart3 className="w-5 h-5" />}
        actions={<div className="row gap-2" style={{ flexWrap: 'wrap' }}>
          <label className="row gap-1 text-sm text-secondary nowrap">Từ
            <input type="date" className="form-input compact" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} aria-label="Từ ngày" /></label>
          <label className="row gap-1 text-sm text-secondary nowrap">Đến
            <input type="date" className="form-input compact" value={to} min={from || undefined} max={lui(0)} onChange={e => setTo(e.target.value)} aria-label="Đến ngày" /></label>
          <button className="btn btn-secondary btn-sm" onClick={() => setLanTai(n => n + 1)} disabled={loading || khoangSai}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới
          </button>
        </div>} />

      {khoangSai && <Alert tone="warning">{!from || !to || from > to ? 'Khoảng ngày không hợp lệ: ngày bắt đầu phải trước hoặc bằng ngày kết thúc.' : 'Khoảng ngày quá dài: tối đa 92 ngày.'}</Alert>}
      {loi && <Alert tone="danger" title="Không tải được thống kê" action={<button className="btn btn-secondary btn-sm" onClick={() => setLanTai(n => n + 1)}>Thử lại</button>}>{loi}</Alert>}
      {loading && !data && <LoadingState />}

      {data && <>
        <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <StatCard label="Lượt trả lời" value={so(data.turns)} hint={`${so(data.conversations)} hội thoại`} />
          <StatCard label="Người dùng" value={so(data.users)} />
          <StatCard label="Token (vào / ra)" value={so(data.tokensIn + data.tokensOut)} hint={`${so(data.tokensIn)} / ${so(data.tokensOut)}`} />
          <StatCard label="Độ trễ trung bình" value={`${so(Math.round(data.avgLatencyMs))} ms`} tone="warning" />
          <StatCard label="Tỷ lệ từ chối" value={pct(data.refused.total, data.turns)}
            hint={`${data.refused.total} (ngoài lề ${data.refused.NGOAI_LE}, vượt quyền ${data.refused.VUOT_QUYEN}, spam ${data.refused.SPAM})`} tone="danger" />
          <StatCard label="Đánh giá" value={<span className="row gap-2"><span><ThumbsUp className="w-4 h-4" aria-label="Hữu ích" /> {data.feedback.up}</span><span><ThumbsDown className="w-4 h-4" aria-label="Chưa tốt" /> {data.feedback.down}</span></span>}
            hint={fb ? `${pct(data.feedback.up, fb)} hài lòng` : 'Chưa có đánh giá'} tone="success" />
        </div>

        <Panel title="Lượt hỏi theo ngày" footer={<span className="text-xs text-muted">Cột xanh: lượt trả lời; phần cam: bị từ chối.</span>}>
          <div className="panel-body"><BieuDoNgay data={data.byDay} /></div>
        </Panel>

        <div className="grid-2" style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
          <Panel title="Theo vai trò" flush>
            <div className="table-container"><table>
              <thead><tr><th>Vai trò</th><th>Lượt</th><th>Người dùng</th></tr></thead>
              <tbody>
                {data.byRole.length ? data.byRole.map(r => <tr key={r.role}><td className="text-sm">{VAI_TRO[r.role] ?? r.role}</td><td className="tabular text-sm">{so(r.turns)}</td><td className="tabular text-sm">{so(r.users)}</td></tr>)
                  : <tr><td colSpan={3}><EmptyState title="Chưa có dữ liệu" /></td></tr>}
              </tbody>
            </table></div>
          </Panel>
          <Panel title="Công cụ đã gọi" flush>
            <div className="table-container"><table>
              <thead><tr><th>Công cụ</th><th>Lượt gọi</th><th>Lỗi</th><th>TB (ms)</th></tr></thead>
              <tbody>
                {data.tools.length ? data.tools.map(t => <tr key={t.name}>
                  <td className="mono text-sm">{t.name}</td><td className="tabular text-sm">{so(t.calls)}</td>
                  <td className="tabular text-sm">{t.errors > 0 ? <Badge tone="danger">{pct(t.errors, t.calls)}</Badge> : '0%'}</td>
                  <td className="tabular text-sm">{so(Math.round(t.avgMs))}</td></tr>)
                  : <tr><td colSpan={4}><EmptyState title="Chưa có công cụ nào được gọi" /></td></tr>}
              </tbody>
            </table></div>
          </Panel>
        </div>

        <Panel title="Đánh giá 👎 gần đây" icon={<ThumbsDown className="w-4 h-4" />}>
          <div className="panel-body stack">
            {data.recentDown.length === 0 && <EmptyState title="Không có đánh giá chưa tốt trong khoảng này" />}
            {data.recentDown.map(r => (
              <div key={r.messageId} className="panel panel-body stack">
                <div className="row gap-2 text-xs text-muted" style={{ flexWrap: 'wrap' }}>
                  <b className="text-secondary">{r.username}</b><span className="tabular">{thoiGian(r.at)}</span>
                  <Link className="row gap-1" to={`/agent-history?open=${r.conversationId}`}><MessageSquare className="w-3 h-3" /> Mở hội thoại</Link>
                </div>
                <div className="text-sm"><b>Hỏi:</b> {r.question}</div>
                <div className="text-sm text-secondary"><b>Trả lời:</b> {r.answer}</div>
                {r.comment && <div className="text-sm text-danger">Lý do: {r.comment}</div>}
              </div>
            ))}
          </div>
        </Panel>
      </>}

      <HanMucMacDinh />
    </div>
  );
}
