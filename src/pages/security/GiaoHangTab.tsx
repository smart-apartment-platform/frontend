import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { BellRing, CheckCircle2, ClipboardCheck, Minus, Package, Plus, RefreshCw, Search, X } from 'lucide-react';
import { parcelsApi, type Parcel, type ParcelRecipient } from '../../api/parcels';
import { ApiError } from '../../api/client';
import { startTicker } from '../../components/emergency/pollTicker';
import { NAV_BADGES_REFRESH } from '../../components/useNavBadges';
import { Alert, Badge, EmptyState, Field, Panel, Skeleton, useConfirm } from '../../components/ui';
import { useQuyen } from '../../auth/useQuyen';
import { errorText, timeText, useSecurityOutlet } from './shared';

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
  const { refreshKey, notify, ngoaiCa } = useSecurityOutlet();
  // Ghi nhận/giao đơn theo quyền PARCEL_HANDLE (bảo vệ sẵn có, ban quản lý được cấp thêm).
  const { co } = useQuyen();
  const chiXem = ngoaiCa || !co('PARCEL_HANDLE');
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
  const [loaded, setLoaded] = useState(false);
  const [loi, setLoi] = useState('');
  const confirm = useConfirm();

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
      setLoi('');
    } catch (err) { setLoi(errorText(err)); }
    finally { setLoaded(true); }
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
  async function cancel(p: Parcel) {
    if (!(await confirm({ title: `Hủy đơn ${p.quantity} kiện của ${p.residentName} (${p.apartmentCode})?`, message: 'Chỉ dùng khi nhập nhầm.', confirmText: 'Hủy đơn', cancelText: 'Giữ lại', tone: 'danger' }))) return;
    void act(p, () => parcelsApi.cancel(p.id), 'Đã hủy đơn.');
  }

  const requested = parcels.filter(p => p.status === 'REQUESTED');
  const waiting = parcels.filter(p => p.status === 'WAITING');

  return <div className="stack-lg">
    {loi && <Alert tone="danger" title="Không tải được danh sách hàng" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>{loi} Đang tự thử lại mỗi 5 giây.</Alert>}

    {requested.length > 0 && <Panel className="is-urgent" title="Cư dân đang chờ lấy" icon={<BellRing className="w-4 h-4 text-warning" />} actions={<Badge tone="warning" dot>{requested.length}</Badge>}>
      <p className="text-sm text-muted">Cư dân đã bấm xác nhận và đang xuống quầy. Giao hàng tận tay rồi bấm “Đã giao”.</p>
      {requested.map(p => <div key={p.id} className="list-row flex-wrap">
        <div className="flex-1">
          <div><b>{p.residentName}</b> · {p.apartmentCode} · <b>{p.quantity} kiện</b></div>
          <span className="sec-sub">Chờ {waitedText(p.requestedAt ?? p.receivedAt, now)}{p.note ? ` · ${p.note}` : ''}</span>
        </div>
        <button className="btn btn-success btn-lg" disabled={busyId === p.id || chiXem} onClick={() => void handOver(p)}><CheckCircle2 className="w-5 h-5" /> Đã giao</button>
      </div>)}
    </Panel>}

    <Panel title="Ghi nhận hàng" icon={<ClipboardCheck className="w-4 h-4 text-accent" />}>
      <p className="text-sm text-muted mb-4">Shipper đọc SĐT, tên hoặc căn hộ người nhận → tìm → chọn đúng người → nhập số kiện → Lưu. Chỉ người được chọn nhận thông báo.</p>
      <form onSubmit={save} className="stack">
        {recipient
          ? <div className="chosen-box">
              <span><b>{recipient.fullName}</b> · {recipient.apartmentCode}{recipient.phone ? ` · ${recipient.phone}` : ''}</span>
              <button type="button" className="btn btn-secondary" onClick={resetForm}><X className="w-4 h-4" /> Đổi người</button>
            </div>
          : <div>
              <div className="search-box sec-wide">
                <Search />
                <input ref={searchInput} className="form-input" type="search" autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="SĐT, tên hoặc căn hộ người nhận (vd 0901, An, A1-101)" aria-label="Tìm người nhận" />
              </div>
              {query.trim().length >= 2 && (searching && results.length === 0 ? <div className="form-hint">Đang tìm…</div>
                : results.length === 0 ? <div className="form-hint">Không có cư dân có tài khoản khớp “{query.trim()}”.</div>
                : <div className="pick-list">
                  {results.map(r => <button type="button" key={r.residentId} className="pick-item" onClick={() => choose(r)}>
                    <span><b>{r.fullName}</b>{r.phone ? <span className="text-sm text-muted"> · {r.phone}</span> : null}</span>
                    <Badge tone="primary">{r.apartmentCode}</Badge>
                  </button>)}
                </div>)}
            </div>}
        {recipient && <div className="row items-end">
          <Field label="Số kiện" htmlFor="gh-so-kien" className="m-0">
            <div className="row sec-tight nowrap">
              <button type="button" className="btn btn-secondary" aria-label="Bớt một kiện" disabled={quantity <= 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}><Minus className="w-4 h-4" /></button>
              <input id="gh-so-kien" className="form-input qty-input" type="number" min={1} max={99} required value={quantity} onChange={e => setQuantity(Math.min(99, Math.max(1, Number(e.target.value) || 1)))} />
              <button type="button" className="btn btn-secondary" aria-label="Thêm một kiện" disabled={quantity >= 99} onClick={() => setQuantity(q => Math.min(99, q + 1))}><Plus className="w-4 h-4" /></button>
            </div>
          </Field>
          <Field label="Ghi chú" htmlFor="gh-ghi-chu" className="m-0 flex-1"><input id="gh-ghi-chu" className="form-input" maxLength={255} value={note} onChange={e => setNote(e.target.value)} placeholder="Không bắt buộc (vd hàng dễ vỡ, để tủ lạnh)" /></Field>
          <button className="btn btn-primary" type="submit" disabled={saving || chiXem}>{saving ? <RefreshCw className="w-4 h-4 spin" /> : <CheckCircle2 className="w-4 h-4" />} Lưu</button>
        </div>}
      </form>
    </Panel>

    <Panel title="Đang giữ tại chốt" icon={<Package className="w-4 h-4 text-accent" />} actions={<span className="text-xs text-muted tabular">{waiting.length} đơn · {waiting.reduce((s, p) => s + p.quantity, 0)} kiện</span>}>
      {!loaded ? <Skeleton lines={3} />
        : waiting.length ? waiting.map(p => <div key={p.id} className="list-row flex-wrap">
          <div className="flex-1">
            <div><b>{p.residentName}</b> · {p.apartmentCode} · <b>{p.quantity} kiện</b></div>
            <span className="sec-sub">Nhận lúc {timeText(p.receivedAt)}{p.note ? ` · ${p.note}` : ''}</span>
          </div>
          <div className="row sec-tight">
            <button className="btn btn-success" disabled={busyId === p.id || chiXem} onClick={() => void handOver(p)}><CheckCircle2 className="w-4 h-4" /> Đã giao</button>
            <button className="btn btn-outline-danger" disabled={busyId === p.id || chiXem} onClick={() => void cancel(p)}><X className="w-4 h-4" /> Hủy</button>
          </div>
        </div>)
        : !loi && <EmptyState icon={<Package className="w-5 h-5" />} title="Không có hàng đang giữ" description="Hàng shipper gửi lại sẽ hiện ở đây sau khi ghi nhận ở khối trên." />}
    </Panel>
  </div>;
}
