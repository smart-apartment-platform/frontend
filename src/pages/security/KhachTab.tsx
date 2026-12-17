import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, Camera, CameraOff, CheckCircle2, LogIn, LogOut, Phone, RefreshCw, UserPlus, Users2, XCircle } from 'lucide-react';
import { QuetQrCamera } from './QuetQrCamera';
import { accessApi, type GateScanResult, type InsideVisitor } from '../../api/access';
import { visitorsApi, type Visitor } from '../../api/visitors';
import { ApiError } from '../../api/client';
import { Alert, Badge, EmptyState, Field, Modal, Panel, Skeleton } from '../../components/ui';
import { errorText, timeText, useSecurityOutlet } from './shared';
import { Verdict } from './Verdict';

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
  'khach dang o trong toa': 'Khách đang ở trong tòa, cần ghi ra trước',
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
  const [loaded, setLoaded] = useState(false);
  const [loi, setLoi] = useState('');
  const [hoi, setHoi] = useState<{ kind: 'xacNhan' | 'tuChoi'; v: Visitor; note: string; reason: string } | null>(null);

  const loadSeq = useRef(0);
  // [PL2 T05 - Trần Đoàn Khỏe] Bảo vệ đối chiếu khách đăng ký tại chốt với lịch sử vào.
  const load = useCallback(async (quiet = false) => {
    const seq = ++loadSeq.current;
    try {
      const { from, to } = dayRange();
      // Lấy hai danh sách đăng ký trong ngày, khách đang trong tòa và lịch sử quét để đối chiếu mã.
      const [w, t, i, ev] = await Promise.all([
        visitorsApi.listAll({ createdBy: 'BAO_VE', from, to }),
        visitorsApi.listAll({ createdBy: 'CU_DAN', status: 'HIEU_LUC', from, to }),
        accessApi.gateInside(),
        accessApi.events(),
      ]);
      if (seq !== loadSeq.current) return; // đã có lần nạp mới hơn, bỏ kết quả cũ
      setWalkIns(w); setToday(t); setInside(i);
      // events() chỉ trả 100 sự kiện mới nhất; mã vào quá xa được bù bằng enteredThisSession khi quét báo "đang trong tòa".
      setEnteredCodes(new Set(ev
        // Chỉ ghi nhớ mã của lượt quét vào được chấp nhận. Bỏ qua lượt ra và lượt bị từ chối.
        .filter(e => e.direction === 'IN' && e.decision === 'ALLOWED' && e.accessMethod === 'GATE_SCAN')
        .map(e => e.identifier.replace(/[\s-]/g, '').toUpperCase())));
      setLoi(''); setLoaded(true);
    } catch (err) { if (!quiet) { setLoi(errorText(err)); setLoaded(true); } }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp theo refreshKey của layout
  useEffect(() => { void load(); }, [refreshKey]);
  // Khách vãng lai đứng chờ ở quầy: hỏi lại mỗi 5 giây khi tab đang mở.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ đặt hẹn giờ một lần
  useEffect(() => { const t = window.setInterval(() => { if (!document.hidden) void load(true); }, 5_000); return () => window.clearInterval(t); }, []);

  const insideCodes = useMemo(() => new Set(inside.map(v => v.code)), [inside]);
  const pending = walkIns.filter(v => !hidden.has(v.id) && (
    v.status === 'CHO_DUYET'
    // Mã còn hạn chỉ được giữ nếu cả ba nguồn đều chưa ghi nhận khách đã vào.
    || (v.status === 'HIEU_LUC' && !v.expired && !insideCodes.has(v.code) && !enteredCodes.has(v.code) && !enteredThisSession.has(v.code))
    || v.status === 'TU_CHOI'));

  // [PL2 T07 - Trần Đoàn Khỏe] Kiểm tra mã nhập tay và mã QR theo cùng một quy trình.
  async function scan(rawCode: string, dir: 'IN' | 'OUT') {
    setScanning(true); setResult(null);
    // Chuẩn hóa để so sánh mã. Ví dụ ab-12 và AB 12 đều được lưu trong phiên dưới dạng AB12.
    const norm = rawCode.replace(/[\s-]/g, '').toUpperCase();
    try {
      // Gửi mã gốc kèm chiều IN hoặc OUT để máy chủ quyết định có cho qua ở chiều đó hay không.
      const r = await accessApi.gateScan(rawCode, dir);
      // API có thể trả HTTP 200 nhưng vẫn từ chối lượt quét. Dùng r.allowed để chọn kết quả hiển thị.
      setResult({ ...r, direction: dir, kind: r.allowed ? 'allowed' : 'denied', code: norm, at: new Date() });
      // Nếu máy chủ báo khách đã ở trong tòa, bỏ lượt này khỏi hàng chờ dù lần quét vào vừa bị từ chối.
      if ((r.allowed && dir === 'IN') || (dir === 'IN' && r.reason === 'khach dang o trong toa')) setEnteredThisSession(s => new Set(s).add(norm));
      await load();
    } catch (err) {
      // Khi gọi API gặp lỗi, cho phép camera đọc lại mã để bảo vệ có thể thử lại.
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
        // Với khách đến trực tiếp, bảo vệ phải nhập mã căn cần liên hệ để gửi yêu cầu cho đúng cư dân.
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

  /** Hộp thoại hỏi "đã gọi ai" (và lý do từ chối) — thay window.prompt, dễ gõ trên tablet. */
  function confirmByPhone(v: Visitor) { setHoi({ kind: 'xacNhan', v, note: '', reason: '' }); }
  function rejectForResident(v: Visitor) { setHoi({ kind: 'tuChoi', v, note: '', reason: '' }); }
  function guiHoi(e: FormEvent) {
    e.preventDefault();
    if (!hoi) return;
    const note = hoi.note.trim(), reason = hoi.reason.trim();
    // Luôn ghi lại đã liên hệ với ai. Nếu cư dân từ chối, bảo vệ phải ghi thêm lý do.
    if (!note || (hoi.kind === 'tuChoi' && !reason)) return;
    const v = hoi.v;
    setHoi(null);
    if (hoi.kind === 'xacNhan') void act(v, () => visitorsApi.decide(v.id, { decision: 'DUYET', note }), 'Đã ghi nhận xác nhận qua điện thoại.');
    else void act(v, () => visitorsApi.decide(v.id, { decision: 'TU_CHOI', reason, note }), 'Đã ghi nhận cư dân từ chối.');
  }

  // Tách lỗi kết nối cần thử lại khỏi trường hợp máy chủ đã kiểm tra mã và từ chối cho qua.
  const verdictTone = result?.kind === 'allowed' ? 'allow' : result?.kind === 'error' ? 'pending' : 'deny';
  const resultText = result && (result.kind === 'allowed'
    ? (result.direction === 'IN' ? 'CHO VÀO' : 'ĐÃ GHI RA')
    : result.kind === 'error' ? 'LỖI – THỬ LẠI' : 'TỪ CHỐI');

  return <div className="stack-lg">
    {loi && <Alert tone="danger" title="Không tải được danh sách khách" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>{loi}</Alert>}

    <Panel title="Quét mã khách" icon={<LogIn className="w-4 h-4 text-accent" />}>
      <form onSubmit={submitCode} className="row items-end">
        <div role="group" aria-label="Chiều" className="row sec-tight nowrap">
          <button type="button" aria-pressed={direction === 'IN'} className={`btn ${direction === 'IN' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setDirection('IN')}><LogIn className="w-4 h-4" /> Vào</button>
          <button type="button" aria-pressed={direction === 'OUT'} className={`btn ${direction === 'OUT' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setDirection('OUT')}><LogOut className="w-4 h-4" /> Ra</button>
        </div>
        <Field label="Mã khách" htmlFor="khach-ma" className="m-0 flex-1"><input id="khach-ma" className="form-input" value={code} onChange={e => setCode(e.target.value)} placeholder="Gõ mã 12 ký tự, có hay không có gạch đều được" autoComplete="off" /></Field>
        <button className="btn btn-primary" type="submit" disabled={scanning || chiXem}>{scanning ? <RefreshCw className="w-4 h-4 spin" /> : <CheckCircle2 className="w-4 h-4" />} Kiểm tra</button>
        <button type="button" className="btn btn-secondary" disabled={chiXem} onClick={() => setCameraOn(on => !on)}>
          {cameraOn ? <><CameraOff className="w-4 h-4" /> Tắt camera</> : <><Camera className="w-4 h-4" /> Mở camera quét QR</>}
        </button>
      </form>
      {cameraOn && <QuetQrCamera paused={scanning} direction={direction} resetKey={cameraReset} onCode={qr => void scan(qr, direction)} />}
      {result && <div className="mt-6">
        <Verdict tone={verdictTone}
          icon={result.kind === 'error' ? <AlertTriangle aria-hidden /> : undefined}
          title={resultText}
          name={result.kind === 'error' ? result.reason : `${result.fullName ?? 'Không rõ tên'}${result.apartmentCode ? ` · Căn ${result.apartmentCode}` : ''}`}
          meta={result.kind === 'denied' && result.reason ? (LY_DO_QUET[result.reason] ?? result.reason) : undefined}>
          <span className="verdict-meta">Mã {result.code ? `${result.code.slice(0, 4)}…` : '(trống)'} · {result.at.toLocaleTimeString('vi-VN')}</span>
        </Verdict>
      </div>}
    </Panel>

    <Panel title="Tạo khách vãng lai" icon={<UserPlus className="w-4 h-4 text-accent" />}>
      <form onSubmit={createWalkIn} className="sec-form-row">
        <Field label="Họ tên" htmlFor="vl-ten" required className="m-0"><input id="vl-ten" className="form-input" required maxLength={100} value={walkIn.fullName} onChange={e => setWalkIn({ ...walkIn, fullName: e.target.value })} /></Field>
        <Field label="Số điện thoại" htmlFor="vl-sdt" className="m-0"><input id="vl-sdt" className="form-input" type="tel" maxLength={20} value={walkIn.phone} onChange={e => setWalkIn({ ...walkIn, phone: e.target.value })} placeholder="09…" /></Field>
        <Field label="Căn hộ" htmlFor="vl-can-ho" required className="m-0"><input id="vl-can-ho" className="form-input" required maxLength={20} value={walkIn.apartmentCode} onChange={e => setWalkIn({ ...walkIn, apartmentCode: e.target.value })} placeholder="A1-101" /></Field>
        <Field label="Biển số" htmlFor="vl-bien-so" className="m-0"><input id="vl-bien-so" className="form-input" maxLength={20} value={walkIn.plateNumber} onChange={e => setWalkIn({ ...walkIn, plateNumber: e.target.value })} placeholder="Không bắt buộc" /></Field>
        <Field label="Hiệu lực đến" htmlFor="vl-hieu-luc" required className="m-0"><input id="vl-hieu-luc" className="form-input" type="datetime-local" required value={walkIn.validToLocal} onChange={e => setWalkIn({ ...walkIn, validToLocal: e.target.value })} /></Field>
        <button className="btn btn-primary" type="submit" disabled={creating || chiXem}>{creating ? <RefreshCw className="w-4 h-4 spin" /> : <UserPlus className="w-4 h-4" />} Tạo lượt</button>
      </form>
    </Panel>

    <Panel className={pending.some(v => v.status === 'HIEU_LUC') ? 'is-urgent' : ''} title="Đang chờ cư dân xác nhận" icon={<Phone className="w-4 h-4 text-warning" />} actions={<span className="text-xs text-muted">Tự cập nhật 5 giây</span>}>
      {!loaded ? <Skeleton lines={3} />
        : pending.length ? pending.map(v => <div key={v.id} className="list-row flex-wrap">
          <div className="flex-1">
            <b>{v.fullName}</b>
            <span className="sec-sub">Căn {v.apartmentCode}{v.phone ? ` · ${v.phone}` : ''} · tạo {timeText(v.validFrom)}</span>
            {v.status === 'TU_CHOI' && <span className="sec-sub text-danger">Từ chối: {v.rejectReason}</span>}
          </div>
          <div className="row sec-tight">
            {v.status === 'CHO_DUYET' && <>
              <Badge tone="warning">Chờ cư dân</Badge>
              <button className="btn btn-secondary" disabled={busyId === v.id || chiXem} onClick={() => confirmByPhone(v)}><Phone className="w-4 h-4" /> Đã xác nhận qua điện thoại</button>
              <button className="btn btn-outline-danger" disabled={busyId === v.id || chiXem} onClick={() => rejectForResident(v)}><XCircle className="w-4 h-4" /> Từ chối hộ</button>
              <button className="btn btn-ghost" disabled={busyId === v.id || chiXem} onClick={() => void act(v, () => visitorsApi.cancel(v.id), 'Đã hủy lượt khách.')}>Hủy</button>
            </>}
            {v.status === 'HIEU_LUC' && <>
              <Badge tone="success">{v.approvalMethod === 'BAO_VE_GOI_DIEN' ? 'Đã xác nhận qua điện thoại' : 'Cư dân đã đồng ý'}</Badge>
              <button className="btn btn-success btn-lg" disabled={scanning || chiXem} onClick={() => void scan(v.code, 'IN')}><LogIn className="w-5 h-5" /> Cho vào</button>
            </>}
            {v.status === 'TU_CHOI' && <button className="btn btn-secondary" onClick={() => setHidden(h => new Set(h).add(v.id))}>Ẩn</button>}
          </div>
        </div>)
        : !loi && <EmptyState icon={<Users2 className="w-5 h-5" />} title="Không có khách vãng lai đang chờ" description="Tạo lượt ở khối trên; cư dân đồng ý xong khách sẽ hiện nút Cho vào." />}
    </Panel>

    <div className="grid-2 items-start">
      <Panel title="Khách đăng ký hôm nay" icon={<Users2 className="w-4 h-4 text-accent" />}>
        {!loaded ? <Skeleton lines={3} />
          : today.length ? today.map(v => <div key={v.id} className="list-row"><div className="flex-1"><b>{v.fullName}</b><span className="sec-sub">Căn {v.apartmentCode} · {timeText(v.validFrom)} – {timeText(v.validTo)}{v.plateNumber ? ` · ${v.plateNumber}` : ''}</span></div></div>)
          : !loi && <EmptyState icon={<Users2 className="w-5 h-5" />} title="Hôm nay chưa có khách đăng ký trước" description="Khách do cư dân đăng ký trong ngày sẽ hiện ở đây." />}
      </Panel>
      <Panel title="Đang trong tòa" icon={<LogOut className="w-4 h-4 text-accent" />} actions={<Badge tone="neutral">{inside.length}</Badge>}>
        {!loaded ? <Skeleton lines={3} />
          : inside.length ? inside.map(v => <div key={v.code} className="list-row">
            <div className="flex-1">
              <b>{v.fullName}</b>{v.quaDem && <> <Badge tone="primary">Qua đêm</Badge></>}
              <span className="sec-sub">Căn {v.apartmentCode ?? '—'} · vào {timeText(v.enteredAt)}{v.quaDem && v.validTo ? ` · hạn ra ${timeText(v.validTo)}` : ''}</span>
              {v.overdue && <span className="sec-sub text-warning"><AlertTriangle className="w-3 h-3" /> Quá giờ, chưa ra</span>}
            </div>
            <button className="btn btn-secondary" disabled={scanning || chiXem} onClick={() => void scan(v.code, 'OUT')}><LogOut className="w-4 h-4" /> Ghi ra</button>
          </div>)
          : !loi && <EmptyState icon={<LogOut className="w-5 h-5" />} title="Không có khách trong tòa" description="Khách quét mã vào sẽ hiện ở đây cho tới khi ghi ra." />}
      </Panel>
    </div>

    {hoi && <Modal title={hoi.kind === 'xacNhan' ? `Xác nhận qua điện thoại — ${hoi.v.fullName}` : `Cư dân từ chối — ${hoi.v.fullName}`}
      icon={hoi.kind === 'xacNhan' ? <Phone className="w-5 h-5 text-accent" /> : <XCircle className="w-5 h-5 text-danger" />}
      width={460} onClose={() => setHoi(null)}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={() => setHoi(null)}>Hủy</button>
        <button type="submit" form="khach-hoi" className={`btn ${hoi.kind === 'xacNhan' ? 'btn-success' : 'btn-danger'}`}
          disabled={!hoi.note.trim() || (hoi.kind === 'tuChoi' && !hoi.reason.trim())}>
          {hoi.kind === 'xacNhan' ? 'Ghi nhận đồng ý' : 'Ghi nhận từ chối'}
        </button>
      </>}>
      <form id="khach-hoi" onSubmit={guiHoi}>
        {hoi.kind === 'tuChoi' && <Field label="Lý do cư dân từ chối" htmlFor="khach-ly-do" required><input id="khach-ly-do" className="form-input" autoFocus value={hoi.reason} onChange={e => setHoi({ ...hoi, reason: e.target.value })} /></Field>}
        <Field label="Đã gọi xác nhận với ai?" htmlFor="khach-goi-ai" required hint="Ví dụ: chị Lan 0905…"><input id="khach-goi-ai" className="form-input" value={hoi.note} onChange={e => setHoi({ ...hoi, note: e.target.value })} /></Field>
      </form>
    </Modal>}
  </div>;
}
