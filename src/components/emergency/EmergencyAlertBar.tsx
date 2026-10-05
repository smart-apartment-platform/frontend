import { useCallback, useEffect, useState } from 'react';
import { Phone, Volume2, WifiOff } from 'lucide-react';
import { emergencyApi, type Emergency } from '../../api/emergency';
import { ApiError } from '../../api/client';
import { TypeIcon, durationText, isSevere, locationText, typeLabel } from './emergencyText';
import { useSiren } from './useSiren';

const POLL_MS = 3000;

/**
 * Banner khẩn cấp ở MỌI trang cho bảo vệ và quản lý (spec 2026-10-05 mục 6.1).
 *
 * Poll 3 giây thay cho WebSocket (chưa có). Mất mạng thì GIỮ danh sách cũ và chỉ báo
 * "mất kết nối": cảnh báo cháy biến mất vì một lần poll lỗi còn tệ hơn hiện thông tin cũ.
 */
export function EmergencyAlertBar({ canAct }: { canAct: boolean }) {
  const [items, setItems] = useState<Emergency[]>([]);
  const [offline, setOffline] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resolving, setResolving] = useState<{ id: string; note: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try { setItems(await emergencyApi.active()); setOffline(false); }
    catch { setOffline(true); }
  }, []);

  useEffect(() => {
    void load();
    const poll = window.setInterval(() => void load(), POLL_MS);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { window.clearInterval(poll); window.clearInterval(tick); };
  }, [load]);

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

  async function act(id: string, run: () => Promise<unknown>) {
    setBusyId(id); setError(null);
    try { await run(); setResolving(null); }
    catch (err) { setError(err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.'); }
    finally { setBusyId(null); void load(); }
  }

  if (items.length === 0 && !offline) return null;

  return <>
    {waiting.length > 0 && <div className="emergency-bar" role="alert" aria-live="assertive">
      <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', fontWeight: 800 }}>
        🚨 KHẨN CẤP — {waiting.length} ca chờ tiếp nhận
        {offline && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.3rem', fontWeight: 500, fontSize: '.8rem' }}><WifiOff className="w-4 h-4" /> mất kết nối, đang thử lại</span>}
        {canAct && siren.blocked && <button className="emergency-btn" style={{ marginLeft: 'auto' }} onClick={siren.enable}><Volume2 className="w-4 h-4" /> Bật âm thanh cảnh báo</button>}
      </div>
      {waiting.map(e => <Row key={e.id} e={e} now={now} action={canAct && <button className="emergency-btn" disabled={busyId === e.id} onClick={() => void act(e.id, () => emergencyApi.acknowledge(e.id))}>Tiếp nhận</button>} />)}
      {error && <div style={{ fontWeight: 600 }}>{error}</div>}
    </div>}
    {handling.length > 0 && <div className="emergency-ack">
      {handling.map(e => <Row key={e.id} e={e} now={now} prefix="Đang xử lý:" action={canAct && (resolving?.id === e.id
        ? <span style={{ display: 'inline-flex', gap: '.4rem' }}><input className="form-input" style={{ padding: '.35rem .5rem' }} placeholder="Ghi chú xử lý (không bắt buộc)" value={resolving.note} onChange={ev => setResolving({ id: e.id, note: ev.target.value })} /><button className="emergency-btn" disabled={busyId === e.id} onClick={() => void act(e.id, () => emergencyApi.resolve(e.id, resolving.note))}>Xác nhận</button><button className="btn btn-secondary" onClick={() => setResolving(null)}>Hủy</button></span>
        : <button className="emergency-btn" onClick={() => setResolving({ id: e.id, note: '' })}>Đã xử lý</button>)} />)}
      {waiting.length === 0 && error && <div style={{ fontWeight: 600 }}>{error}</div>}
    </div>}
  </>;
}

function Row({ e, now, action, prefix }: { e: Emergency; now: number; action: React.ReactNode; prefix?: string }) {
  const Icon = TypeIcon[e.type];
  const waitedSeconds = Math.max(0, Math.floor((now - new Date(e.createdAt).getTime()) / 1000));
  return <div className={`emergency-row ${isSevere(e.type) && e.status === 'NEW' ? 'severe' : ''}`}>
    <Icon className="w-6 h-6" />
    <div>
      <div className="loc">{prefix && <span style={{ fontWeight: 600, fontSize: '.9rem', marginRight: '.4rem' }}>{prefix}</span>}{typeLabel(e.type).toUpperCase()} — {locationText(e)}</div>
      <div className="meta">
        {e.reporterName}
        {e.reporterPhone && <> · <a href={`tel:${e.reporterPhone}`}><Phone className="w-3 h-3" style={{ display: 'inline' }} /> {e.reporterPhone}</a></>}
        {e.note && <> · “{e.note}”</>}
      </div>
    </div>
    <span className="wait">{e.status === 'NEW' ? 'đã chờ' : 'từ lúc báo'} {durationText(waitedSeconds)}</span>
    {action}
  </div>;
}
