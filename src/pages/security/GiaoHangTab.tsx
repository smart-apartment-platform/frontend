import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { BellRing, CheckCircle2, ClipboardCheck, Minus, Package, Plus, RefreshCw, Search, X } from 'lucide-react';
import { parcelsApi, type Parcel, type ParcelRecipient } from '../../api/parcels';
import { ApiError } from '../../api/client';
import { startTicker } from '../../components/emergency/pollTicker';
import { NAV_BADGES_REFRESH } from '../../components/useNavBadges';
import { errorText, h2Style, panelStyle, timeText, useSecurityOutlet } from './shared';

const POLL_MS = 5000;

/** "5 phút" / "1 giờ 20 phút" tính từ mốc tới hiện tại. */
function waitedText(from: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - new Date(from).getTime()) / 60000));
  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút`;
  return `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`;
}

/**
 * Bảo vệ nhận hộ hàng shipper gửi (spec 2026-10-04 mục 6.1): tìm cư dân theo SĐT / tên /
 * căn hộ → chọn → số kiện → Lưu. Cư dân bấm "Xác nhận lấy hàng" thì đơn nhảy lên khối
 * "Cư dân đang chờ lấy" — chính đơn REQUESTED là thông báo cho bảo vệ, nên poll 5 giây.
 */
export function GiaoHangTab() {
  const { refreshKey, notify, chiXem } = useSecurityOutlet();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ParcelRecipient[]>([]);
  const [searching, setSearching] = useState(false);
  const [recipient, setRecipient] = useState<ParcelRecipient | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [busyId, setBusyId] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const searchInput = useRef<HTMLInputElement>(null);
  const lastRequested = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      const page = await parcelsApi.list({ status: ['REQUESTED', 'WAITING'] }, 0, 200);
      setParcels(page.items);
      setNow(Date.now());
      const requested = page.items.filter(p => p.status === 'REQUESTED').length;
      if (lastRequested.current !== null && requested > lastRequested.current) {
        notify(`Có ${requested - lastRequested.current} cư dân vừa xác nhận xuống lấy hàng.`);
      }
      lastRequested.current = requested;
    } catch (err) { notify(errorText(err), 'error'); }
  }, [notify]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey
  useEffect(() => { void load(); }, [refreshKey]);
  useEffect(() => startTicker(POLL_MS, () => void load()), [load]);

  // Tìm người nhận: debounce 300 ms, bỏ kết quả của lần gõ cũ về muộn.
  useEffect(() => {
    const q = query.trim();
    if (recipient || q.length < 2) { setResults([]); setSearching(false); return; }
    let alive = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      parcelsApi.recipients(q)
        .then(list => { if (alive) setResults(list); })
        .catch(err => { if (alive) notify(errorText(err), 'error'); })
        .finally(() => { if (alive) setSearching(false); });
    }, 300);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [query, recipient, notify]);

  function choose(r: ParcelRecipient) { setRecipient(r); setResults([]); }
  function resetForm() { setRecipient(null); setQuery(''); setQuantity(1); setNote(''); searchInput.current?.focus(); }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!recipient) return;
    setSaving(true);
    try {
      await parcelsApi.create({ residentId: recipient.residentId, quantity, note: note.trim() || null });
      notify(`Đã ghi nhận ${quantity} kiện cho ${recipient.fullName} (${recipient.apartmentCode}). Cư dân đã nhận thông báo.`);
      resetForm();
      await load();
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setSaving(false); }
  }

  async function act(p: Parcel, run: () => Promise<unknown>, ok: string) {
    setBusyId(p.id);
    try { await run(); notify(ok); }
    catch (err) { notify(err instanceof ApiError && err.status === 409 ? 'Đơn đã được người khác xử lý.' : errorText(err), 'error'); }
    finally { setBusyId(''); await load(); window.dispatchEvent(new Event(NAV_BADGES_REFRESH)); }
  }
  const handOver = (p: Parcel) => act(p, () => parcelsApi.handOver(p.id), `Đã giao ${p.quantity} kiện cho ${p.residentName}.`);
  function cancel(p: Parcel) {
    if (window.confirm(`Hủy đơn ${p.quantity} kiện của ${p.residentName} (${p.apartmentCode})? Chỉ dùng khi nhập nhầm.`)) {
      void act(p, () => parcelsApi.cancel(p.id), 'Đã hủy đơn.');
    }
  }

  const requested = parcels.filter(p => p.status === 'REQUESTED');
  const waiting = parcels.filter(p => p.status === 'WAITING');
  const rowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '.8rem 0', borderTop: '1px solid var(--surface-border)', flexWrap: 'wrap' } as const;

  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    {requested.length > 0 && <section className="glass-panel" style={{ ...panelStyle, border: '2px solid var(--warning-color)' }}>
      <h2 style={h2Style}><BellRing className="w-4 h-4" style={{ color: 'var(--warning-color)' }} /> Cư dân đang chờ lấy <span className="badge badge-warning">{requested.length}</span></h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '.82rem', marginBottom: '.5rem' }}>Cư dân đã bấm xác nhận và đang xuống quầy. Giao hàng tận tay rồi bấm “Đã giao”.</p>
      {requested.map(p => <div key={p.id} style={rowStyle}>
        <div><b>{p.residentName}</b> · {p.apartmentCode} · <b>{p.quantity} kiện</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>Chờ {waitedText(p.requestedAt ?? p.receivedAt, now)}{p.note ? ` · ${p.note}` : ''}</small></div>
        <button className="btn btn-primary" disabled={busyId === p.id || chiXem} onClick={() => void handOver(p)}><CheckCircle2 className="w-4 h-4" /> Đã giao</button>
      </div>)}
    </section>}

    <section className="glass-panel" style={panelStyle}>
      <h2 style={h2Style}><ClipboardCheck className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Ghi nhận hàng</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '.82rem', marginBottom: '1rem' }}>Shipper đọc SĐT, tên hoặc căn hộ người nhận → tìm → chọn đúng người → nhập số kiện → Lưu. Chỉ người được chọn nhận thông báo.</p>
      <form onSubmit={save} style={{ display: 'grid', gap: '.75rem' }}>
        {recipient
          ? <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'var(--primary-light)', flexWrap: 'wrap' }}>
              <span><b>{recipient.fullName}</b> · {recipient.apartmentCode}{recipient.phone ? ` · ${recipient.phone}` : ''}</span>
              <button type="button" className="btn btn-secondary" onClick={resetForm}><X className="w-4 h-4" /> Đổi người</button>
            </div>
          : <div style={{ position: 'relative' }}>
              <Search className="w-4 h-4" style={{ position: 'absolute', left: '.75rem', top: '.8rem', color: 'var(--text-muted)' }} />
              <input ref={searchInput} className="form-input" style={{ paddingLeft: '2.25rem' }} autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="SĐT, tên hoặc căn hộ người nhận (vd 0901, An, A1-101)" aria-label="Tìm người nhận" />
              {query.trim().length >= 2 && <div style={{ marginTop: '.35rem' }}>
                {searching && results.length === 0 ? <small style={{ color: 'var(--text-muted)' }}>Đang tìm…</small>
                  : results.length === 0 ? <small style={{ color: 'var(--text-muted)' }}>Không có cư dân có tài khoản khớp “{query.trim()}”.</small>
                  : results.map(r => <button type="button" key={r.residentId} onClick={() => choose(r)} style={{ display: 'flex', width: '100%', justifyContent: 'space-between', gap: '1rem', padding: '.6rem .75rem', border: 'none', borderBottom: '1px solid var(--surface-border)', background: 'transparent', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
                      <span><b>{r.fullName}</b>{r.phone ? <small style={{ color: 'var(--text-muted)' }}> · {r.phone}</small> : null}</span>
                      <span className="badge badge-primary">{r.apartmentCode}</span>
                    </button>)}
              </div>}
            </div>}
        {recipient && <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: '.75rem', alignItems: 'end' }}>
          <label className="form-group" style={{ marginBottom: 0 }}>Số kiện
            <div style={{ display: 'flex', alignItems: 'center', gap: '.35rem' }}>
              <button type="button" className="btn btn-secondary" aria-label="Bớt một kiện" disabled={quantity <= 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}><Minus className="w-4 h-4" /></button>
              <input className="form-input" style={{ width: 64, textAlign: 'center' }} type="number" min={1} max={99} required value={quantity} onChange={e => setQuantity(Math.min(99, Math.max(1, Number(e.target.value) || 1)))} />
              <button type="button" className="btn btn-secondary" aria-label="Thêm một kiện" disabled={quantity >= 99} onClick={() => setQuantity(q => Math.min(99, q + 1))}><Plus className="w-4 h-4" /></button>
            </div>
          </label>
          <label className="form-group" style={{ marginBottom: 0 }}>Ghi chú<input className="form-input" maxLength={255} value={note} onChange={e => setNote(e.target.value)} placeholder="Không bắt buộc (vd hàng dễ vỡ, để tủ lạnh)" /></label>
          <button className="btn btn-primary" type="submit" disabled={saving || chiXem}>{saving ? <RefreshCw className="w-4 h-4 spin" /> : <CheckCircle2 className="w-4 h-4" />} Lưu</button>
        </div>}
      </form>
    </section>

    <section className="glass-panel" style={panelStyle}>
      <h2 style={h2Style}><Package className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Đang giữ tại chốt <span style={{ color: 'var(--text-muted)', fontSize: '.8rem', fontWeight: 400 }}>· {waiting.length} đơn · {waiting.reduce((s, p) => s + p.quantity, 0)} kiện</span></h2>
      {waiting.length ? waiting.map(p => <div key={p.id} style={rowStyle}>
        <div><b>{p.residentName}</b> · {p.apartmentCode} · <b>{p.quantity} kiện</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>Nhận lúc {timeText(p.receivedAt)}{p.note ? ` · ${p.note}` : ''}</small></div>
        <div style={{ display: 'flex', gap: '.4rem' }}>
          <button className="btn btn-primary" disabled={busyId === p.id || chiXem} onClick={() => void handOver(p)}><CheckCircle2 className="w-4 h-4" /> Đã giao</button>
          <button className="btn btn-secondary" disabled={busyId === p.id || chiXem} onClick={() => cancel(p)}><X className="w-4 h-4" /> Hủy</button>
        </div>
      </div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.84rem' }}>Không có hàng đang giữ.</p>}
    </section>
  </div>;
}
