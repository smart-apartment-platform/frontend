import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Phone, Plus, QrCode, UserRound, Users, X } from 'lucide-react';
import { visitorsApi, type Visitor } from '../../api/visitors';
import { startTicker } from '../../components/emergency/pollTicker';
import { Alert, Badge, EmptyState, Field, Modal, Panel, useConfirm, useToast } from '../../components/ui';
import { endOfToday, guestStatus, timeRangeText } from './khachNhan';

function pad2(n: number) { return String(n).padStart(2, '0'); }
function toLocalInput(d: Date) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
const emptyGuestForm = () => ({ fullName: '', phone: '', plateNumber: '', fromLocal: toLocalInput(new Date()), toLocal: toLocalInput(endOfToday()), quaDem: false, cccd: '', soDem: 1 });
// Qua đêm: hạn ra = lúc vào + N×24h (đúng N đêm theo lịch, không quá 7 ngày).
function overnightEnd(fromLocal: string, nights: number) { return new Date(new Date(fromLocal).getTime() + nights * 24 * 3600 * 1000); }
const errorText = (err: unknown, fallback: string) => err instanceof Error ? err.message : fallback;

/** QR chỉ chứa chuỗi mã — đúng thứ ô "Quét mã khách" của bảo vệ đọc ra. */
function GuestQr({ visitor, onClose }: { visitor: Visitor; onClose: () => void }) {
  const [src, setSrc] = useState('');
  useEffect(() => { let alive = true; QRCode.toDataURL(visitor.code, { width: 240, margin: 1 }).then(url => { if (alive) setSrc(url); }).catch(() => { if (alive) setSrc(''); }); return () => { alive = false; }; }, [visitor.code]);
  return <Modal title={`Mã ra vào cho ${visitor.fullName}`} icon={<QrCode className="w-5 h-5" />} onClose={onClose} width={420}
    footer={<button className="btn btn-secondary btn-block" type="button" onClick={onClose}><X className="w-4 h-4" /> Đóng</button>}>
    <div className="stack items-center text-center">
      <div className="cd-qr">{src ? <img src={src} alt={`QR mã ${visitor.code}`} width={240} height={240} /> : <span>Đang tạo QR…</span>}</div>
      <div className="cd-code">{visitor.code}</div>
      <p className="text-sm text-muted m-0">Gửi mã này cho khách. Bảo vệ quét QR hoặc gõ mã tại cổng.</p>
      <p className="text-sm text-muted m-0">Hiệu lực: {timeRangeText(visitor)} · vào/ra nhiều lần trong thời gian hiệu lực</p>
    </div>
  </Modal>;
}

export function VisitorPage({ guests, setGuests }: { guests: Visitor[]; setGuests: (v: Visitor[]) => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [formError, setFormError] = useState('');
  const [qrId, setQrId] = useState('');
  const [rejecting, setRejecting] = useState<Visitor | null>(null);
  const [reason, setReason] = useState('');
  const [form, setForm] = useState(emptyGuestForm);
  const waiting = guests.filter(v => v.createdBy === 'BAO_VE' && v.status === 'CHO_DUYET' && !v.expired);
  const qrVisitor = guests.find(v => v.id === qrId && v.status === 'HIEU_LUC' && !v.expired);

  async function reload() { setGuests(await visitorsApi.mine()); }

  // Poll 5 giây thay cho WebSocket (chưa có): quản lý duyệt hay bảo vệ tạo khách vãng lai thì
  // cư dân thấy ngay, không phải F5. Lỗi mạng thì giữ danh sách cũ, nhịp sau thử lại.
  useEffect(() => {
    const poll = () => { visitorsApi.mine().then(setGuests).catch(() => undefined); };
    const stop = startTicker(5000, poll);
    const onVisible = () => { if (document.visibilityState === 'visible') poll(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { stop(); document.removeEventListener('visibilitychange', onVisible); };
  }, [setGuests]);

  // [PL2 T05 - Trần Đoàn Khỏe] Cư dân đăng ký lượt thăm trong ngày hoặc qua đêm.
  async function submit(e: FormEvent) {
    e.preventDefault(); setSaving(true); setFormError('');
    try {
      await visitorsApi.create({
        fullName: form.fullName.trim(),
        // Nếu cư dân bỏ trống số điện thoại hoặc biển số, gửi null để thể hiện chưa cung cấp thông tin.
        phone: form.phone.trim() || null,
        plateNumber: form.plateNumber.trim() || null,
        apartmentCode: null, // backend lấy căn từ hồ sơ cư dân, không tin thân request
        // Chuyển giờ địa phương sang chuỗi ISO theo UTC để máy chủ nhận đúng thời điểm bắt đầu.
        validFrom: new Date(form.fromLocal).toISOString(),
        // Khách qua đêm có giờ kết thúc tính theo số đêm. Khách trong ngày dùng giờ kết thúc đã chọn.
        validTo: (form.quaDem ? overnightEnd(form.fromLocal, form.soDem) : new Date(form.toLocal)).toISOString(),
        note: null,
        quaDem: form.quaDem,
        // Chỉ gửi CCCD khi đăng ký qua đêm, kể cả khi ô này còn giá trị từ lần nhập trước.
        cccdKhach: form.quaDem ? form.cccd.trim() : null,
      });
      setForm(emptyGuestForm());
      setOpen(false);
      toast.success('Đã gửi đăng ký khách, chờ ban quản lý duyệt.');
      await reload();
    } catch (err) { setFormError(errorText(err, 'Không thể đăng ký khách.')); }
    finally { setSaving(false); }
  }

  async function act(id: string, run: () => Promise<unknown>) {
    setBusyId(id);
    try { await run(); }
    catch (err) { toast.error(errorText(err, 'Không kết nối được máy chủ.')); }
    finally { setBusyId(''); await reload().catch(() => undefined); }
  }
  // Lý do từ chối nhập trong hộp thoại (thay hộp prompt của trình duyệt); bỏ trống thì không gửi.
  function submitReject(e: FormEvent) {
    e.preventDefault();
    const v = rejecting; const text = reason.trim();
    if (!v || !text) return;
    setRejecting(null); setReason('');
    void act(v.id, () => visitorsApi.decide(v.id, { decision: 'TU_CHOI', reason: text }));
  }
  async function cancel(v: Visitor) {
    if (await confirm({ title: `Hủy lượt khách ${v.fullName}?`, message: 'Mã ra vào của khách sẽ không dùng được nữa.', confirmText: 'Hủy lượt khách', tone: 'danger' })) void act(v.id, () => visitorsApi.cancel(v.id));
  }
  const openForm = () => { setFormError(''); setOpen(true); };

  return <div className="stack-lg">
    <div className="row cd-actions-stack">
      <p className="text-sm text-muted flex-1 m-0">Đăng ký khách trước để ban quản lý duyệt; duyệt xong mở QR gửi cho khách. Giao hàng do bảo vệ lập phiếu và xử lý riêng tại chốt.</p>
      <button type="button" className="btn btn-primary" onClick={openForm}><Plus className="w-4 h-4" /> Đăng ký khách</button>
    </div>

    {waiting.length > 0 && <Panel title="Khách đang chờ bạn xác nhận" icon={<Phone className="w-4 h-4 text-warning" />}>
      <Alert tone="warning">Khách đang đứng ở quầy bảo vệ và nói đến thăm căn của bạn.</Alert>
      {waiting.map(v => <div key={v.id} className="list-row flex-wrap">
        <div className="flex-1"><div className="font-semibold">{v.fullName}</div><div className="text-xs text-muted">{[v.phone, v.plateNumber].filter(Boolean).join(' · ') || 'Không có SĐT'} · đến {new Date(v.validTo).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</div></div>
        <div className="row gap-1">
          <button type="button" className="btn btn-success" disabled={busyId === v.id} onClick={() => void act(v.id, () => visitorsApi.decide(v.id, { decision: 'DUYET' }))}><CheckCircle2 className="w-4 h-4" /> Cho vào</button>
          <button type="button" className="btn btn-outline-danger" disabled={busyId === v.id} onClick={() => { setReason(''); setRejecting(v); }}><X className="w-4 h-4" /> Từ chối</button>
        </div>
      </div>)}
    </Panel>}

    <Panel title="Lịch sử khách thăm" icon={<Users className="w-4 h-4 text-accent" />}>
      {guests.length ? guests.map(v => {
        const s = guestStatus(v); const usable = v.status === 'HIEU_LUC' && !v.expired;
        const cancellable = v.createdBy === 'CU_DAN' && (v.status === 'CHO_DUYET' || v.status === 'HIEU_LUC') && !v.expired;
        const phu = [v.phone, v.plateNumber].filter(Boolean).join(' · ') + (v.createdBy === 'BAO_VE' ? ' · Vãng lai' : '');
        return <div key={v.id} className="list-row flex-wrap items-start">
          <div className="flex-1 stack-sm gap-1">
            <div className="row gap-1"><span className="font-semibold">{v.fullName}</span><Badge tone={s.tone}>{s.label}</Badge>{v.quaDem && <Badge tone="primary">Qua đêm · {v.soDem} đêm</Badge>}</div>
            <div className="text-xs text-muted">{timeRangeText(v)}</div>
            {phu && <div className="text-xs text-muted">{phu}</div>}
            {v.status === 'TU_CHOI' && v.rejectReason && <div className="text-xs text-danger">Lý do: {v.rejectReason}</div>}
            {!usable && <div className="text-xs text-muted mono">{v.code}</div>}
          </div>
          <div className="row gap-1">
            {usable && <button type="button" className="btn btn-primary btn-sm" onClick={() => setQrId(v.id)}><QrCode className="w-4 h-4" /> Xem QR</button>}
            {cancellable && <button type="button" className="btn btn-ghost btn-sm" disabled={busyId === v.id} onClick={() => void cancel(v)}>Hủy</button>}
          </div>
        </div>;
      }) : <EmptyState icon={<Users className="w-5 h-5" />} title="Chưa có lượt khách thăm nào" description="Đăng ký trước để khách vào cổng nhanh bằng mã QR." action={<button type="button" className="btn btn-primary" onClick={openForm}><Plus className="w-4 h-4" /> Đăng ký khách</button>} />}
    </Panel>

    {open && <Modal title="Đăng ký khách thăm" icon={<UserRound className="w-5 h-5" />} onClose={() => setOpen(false)}
      footer={<><button className="btn btn-secondary" type="button" onClick={() => setOpen(false)}>Hủy</button><button className="btn btn-primary" disabled={saving} type="submit" form="cd-guest-form">{saving ? 'Đang gửi…' : 'Gửi đăng ký'}</button></>}>
      <form id="cd-guest-form" onSubmit={submit} className="form-grid">
        <Field label="Họ tên khách" htmlFor="cd-g-name" required><input id="cd-g-name" className="form-input" required maxLength={100} value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} placeholder="Ví dụ: Nguyễn Văn A" /></Field>
        <Field label="Số điện thoại" htmlFor="cd-g-phone" required><input id="cd-g-phone" className="form-input" type="tel" required maxLength={20} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Biển số xe" htmlFor="cd-g-plate"><input id="cd-g-plate" className="form-input" maxLength={20} value={form.plateNumber} onChange={e => setForm({ ...form, plateNumber: e.target.value })} placeholder="Không bắt buộc" /></Field>
        <Field label="Từ lúc" htmlFor="cd-g-from" required><input id="cd-g-from" className="form-input" type="datetime-local" required value={form.fromLocal} onChange={e => setForm({ ...form, fromLocal: e.target.value })} /></Field>
        <label className="cd-check span-2"><input type="checkbox" checked={form.quaDem} onChange={e => setForm({ ...form, quaDem: e.target.checked })} /> Ở qua đêm</label>
        {form.quaDem ? <>
          <Field label="CCCD của khách" htmlFor="cd-g-cccd" required><input id="cd-g-cccd" className="form-input" required inputMode="numeric" pattern="[0-9]{12}" maxLength={12} value={form.cccd} onChange={e => setForm({ ...form, cccd: e.target.value.replace(/\D/g, '') })} placeholder="12 chữ số" /></Field>
          <Field label="Số đêm" htmlFor="cd-g-nights" hint={`Hết hạn: ${timeRangeText({ validFrom: new Date(form.fromLocal).toISOString(), validTo: overnightEnd(form.fromLocal, form.soDem).toISOString() }).split(' – ')[1]}`}><select id="cd-g-nights" className="form-input" value={form.soDem} onChange={e => setForm({ ...form, soDem: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n} đêm</option>)}</select></Field>
        </> : <Field label="Đến lúc" htmlFor="cd-g-to" required><input id="cd-g-to" className="form-input" type="datetime-local" required min={form.fromLocal} value={form.toLocal} onChange={e => setForm({ ...form, toLocal: e.target.value })} /></Field>}
        {formError && <div className="form-error span-2" role="alert">{formError}</div>}
      </form>
    </Modal>}

    {rejecting && <Modal title={`Từ chối khách ${rejecting.fullName}?`} icon={<X className="w-5 h-5 text-danger" />} onClose={() => setRejecting(null)}
      footer={<><button className="btn btn-secondary" type="button" onClick={() => setRejecting(null)}>Quay lại</button><button className="btn btn-danger" type="submit" form="cd-reject-form" disabled={!reason.trim()}>Từ chối</button></>}>
      <form id="cd-reject-form" onSubmit={submitReject}>
        <Field label="Lý do từ chối" htmlFor="cd-reject-reason" required><textarea id="cd-reject-reason" className="form-input" rows={3} required value={reason} onChange={e => setReason(e.target.value)} /></Field>
      </form>
    </Modal>}

    {qrVisitor && <GuestQr visitor={qrVisitor} onClose={() => setQrId('')} />}
  </div>;
}
