import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, Camera, CameraOff, CheckCircle2, LogIn, LogOut, Phone, RefreshCw, ShieldX, UserPlus, Users2, XCircle } from 'lucide-react';
import { QuetQrCamera } from './QuetQrCamera';
import { accessApi, type GateScanResult, type InsideVisitor } from '../../api/access';
import { visitorsApi, type Visitor } from '../../api/visitors';
import { ApiError } from '../../api/client';
import { errorText, h2Style, panelStyle, timeText, useSecurityOutlet } from './shared';

/** Lý do từ ScanService (không dấu) → câu hiển thị. Lý do lạ hiện nguyên văn. */
const LY_DO_QUET: Record<string, string> = {
  'thieu ma': 'Chưa nhập mã',
  'khong tim thay ma': 'Không tìm thấy mã',
  'luot tham da bi huy': 'Lượt thăm đã bị hủy',
  'chua duoc duyet': 'Chưa được duyệt',
  'luot tham da bi tu choi': 'Lượt thăm đã bị từ chối',
  'chua toi gio hen': 'Chưa tới giờ hẹn',
  'ma da het han': 'Mã đã hết hạn',
  'ma da duoc su dung': 'Mã đã được dùng để vào',
  'chua co luot vao': 'Khách chưa có lượt vào',
  'da ghi ra roi': 'Khách đã được ghi ra',
};

function dayRange() {
  const s = new Date(); s.setHours(0, 0, 0, 0);
  const e = new Date(); e.setHours(23, 59, 59, 999);
  return { from: s.toISOString(), to: e.toISOString() };
}
function endOfTodayLocal() {
  const e = new Date(); e.setHours(23, 59, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${e.getFullYear()}-${pad(e.getMonth() + 1)}-${pad(e.getDate())}T${pad(e.getHours())}:${pad(e.getMinutes())}`;
}
const emptyWalkIn = () => ({ fullName: '', phone: '', apartmentCode: '', plateNumber: '', validToLocal: endOfTodayLocal() });

export function KhachTab() {
  const { refreshKey, notify, chiXem } = useSecurityOutlet();
  const [code, setCode] = useState('');
  const [direction, setDirection] = useState<'IN' | 'OUT'>('IN');
  const [result, setResult] = useState<(GateScanResult & { direction: 'IN' | 'OUT'; kind: 'allowed' | 'denied' | 'error'; code: string; at: Date }) | null>(null);
  const [scanning, setScanning] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraReset, setCameraReset] = useState(0);
  const [walkIn, setWalkIn] = useState(emptyWalkIn);
  const [creating, setCreating] = useState(false);
  const [walkIns, setWalkIns] = useState<Visitor[]>([]);
  const [today, setToday] = useState<Visitor[]>([]);
  const [inside, setInside] = useState<InsideVisitor[]>([]);
  const [enteredThisSession, setEnteredThisSession] = useState<Set<string>>(new Set());
  const [enteredCodes, setEnteredCodes] = useState<Set<string>>(new Set());
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState('');

  const loadSeq = useRef(0);
  const load = useCallback(async (quiet = false) => {
    const seq = ++loadSeq.current;
    try {
      const { from, to } = dayRange();
      const [w, t, i, ev] = await Promise.all([
        visitorsApi.listAll({ createdBy: 'BAO_VE', from, to }),
        visitorsApi.listAll({ createdBy: 'CU_DAN', status: 'HIEU_LUC', from, to }),
        accessApi.gateInside(),
        accessApi.events(),
      ]);
      if (seq !== loadSeq.current) return; // đã có lần nạp mới hơn, bỏ kết quả cũ
      setWalkIns(w); setToday(t); setInside(i);
      // events() chỉ trả 100 sự kiện mới nhất; mã vào quá xa được bù bằng enteredThisSession khi quét báo "đã dùng".
      setEnteredCodes(new Set(ev
        .filter(e => e.direction === 'IN' && e.decision === 'ALLOWED' && e.accessMethod === 'GATE_SCAN')
        .map(e => e.identifier.replace(/[\s-]/g, '').toUpperCase())));
    } catch (err) { if (!quiet) notify(errorText(err), 'error'); }
  }, [notify]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp theo refreshKey của layout
  useEffect(() => { void load(); }, [refreshKey]);
  // Khách vãng lai đứng chờ ở quầy: hỏi lại mỗi 5 giây khi tab đang mở.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ đặt hẹn giờ một lần
  useEffect(() => { const t = window.setInterval(() => { if (!document.hidden) void load(true); }, 5_000); return () => window.clearInterval(t); }, []);

  const insideCodes = useMemo(() => new Set(inside.map(v => v.code)), [inside]);
  const pending = walkIns.filter(v => !hidden.has(v.id) && (
    v.status === 'CHO_DUYET'
    || (v.status === 'HIEU_LUC' && !v.expired && !insideCodes.has(v.code) && !enteredCodes.has(v.code) && !enteredThisSession.has(v.code))
    || v.status === 'TU_CHOI'));

  async function scan(rawCode: string, dir: 'IN' | 'OUT') {
    setScanning(true); setResult(null);
    const norm = rawCode.replace(/[\s-]/g, '').toUpperCase();
    try {
      const r = await accessApi.gateScan(rawCode, dir);
      setResult({ ...r, direction: dir, kind: r.allowed ? 'allowed' : 'denied', code: norm, at: new Date() });
      if ((r.allowed && dir === 'IN') || (dir === 'IN' && r.reason === 'ma da duoc su dung')) setEnteredThisSession(s => new Set(s).add(norm));
      await load();
    } catch (err) {
      setCameraReset(n => n + 1);
      setResult({ allowed: false, reason: errorText(err), fullName: null, apartmentCode: null, direction: dir, kind: 'error', code: norm, at: new Date() }); }
    finally { setScanning(false); }
  }

  function submitCode(e: FormEvent) { e.preventDefault(); void scan(code, direction); setCode(''); }

  async function createWalkIn(e: FormEvent) {
    e.preventDefault(); setCreating(true);
    try {
      await visitorsApi.create({
        fullName: walkIn.fullName.trim(),
        phone: walkIn.phone.trim() || null,
        plateNumber: walkIn.plateNumber.trim() || null,
        apartmentCode: walkIn.apartmentCode.trim(),
        validFrom: new Date().toISOString(),
        validTo: new Date(walkIn.validToLocal).toISOString(),
        note: null,
      });
      setWalkIn(emptyWalkIn());
      notify('Đã tạo lượt khách vãng lai. Cư dân căn hộ đã nhận thông báo xác nhận.');
      await load();
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setCreating(false); }
  }

  async function act(v: Visitor, fn: () => Promise<unknown>, ok: string) {
    setBusyId(v.id);
    try { await fn(); notify(ok); }
    catch (err) {
      if (err instanceof ApiError && err.status === 409) notify('Lượt đã được xử lý.', 'error');
      else notify(errorText(err), 'error');
    } finally { setBusyId(''); await load(); }
  }

  function confirmByPhone(v: Visitor) {
    const note = window.prompt(`Đã gọi xác nhận với ai cho khách ${v.fullName}? (ví dụ: chị Lan 0905…)`)?.trim();
    if (!note) return;
    void act(v, () => visitorsApi.decide(v.id, { decision: 'DUYET', note }), 'Đã ghi nhận xác nhận qua điện thoại.');
  }
  function rejectForResident(v: Visitor) {
    const reason = window.prompt(`Lý do cư dân từ chối khách ${v.fullName}?`)?.trim();
    if (!reason) return;
    const note = window.prompt('Đã gọi xác nhận với ai?')?.trim();
    if (!note) return;
    void act(v, () => visitorsApi.decide(v.id, { decision: 'TU_CHOI', reason, note }), 'Đã ghi nhận cư dân từ chối.');
  }

  const resultText = result && (result.kind === 'allowed'
    ? (result.direction === 'IN' ? 'CHO VÀO' : 'ĐÃ GHI RA')
    : result.kind === 'error' ? 'LỖI – THỬ LẠI' : 'TỪ CHỐI');
  const resultColor = result?.kind === 'allowed' ? 'var(--success-color)' : result?.kind === 'error' ? 'var(--warning-color)' : 'var(--danger-color)';

  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    <section className="glass-panel" style={panelStyle}>
      <h2 style={h2Style}><LogIn className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Quét mã khách</h2>
      <form onSubmit={submitCode} style={{ display: 'flex', flexWrap: 'wrap', gap: '.65rem', alignItems: 'end', marginTop: '.75rem' }}>
        <div role="group" aria-label="Chiều" style={{ display: 'flex', gap: '.35rem' }}>
          <button type="button" className={`btn ${direction === 'IN' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setDirection('IN')}><LogIn className="w-4 h-4" /> Vào</button>
          <button type="button" className={`btn ${direction === 'OUT' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setDirection('OUT')}><LogOut className="w-4 h-4" /> Ra</button>
        </div>
        <label className="form-group" style={{ marginBottom: 0, flex: '1 1 220px' }}>Mã khách<input className="form-input" value={code} onChange={e => setCode(e.target.value)} placeholder="Gõ mã 12 ký tự, có hay không có gạch đều được" autoComplete="off" /></label>
        <button className="btn btn-primary" type="submit" disabled={scanning || chiXem}>{scanning ? <RefreshCw className="w-4 h-4 spin" /> : <CheckCircle2 className="w-4 h-4" />} Kiểm tra</button>
      </form>
      <div style={{ marginTop: '.75rem' }}>
        <button type="button" className="btn btn-secondary" disabled={chiXem} onClick={() => setCameraOn(on => !on)}>
          {cameraOn ? <><CameraOff className="w-4 h-4" /> Tắt camera</> : <><Camera className="w-4 h-4" /> Mở camera quét QR</>}
        </button>
        {cameraOn && <QuetQrCamera paused={scanning} direction={direction} resetKey={cameraReset} onCode={qr => void scan(qr, direction)} />}
      </div>
      {result && <div role="status" style={{ marginTop: '1rem', padding: '1rem 1.25rem', borderRadius: 'var(--radius-md)', border: `2px solid ${resultColor}`, display: 'flex', alignItems: 'center', gap: '1rem' }}>
        {result.kind === 'allowed' ? <CheckCircle2 className="w-8 h-8" style={{ color: resultColor, flexShrink: 0 }} />
          : result.kind === 'error' ? <AlertTriangle className="w-8 h-8" style={{ color: resultColor, flexShrink: 0 }} />
          : <ShieldX className="w-8 h-8" style={{ color: resultColor, flexShrink: 0 }} />}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: resultColor }}>{resultText}</div>
          {result.kind === 'error'
            ? <div>{result.reason}</div>
            : <>
              <div>{result.fullName ?? 'Không rõ tên'}{result.apartmentCode ? ` · Căn ${result.apartmentCode}` : ''}</div>
              {result.kind === 'denied' && result.reason && <div style={{ color: 'var(--text-muted)' }}>{LY_DO_QUET[result.reason] ?? result.reason}</div>}
            </>}
          <small style={{ color: 'var(--text-muted)', overflowWrap: 'anywhere' }}>Mã {result.code ? `${result.code.slice(0, 4)}…` : '(trống)'} · {result.at.toLocaleTimeString('vi-VN')}</small>
        </div>
      </div>}
    </section>

    <section className="glass-panel" style={panelStyle}>
      <h2 style={h2Style}><UserPlus className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Tạo khách vãng lai</h2>
      <form onSubmit={createWalkIn} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '.65rem', alignItems: 'end', marginTop: '.75rem' }}>
        <label className="form-group" style={{ marginBottom: 0 }}>Họ tên<input className="form-input" required maxLength={100} value={walkIn.fullName} onChange={e => setWalkIn({ ...walkIn, fullName: e.target.value })} /></label>
        <label className="form-group" style={{ marginBottom: 0 }}>Số điện thoại<input className="form-input" maxLength={20} value={walkIn.phone} onChange={e => setWalkIn({ ...walkIn, phone: e.target.value })} placeholder="09…" /></label>
        <label className="form-group" style={{ marginBottom: 0 }}>Căn hộ<input className="form-input" required maxLength={20} value={walkIn.apartmentCode} onChange={e => setWalkIn({ ...walkIn, apartmentCode: e.target.value })} placeholder="A1-101" /></label>
        <label className="form-group" style={{ marginBottom: 0 }}>Biển số<input className="form-input" maxLength={20} value={walkIn.plateNumber} onChange={e => setWalkIn({ ...walkIn, plateNumber: e.target.value })} placeholder="Không bắt buộc" /></label>
        <label className="form-group" style={{ marginBottom: 0 }}>Hiệu lực đến<input className="form-input" type="datetime-local" required value={walkIn.validToLocal} onChange={e => setWalkIn({ ...walkIn, validToLocal: e.target.value })} /></label>
        <button className="btn btn-primary" type="submit" disabled={creating || chiXem}>{creating ? <RefreshCw className="w-4 h-4 spin" /> : <UserPlus className="w-4 h-4" />} Tạo lượt</button>
      </form>
    </section>

    <section className="glass-panel" style={panelStyle}>
      <h2 style={h2Style}><Phone className="w-4 h-4" style={{ color: 'var(--warning-color)' }} /> Đang chờ cư dân xác nhận <span style={{ color: 'var(--text-muted)', fontSize: '.8rem', fontWeight: 400 }}>· tự cập nhật 5 giây</span></h2>
      {pending.length ? pending.map(v => <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '.8rem 0', borderTop: '1px solid var(--surface-border)', flexWrap: 'wrap' }}>
        <div><b>{v.fullName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>Căn {v.apartmentCode}{v.phone ? ` · ${v.phone}` : ''} · tạo {timeText(v.validFrom)}</small>
          {v.status === 'TU_CHOI' && <small style={{ display: 'block', color: 'var(--danger-color)' }}>Từ chối: {v.rejectReason}</small>}</div>
        <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {v.status === 'CHO_DUYET' && <>
            <span className="badge badge-warning">Chờ cư dân</span>
            <button className="btn btn-secondary" disabled={busyId === v.id || chiXem} onClick={() => confirmByPhone(v)}><Phone className="w-4 h-4" /> Đã xác nhận qua điện thoại</button>
            <button className="btn btn-secondary" disabled={busyId === v.id || chiXem} onClick={() => rejectForResident(v)}><XCircle className="w-4 h-4" /> Từ chối hộ</button>
            <button className="btn btn-secondary" disabled={busyId === v.id || chiXem} onClick={() => void act(v, () => visitorsApi.cancel(v.id), 'Đã hủy lượt khách.')}>Hủy</button>
          </>}
          {v.status === 'HIEU_LUC' && <>
            <span className="badge badge-success">{v.approvalMethod === 'BAO_VE_GOI_DIEN' ? 'Đã xác nhận qua điện thoại' : 'Cư dân đã đồng ý'}</span>
            <button className="btn btn-primary" disabled={scanning || chiXem} onClick={() => void scan(v.code, 'IN')}><LogIn className="w-4 h-4" /> Cho vào</button>
          </>}
          {v.status === 'TU_CHOI' && <button className="btn btn-secondary" onClick={() => setHidden(h => new Set(h).add(v.id))}>Ẩn</button>}
        </div>
      </div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Không có khách vãng lai đang chờ.</p>}
    </section>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>
      <section className="glass-panel" style={panelStyle}>
        <h2 style={h2Style}><Users2 className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Khách đăng ký hôm nay</h2>
        {today.length ? today.map(v => <div key={v.id} style={{ padding: '.6rem 0', borderTop: '1px solid var(--surface-border)' }}><b>{v.fullName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>Căn {v.apartmentCode} · {timeText(v.validFrom)} – {timeText(v.validTo)}{v.plateNumber ? ` · ${v.plateNumber}` : ''}</small></div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Hôm nay chưa có khách đăng ký trước.</p>}
      </section>
      <section className="glass-panel" style={panelStyle}>
        <h2 style={h2Style}><LogOut className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Đang trong tòa <span style={{ color: 'var(--text-muted)', fontSize: '.8rem', fontWeight: 400 }}>· {inside.length}</span></h2>
        {inside.length ? inside.map(v => <div key={v.code} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '.6rem 0', borderTop: '1px solid var(--surface-border)' }}>
          <div><b>{v.fullName}</b>{v.quaDem && <span className="badge badge-primary" style={{ marginLeft: '.4rem' }}>Qua đêm</span>}<small style={{ display: 'block', color: 'var(--text-muted)' }}>Căn {v.apartmentCode ?? '—'} · vào {timeText(v.enteredAt)}{v.quaDem && v.validTo ? ` · hạn ra ${timeText(v.validTo)}` : ''}</small>
            {v.overdue && <small style={{ display: 'block', color: 'var(--warning-color)' }}>⚠ Quá giờ, chưa ra</small>}</div>
          <button className="btn btn-secondary" disabled={scanning || chiXem} onClick={() => void scan(v.code, 'OUT')}><LogOut className="w-4 h-4" /> Ghi ra</button>
        </div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Không có khách trong tòa.</p>}
      </section>
    </div>
  </div>;
}
