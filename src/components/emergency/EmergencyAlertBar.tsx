import { useCallback, useEffect, useRef, useState } from 'react';
import { Phone, Volume2, WifiOff } from 'lucide-react';
import { emergencyApi, type Emergency } from '../../api/emergency';
import { ApiError } from '../../api/client';
import { TypeIcon, durationText, isSevere, locationText, typeLabel } from './emergencyText';
import { useSiren } from './useSiren';
import '../../styles/security.css';
import { startTicker } from './pollTicker';

const POLL_MS = 3000;
const REQUEST_TIMEOUT_MS = 5000;

/**
 * Banner khẩn cấp ở MỌI trang cho bảo vệ và quản lý (spec 2026-10-05 mục 6.1).
 *
 * Poll 3 giây thay cho WebSocket (chưa có). Mất mạng thì GIỮ danh sách cũ và chỉ báo
 * "mất kết nối": cảnh báo cháy biến mất vì một lần poll lỗi còn tệ hơn hiện thông tin cũ.
 */
export function EmergencyAlertBar({ canAct }: { canAct: boolean }) {
  const [items, setItems] = useState<Emergency[]>([]);
  const [offline, setOffline] = useState(false);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const [resolving, setResolving] = useState<{ id: string; note: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Mỗi lần gọi có số thứ tự; chỉ nhận kết quả của lần phát đi SAU hơn lần đã áp dụng gần nhất,
  // để poll chậm xuất phát trước khi tiếp nhận không làm ca sống lại thành NEW.
  const startedSeq = useRef(0);
  const appliedSeq = useRef(0);
  const polling = useRef(false);

  const load = useCallback(async () => {
    const seq = ++startedSeq.current;
    const abort = new AbortController();
    const timeout = window.setTimeout(() => abort.abort(), REQUEST_TIMEOUT_MS);
    try {
      const data = await emergencyApi.active(abort.signal);
      if (seq < appliedSeq.current) return;
      appliedSeq.current = seq;
      setItems(data); setOffline(false);
    } catch (err) {
      // 429: máy chủ VẪN trả lời, chỉ là gateway giới hạn tần suất (nhiều tab/quét mặt chung
      // một IP) — giữ danh sách cũ, nhịp sau hỏi lại, KHÔNG báo mất kết nối.
      if (err instanceof ApiError && err.status === 429) return;
      // Quá hạn hoặc lỗi mạng đều tính là mất kết nối.
      if (seq < appliedSeq.current) return;
      appliedSeq.current = seq;
      setOffline(true);
    } finally { window.clearTimeout(timeout); }
  }, []);

  // Poll định kỳ không chồng lên nhau: còn một lần đang bay thì bỏ nhịp này.
  const poll = useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    try { await load(); } finally { polling.current = false; }
  }, [load]);

  useEffect(() => {
    void poll();
    const stopTicker = startTicker(POLL_MS, () => void poll());
    // Quay lại tab thì poll ngay, không chờ nhịp kế.
    const onVisible = () => { if (document.visibilityState === 'visible') void poll(); };
    document.addEventListener('visibilitychange', onVisible);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { stopTicker(); document.removeEventListener('visibilitychange', onVisible); window.clearInterval(tick); };
  }, [poll]);

  const waiting = items.filter(e => e.status === 'NEW');
  const handling = items.filter(e => e.status === 'ACKNOWLEDGED');
  const siren = useSiren(canAct && waiting.length > 0);

  // Tab đang ẩn sau cửa sổ khác vẫn phải gây chú ý: nhấp nháy tiêu đề.
  useEffect(() => {
    if (!canAct || waiting.length === 0) return;
    const original = document.title;
    let on = false;
    const timer = window.setInterval(() => { on = !on; document.title = on ? '🚨 KHẨN CẤP' : original; }, 1000);
    return () => { window.clearInterval(timer); document.title = original; };
  }, [canAct, waiting.length]);

  // Lỗi thao tác tự tắt sau 5 giây.
  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  const setBusy = (id: string, busy: boolean) => setBusyIds(prev => {
    const next = new Set(prev);
    if (busy) next.add(id); else next.delete(id);
    return next;
  });

  async function act(id: string, run: () => Promise<unknown>) {
    setBusy(id, true); setError(null);
    try { await run(); setResolving(null); }
    catch (err) { setError(err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.'); }
    finally { setBusy(id, false); void load(); }
  }

  if (items.length === 0 && !offline) return null;

  return <div className="emergency-stack">
    {offline && waiting.length === 0 && <div className="emergency-ack" role="status">
      <div className="emergency-head soft"><WifiOff className="w-4 h-4" /> Mất kết nối máy chủ khẩn cấp — đang thử lại</div>
    </div>}
    {waiting.length > 0 && <div className="emergency-bar" role="alert" aria-live="assertive">
      <div className="emergency-head">
        🚨 KHẨN CẤP — {waiting.length} ca chờ tiếp nhận
        {offline && <span className="emergency-offline"><WifiOff className="w-4 h-4" /> mất kết nối, đang thử lại</span>}
        {canAct && siren.blocked && <button className="emergency-btn" onClick={siren.enable}><Volume2 className="w-4 h-4" /> Bật âm thanh cảnh báo</button>}
      </div>
      {waiting.map(e => <Row key={e.id} e={e} now={now} action={canAct && <button className="emergency-btn" disabled={busyIds.has(e.id)} onClick={() => void act(e.id, () => emergencyApi.acknowledge(e.id))}>Tiếp nhận</button>} />)}
      {error && <div className="emergency-error" role="alert">{error}</div>}
    </div>}
    {handling.length > 0 && <div className="emergency-ack">
      {handling.map(e => <Row key={e.id} e={e} now={now} prefix="Đang xử lý:" action={canAct && (resolving?.id === e.id
        ? <span className="emergency-resolve"><input className="form-input" aria-label="Ghi chú xử lý" placeholder="Ghi chú xử lý (không bắt buộc)" value={resolving.note} onChange={ev => setResolving({ id: e.id, note: ev.target.value })} /><button className="emergency-btn" disabled={busyIds.has(e.id)} onClick={() => void act(e.id, () => emergencyApi.resolve(e.id, resolving.note))}>Xác nhận</button><button className="btn btn-secondary" onClick={() => setResolving(null)}>Hủy</button></span>
        : <button className="emergency-btn" onClick={() => setResolving({ id: e.id, note: '' })}>Đã xử lý</button>)} />)}
      {waiting.length === 0 && error && <div className="emergency-error" role="alert">{error}</div>}
    </div>}
  </div>;
}

function Row({ e, now, action, prefix }: { e: Emergency; now: number; action: React.ReactNode; prefix?: string }) {
  const Icon = TypeIcon[e.type];
  const waitedSeconds = Math.max(0, Math.floor((now - new Date(e.createdAt).getTime()) / 1000));
  return <div className={`emergency-row ${isSevere(e.type) && e.status === 'NEW' ? 'severe' : ''}`}>
    <Icon className="w-6 h-6" aria-hidden />
    <div>
      <div className="loc">{prefix && <span className="prefix">{prefix}</span>}{typeLabel(e.type).toUpperCase()} — {locationText(e)}</div>
      <div className="meta">
        {e.reporterName}
        {e.reporterPhone && <> · <a href={`tel:${e.reporterPhone}`}><Phone className="w-3 h-3" aria-hidden /> {e.reporterPhone}</a></>}
        {e.note && <> · “{e.note}”</>}
      </div>
    </div>
    <span className="wait">{e.status === 'NEW' ? 'đã chờ' : 'từ lúc báo'} {durationText(waitedSeconds)}</span>
    {action}
  </div>;
}
