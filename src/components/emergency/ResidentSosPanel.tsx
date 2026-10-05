import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Siren, X } from 'lucide-react';
import { emergencyApi, type Emergency, type EmergencyType } from '../../api/emergency';
import { ApiError } from '../../api/client';
import { EMERGENCY_TYPES, TypeIcon, clockText, typeLabel } from './emergencyText';

const POLL_MS = 5000;

/**
 * Nút báo khẩn cấp ở tổng quan cư dân (spec 2026-10-05 mục 6.3): chọn loại → xác nhận → gửi.
 * Bước xác nhận riêng để một cú chạm nhầm không làm còi kêu ở chốt bảo vệ.
 */
export function ResidentSosPanel() {
  const [current, setCurrent] = useState<Emergency | null>(null);
  const [picking, setPicking] = useState(false);
  const [type, setType] = useState<EmergencyType | null>(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setCurrent((await emergencyApi.current()) ?? null); } catch { /* giữ trạng thái cũ, thử lại lần poll sau */ }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  async function send() {
    if (!type) return;
    setSending(true); setError(null);
    try {
      setCurrent(await emergencyApi.raise(type, note));
      setPicking(false); setType(null); setNote('');
    } catch (err) {
      // 409: đã có ca đang mở — hiện luôn ca đó thay vì báo lỗi.
      if (err instanceof ApiError && err.status === 409) { setPicking(false); setType(null); setNote(''); await load(); }
      else setError(err instanceof ApiError ? err.detail : 'Không gửi được. Hãy gọi trực tiếp bảo vệ!');
    } finally { setSending(false); }
  }

  async function cancel() {
    if (!current || !window.confirm('Hủy báo khẩn cấp (báo nhầm)?')) return;
    try { setCurrent(await emergencyApi.cancel(current.id)); }
    catch (err) { setError(err instanceof ApiError ? err.detail : 'Không hủy được.'); await load(); }
  }

  const open = current && (current.status === 'NEW' || current.status === 'ACKNOWLEDGED');

  return <section className="glass-panel" style={{ padding: '1.25rem', display: 'grid', gap: '1rem', marginBottom: '1.25rem' }}>
    {current && <StatusCard e={current} onCancel={cancel} />}
    {!open && !picking && <button className="emergency-sos" onClick={() => { setPicking(true); setError(null); }}><Siren className="w-6 h-6" /> KHẨN CẤP</button>}
    {!open && picking && <div style={{ display: 'grid', gap: '.85rem' }}>
      <div style={{ display: 'flex', alignItems: 'center' }}><b>Chọn loại khẩn cấp</b><button className="btn-icon" style={{ marginLeft: 'auto' }} aria-label="Đóng" onClick={() => { setPicking(false); setType(null); }}><X className="w-5 h-5" /></button></div>
      <div className="emergency-type-grid">
        {EMERGENCY_TYPES.map(t => { const Icon = TypeIcon[t]; return <button key={t} className={`emergency-type ${type === t ? 'selected' : ''}`} onClick={() => setType(t)}><Icon className="w-7 h-7" />{typeLabel(t)}</button>; })}
      </div>
      <label className="form-group">Vị trí cụ thể (không bắt buộc — mặc định là căn hộ của bạn)<input className="form-input" maxLength={500} value={note} onChange={e => setNote(e.target.value)} placeholder="Ví dụ: hầm B2, hành lang tầng 5" /></label>
      <button className="emergency-sos" disabled={!type || sending} onClick={() => void send()}>{sending ? 'Đang gửi…' : type ? `GỬI BÁO ${typeLabel(type).toUpperCase()}` : 'Chọn loại để gửi'}</button>
    </div>}
    {error && <div role="alert" style={{ color: 'var(--danger-color)', fontWeight: 600 }}>{error}</div>}
  </section>;
}

function StatusCard({ e, onCancel }: { e: Emergency; onCancel: () => void }) {
  const Icon = TypeIcon[e.type];
  const text = {
    NEW: 'Đã gửi — đang chờ bảo vệ tiếp nhận…',
    ACKNOWLEDGED: `Bảo vệ đã tiếp nhận lúc ${clockText(e.acknowledgedAt)} — đang đến hỗ trợ.`,
    RESOLVED: `Đã xử lý lúc ${clockText(e.resolvedAt)}.${e.resolutionNote ? ` ${e.resolutionNote}` : ''}`,
    CANCELLED: `Đã hủy lúc ${clockText(e.cancelledAt)}.`,
  }[e.status];
  const color = e.status === 'NEW' ? 'var(--danger-color)' : e.status === 'ACKNOWLEDGED' ? 'var(--warning-color)' : 'var(--success-color)';
  return <div role="status" aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: '.85rem', flexWrap: 'wrap', padding: '.9rem 1rem', borderRadius: 'var(--radius-md)', border: `2px solid ${color}` }}>
    {e.status === 'RESOLVED' ? <CheckCircle2 className="w-7 h-7" style={{ color }} /> : <Icon className="w-7 h-7" style={{ color }} />}
    <div><b>Khẩn cấp: {typeLabel(e.type)}</b> · gửi lúc {clockText(e.createdAt)}<div style={{ color }}>{text}</div></div>
    {e.status === 'NEW' && <button className="btn btn-secondary" style={{ marginLeft: 'auto' }} onClick={onCancel}>Hủy (báo nhầm)</button>}
  </div>;
}
