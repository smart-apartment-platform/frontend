import { Component, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { FormEvent, ReactNode } from 'react';
import { Bell, Bot, Building2, CalendarDays, CheckCircle2, Phone, Plus, QrCode, RefreshCw, Send, UserRound, Users, X } from 'lucide-react';
import { useAuth } from '../auth/useAuth';
import { residentsApi, type ResidentProfile } from '../api/residents';
import { visitorsApi, type Visitor } from '../api/visitors';
import { residentPortalApi, type ResidentApartmentView, type ResidentBooking, type ResidentFacility, type ResidentNotification, type ResidentRequest } from '../api/residentPortal';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { startTicker } from '../components/emergency/pollTicker';
import { NAV_BADGES_REFRESH } from '../components/useNavBadges';
import { ResidentParcelSection } from './ResidentParcelSection';
import { RequestPage } from './resident/YeuCauPhanAnh';
import { LichSapToi } from './resident/LichSapToi';
import { Panel, Status, Empty } from './resident/ui';
import { dateText, statusLabel } from './resident/dinhDang';
import { endOfToday, guestStatus, timeRangeText } from './resident/khachNhan';

export type ResidentSection = 'apartment' | 'visitor' | 'parcels' | 'requests' | 'notifications' | 'facility' | 'assistant';
const today = new Date().toISOString().slice(0, 10);
function dateTimeText(value: string) { return new Date(value).toLocaleString('vi-VN'); }


export function ResidentPortalPage({ section }: { section: ResidentSection }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<ResidentProfile | null>(null); const [apartmentData, setApartmentData] = useState<ResidentApartmentView | null>(null); const [guests, setGuests] = useState<Visitor[]>([]); const [requests, setRequests] = useState<ResidentRequest[]>([]); const [notifications, setNotifications] = useState<ResidentNotification[]>([]); const [facilities, setFacilities] = useState<ResidentFacility[]>([]); const [bookings, setBookings] = useState<ResidentBooking[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [retryKey, setRetryKey] = useState(0);
  useEffect(() => {
    setLoading(true); setError('');
    const sectionLoad = section === 'apartment' ? residentPortalApi.apartment().then(setApartmentData) : section === 'visitor' ? visitorsApi.mine().then(setGuests) : section === 'requests' ? residentPortalApi.requests().then(setRequests) : section === 'notifications' ? residentPortalApi.notifications().then(setNotifications) : section === 'facility' ? Promise.all([residentPortalApi.facilities(), residentPortalApi.bookings()]).then(([f, b]) => { setFacilities(f); setBookings(b); }) : Promise.resolve();
    Promise.allSettled([residentsApi.getMe(), sectionLoad]).then(([p, s]) => { if (p.status === 'fulfilled') setProfile(p.value); if (s.status === 'rejected') setError(s.reason instanceof Error ? s.reason.message : 'Không thể tải dữ liệu cư dân.'); setLoading(false); });
  }, [section, retryKey]);
  const displayName = profile?.fullName ?? user?.username ?? 'Cư dân'; const apartment = profile?.apartmentCode ?? '—';
  const pageTitle: Record<ResidentSection, string> = { apartment: 'Thông tin căn hộ', visitor: 'Khách thăm', parcels: 'Đơn hàng', requests: 'Yêu cầu dịch vụ', notifications: 'Thông báo', facility: 'Tiện ích cư dân', assistant: 'Trợ lý SmartRes' };
  return <div className="fade-in"><div className="page-header"><div><h1 style={{ marginBottom: '.25rem' }}>{pageTitle[section]}</h1><p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Xin chào <b style={{ color: 'var(--text-primary)' }}>{displayName}</b> · Căn hộ {apartment}</p></div></div>{error && <Panel><div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', color: 'var(--danger-color)' }}><span style={{ flex: 1 }}>{error}</span><button className="btn btn-secondary" onClick={() => setRetryKey(key => key + 1)} disabled={loading}><RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Thử lại</button></div></Panel>}<SectionBoundary key={section}>{loading ? <Empty>Đang tải không gian cư dân…</Empty> : section === 'apartment' ? <Apartment data={apartmentData} profile={profile} /> : section === 'visitor' ? <VisitorPage guests={guests} setGuests={setGuests} /> : section === 'requests' ? <RequestPage requests={requests} setRequests={setRequests} /> : section === 'notifications' ? <NotificationPage notifications={notifications} setNotifications={setNotifications} /> : section === 'parcels' ? <ResidentParcelSection /> : section === 'facility' ? <FacilityPage facilities={facilities} bookings={bookings} setBookings={setBookings} /> : <Assistant />}</SectionBoundary></div>;
}

class SectionBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Empty>Không tải được phần này.</Empty> : this.props.children; }
}

function Apartment({ data, profile }: { data: ResidentApartmentView | null; profile: ResidentProfile | null }) { const a = data?.apartment; return <div style={{ display: 'grid', gap: '1.25rem' }}><Panel title="Thông tin căn hộ" icon={<Building2 className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>{a ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>{[['Mã căn hộ', a.code], ['Tòa nhà', a.block], ['Tầng', a.floor], ['Trạng thái', statusLabel(a.status)], ['Diện tích', `${a.areaSqm} m²`], ['Phòng ngủ', a.bedrooms], ['Phòng tắm', a.bathrooms], ['Chủ hộ', profile?.fullName ?? '—'], ['Ngày nhận nhà', a.moveInDate ? dateText(a.moveInDate) : '—']].map(([l, v]) => <div key={String(l)}><small style={{ color: 'var(--text-muted)' }}>{l}</small><div style={{ fontWeight: 700, marginTop: '.2rem' }}>{v}</div></div>)}</div> : <Empty>Chưa có dữ liệu căn hộ trong hệ thống.</Empty>}</Panel><ContactPanel profile={profile} /></div>; }

function ContactPanel({ profile }: { profile: ResidentProfile | null }) {
  const [editing, setEditing] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: profile?.fullName ?? '', phone: profile?.phone ?? '', email: profile?.email ?? '' });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => setProfileForm({ name: profile?.fullName ?? '', phone: profile?.phone ?? '', email: profile?.email ?? '' }), [profile]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setSaving(true); setMessage('');
    try { await residentsApi.updateMe({ name: profileForm.name, phone: profileForm.phone, email: profileForm.email }); setEditing(false); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ.'); }
    finally { setSaving(false); }
  }

  return <Panel title="Thông tin liên hệ" icon={<UserRound className="w-4 h-4" />}>
    {message && <p style={{ color: 'var(--danger-color)' }}>{message}</p>}
    <button className="btn btn-secondary" onClick={() => setEditing(!editing)}>{editing ? 'Đóng' : 'Chỉnh sửa'}</button>
    {editing && <form onSubmit={saveProfile} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '.75rem', marginTop: '1rem' }}><label className="form-group">Họ tên<input className="form-input" required value={profileForm.name} onChange={e => setProfileForm({ ...profileForm, name: e.target.value })} /></label><label className="form-group">Số điện thoại<input className="form-input" pattern="0[0-9]{9}" value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })} /></label><label className="form-group">Email<input className="form-input" type="email" value={profileForm.email} onChange={e => setProfileForm({ ...profileForm, email: e.target.value })} /></label><div><button className="btn btn-primary" disabled={saving} type="submit">Lưu thay đổi</button></div></form>}
  </Panel>;
}

function pad2(n: number) { return String(n).padStart(2, '0'); }
function toLocalInput(d: Date) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
const emptyGuestForm = () => ({ fullName: '', phone: '', plateNumber: '', fromLocal: toLocalInput(new Date()), toLocal: toLocalInput(endOfToday()), quaDem: false, cccd: '', soDem: 1 });
// Qua đêm: hạn ra = lúc vào + N×24h (đúng N đêm theo lịch, không quá 7 ngày).
function overnightEnd(fromLocal: string, nights: number) { return new Date(new Date(fromLocal).getTime() + nights * 24 * 3600 * 1000); }

/** QR chỉ chứa chuỗi mã — đúng thứ ô "Quét mã khách" của bảo vệ đọc ra. */
function GuestQr({ visitor, onClose }: { visitor: Visitor; onClose: () => void }) {
  const [src, setSrc] = useState('');
  useEffect(() => { let alive = true; QRCode.toDataURL(visitor.code, { width: 240, margin: 1 }).then(url => { if (alive) setSrc(url); }).catch(() => { if (alive) setSrc(''); }); return () => { alive = false; }; }, [visitor.code]);
  return <Panel title={`Mã ra vào cho ${visitor.fullName}`} icon={<QrCode className="w-4 h-4" />}>
    <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ background: '#fff', padding: '.75rem', borderRadius: 'var(--radius-md)', width: 264, height: 264, display: 'grid', placeItems: 'center' }}>{src ? <img src={src} alt={`QR mã ${visitor.code}`} width={240} height={240} /> : <span style={{ color: '#666' }}>Đang tạo QR…</span>}</div>
      <div style={{ display: 'grid', gap: '.5rem' }}>
        <span style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Gửi mã này cho khách. Bảo vệ quét QR hoặc gõ mã tại cổng.</span>
        <b style={{ fontSize: '1.6rem', letterSpacing: '.12em', fontFamily: 'monospace' }}>{visitor.code}</b>
        <span style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Hiệu lực: {timeRangeText(visitor)} · vào một lần, ra một lần</span>
        <div><button className="btn btn-secondary" type="button" onClick={onClose}><X className="w-4 h-4" /> Đóng</button></div>
      </div>
    </div>
  </Panel>;
}

function VisitorPage({ guests, setGuests }: { guests: Visitor[]; setGuests: (v: Visitor[]) => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const [qrId, setQrId] = useState('');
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

  async function submit(e: FormEvent) {
    e.preventDefault(); setSaving(true); setMessage('');
    try {
      await visitorsApi.create({
        fullName: form.fullName.trim(),
        phone: form.phone.trim() || null,
        plateNumber: form.plateNumber.trim() || null,
        apartmentCode: null, // backend lấy căn từ hồ sơ cư dân, không tin thân request
        validFrom: new Date(form.fromLocal).toISOString(),
        validTo: (form.quaDem ? overnightEnd(form.fromLocal, form.soDem) : new Date(form.toLocal)).toISOString(),
        note: null,
        quaDem: form.quaDem,
        cccdKhach: form.quaDem ? form.cccd.trim() : null,
      });
      setForm(emptyGuestForm());
      setOpen(false);
      await reload();
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể đăng ký khách.'); }
    finally { setSaving(false); }
  }

  async function act(id: string, run: () => Promise<unknown>) {
    setBusyId(id); setMessage('');
    try { await run(); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Không kết nối được máy chủ.'); }
    finally { setBusyId(''); await reload().catch(() => undefined); }
  }
  function reject(v: Visitor) {
    const reason = window.prompt(`Lý do từ chối khách ${v.fullName}?`)?.trim();
    if (reason) void act(v.id, () => visitorsApi.decide(v.id, { decision: 'TU_CHOI', reason }));
  }
  function cancel(v: Visitor) {
    if (window.confirm(`Hủy lượt khách ${v.fullName}?`)) void act(v.id, () => visitorsApi.cancel(v.id));
  }

  return <>
    <div className="header-actions" style={{ justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}><p style={{ color: 'var(--text-muted)', fontSize: '.84rem', margin: 0 }}>Đăng ký khách trước để ban quản lý duyệt; duyệt xong mở QR gửi cho khách. Giao hàng do bảo vệ lập phiếu và xử lý riêng tại chốt.</p><button className="btn btn-primary" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Đăng ký khách</button></div>
    {message && <p role="alert" style={{ color: 'var(--danger-color)' }}>{message}</p>}
    {waiting.length > 0 && <Panel title="Khách đang chờ bạn xác nhận" icon={<Phone className="w-4 h-4" style={{ color: 'var(--warning-color)' }} />}>
      <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', marginBottom: '.75rem' }}>Khách đang đứng ở quầy bảo vệ và nói đến thăm căn của bạn.</p>
      {waiting.map(v => <div key={v.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '.8rem 0', borderBottom: '1px solid var(--surface-border)', flexWrap: 'wrap' }}><span><b>{v.fullName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{[v.phone, v.plateNumber].filter(Boolean).join(' · ') || 'Không có SĐT'} · đến {new Date(v.validTo).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</small></span><span style={{ display: 'flex', gap: '.4rem' }}><button className="btn btn-primary" disabled={busyId === v.id} onClick={() => void act(v.id, () => visitorsApi.decide(v.id, { decision: 'DUYET' }))}><CheckCircle2 className="w-4 h-4" /> Cho vào</button><button className="btn btn-secondary" disabled={busyId === v.id} onClick={() => reject(v)}><X className="w-4 h-4" /> Từ chối</button></span></div>)}
    </Panel>}
    {open && <Panel title="Đăng ký khách thăm" icon={<UserRound className="w-4 h-4" />}>
      <form onSubmit={submit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <label className="form-group">Họ tên khách<input className="form-input" required maxLength={100} value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} placeholder="Ví dụ: Nguyễn Văn A" /></label>
        <label className="form-group">Số điện thoại<input className="form-input" required maxLength={20} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
        <label className="form-group">Biển số xe<input className="form-input" maxLength={20} value={form.plateNumber} onChange={e => setForm({ ...form, plateNumber: e.target.value })} placeholder="Không bắt buộc" /></label>
        <span />
        <label className="form-group">Từ lúc<input className="form-input" type="datetime-local" required value={form.fromLocal} onChange={e => setForm({ ...form, fromLocal: e.target.value })} /></label>
        <label className="form-group" style={{ gridColumn: '1 / -1', flexDirection: 'row', alignItems: 'center', gap: '.5rem' }}><input type="checkbox" checked={form.quaDem} onChange={e => setForm({ ...form, quaDem: e.target.checked })} /> Ở qua đêm</label>
        {form.quaDem ? <>
          <label className="form-group">CCCD của khách<input className="form-input" required inputMode="numeric" pattern="[0-9]{12}" maxLength={12} value={form.cccd} onChange={e => setForm({ ...form, cccd: e.target.value.replace(/\D/g, '') })} placeholder="12 chữ số" /></label>
          <label className="form-group">Số đêm<select className="form-input" value={form.soDem} onChange={e => setForm({ ...form, soDem: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n} đêm</option>)}</select><small style={{ color: 'var(--text-muted)' }}>Hết hạn: {timeRangeText({ validFrom: new Date(form.fromLocal).toISOString(), validTo: overnightEnd(form.fromLocal, form.soDem).toISOString() }).split(' – ')[1]}</small></label>
        </> : <label className="form-group">Đến lúc<input className="form-input" type="datetime-local" required min={form.fromLocal} value={form.toLocal} onChange={e => setForm({ ...form, toLocal: e.target.value })} /></label>}
        <div style={{ gridColumn: '1 / -1' }}><button className="btn btn-primary" disabled={saving} type="submit">{saving ? 'Đang gửi…' : 'Gửi đăng ký'}</button><button className="btn btn-secondary" type="button" style={{ marginLeft: '.5rem' }} onClick={() => setOpen(false)}>Hủy</button></div>
      </form>
    </Panel>}
    {qrVisitor && <GuestQr visitor={qrVisitor} onClose={() => setQrId('')} />}
    <Panel title="Lịch sử khách thăm" icon={<Users className="w-4 h-4" />}><div className="table-container">{guests.length ? <table><thead><tr><th>Khách thăm</th><th>Thời gian</th><th>Mã ra vào</th><th>Trạng thái</th><th /></tr></thead><tbody>{guests.map(v => { const s = guestStatus(v); const usable = v.status === 'HIEU_LUC' && !v.expired; return <tr key={v.id}><td><b>{v.fullName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{[v.phone, v.plateNumber].filter(Boolean).join(' · ')}{v.createdBy === 'BAO_VE' ? ' · Vãng lai' : ''}</small>{v.quaDem && <Status tone="primary">Qua đêm · {v.soDem} đêm</Status>}</td><td>{timeRangeText(v)}</td><td>{usable ? <button className="btn btn-secondary" onClick={() => setQrId(v.id)}><QrCode className="w-4 h-4" /> Xem QR</button> : <span style={{ color: 'var(--text-muted)', fontFamily: 'monospace' }}>{v.code}</span>}</td><td><Status tone={s.tone}>{s.label}</Status>{v.status === 'TU_CHOI' && v.rejectReason && <small style={{ display: 'block', color: 'var(--text-muted)' }}>{v.rejectReason}</small>}</td><td>{v.createdBy === 'CU_DAN' && (v.status === 'CHO_DUYET' || v.status === 'HIEU_LUC') && !v.expired && <button className="btn btn-secondary" disabled={busyId === v.id} onClick={() => cancel(v)}>Hủy</button>}</td></tr>; })}</tbody></table> : <Empty>Chưa có lượt khách thăm nào.</Empty>}</div></Panel>
  </>;
}


function NotificationPage({ notifications, setNotifications }: { notifications: ResidentNotification[]; setNotifications: (n: ResidentNotification[]) => void }) {
  const [markingAll, setMarkingAll] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;
  async function markRead(id: string) { const item = notifications.find(n => n.id === id); if (!item || item.read) return; try { await residentPortalApi.markNotificationRead(id); setNotifications(notifications.map(n => n.id === id ? { ...n, read: true } : n)); window.dispatchEvent(new Event(NAV_BADGES_REFRESH)); } catch { /* giữ chưa đọc để thử lại */ } }
  async function markAllRead() { setMarkingAll(true); try { await residentPortalApi.markAllNotificationsRead(); setNotifications(notifications.map(n => ({ ...n, read: true }))); window.dispatchEvent(new Event(NAV_BADGES_REFRESH)); } catch { /* giữ nguyên để thử lại */ } finally { setMarkingAll(false); } }
  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    <LichSapToi />
    <Panel title="Thông báo mới nhất" icon={<Bell className="w-4 h-4" />}>{unreadCount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '.5rem', flexWrap: 'wrap' }}><span style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>{unreadCount} thông báo chưa đọc</span><button className="btn btn-secondary" disabled={markingAll} onClick={() => void markAllRead()}><CheckCircle2 className="w-4 h-4" /> {markingAll ? 'Đang đánh dấu…' : 'Đánh dấu đã đọc tất cả'}</button></div>}{notifications.length ? notifications.map(n => <div key={n.id} onClick={() => void markRead(n.id)} style={{ display: 'flex', gap: '1rem', padding: '1rem 0', borderBottom: '1px solid var(--surface-border)', cursor: n.read ? 'default' : 'pointer', opacity: n.read ? .65 : 1 }}><div style={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--primary-light)', color: 'var(--primary-color)', flexShrink: 0 }}><Bell className="w-4 h-4" /></div><div style={{ flex: 1 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem' }}><b>{n.title}</b><small style={{ color: 'var(--text-muted)' }}>{dateTimeText(n.createdAt)}</small></div><p style={{ color: 'var(--text-secondary)', fontSize: '.85rem' }}>{n.text}</p><small style={{ color: 'var(--primary-color)' }}>{n.type}{!n.read && ' · Chưa đọc'}</small></div></div>) : <Empty>Chưa có thông báo.</Empty>}</Panel>
  </div>;
}

function FacilityPage({ facilities, bookings, setBookings }: { facilities: ResidentFacility[]; bookings: ResidentBooking[]; setBookings: (b: ResidentBooking[]) => void }) { const [message, setMessage] = useState(''); const book = async (facility: ResidentFacility) => { setMessage(''); try { const created = await residentPortalApi.createBooking(facility.id, { date: today, startTime: facility.openTime.slice(0, 5), endTime: facility.closeTime.slice(0, 5) }); setBookings([created, ...bookings]); } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể đặt lịch.'); } }; async function cancel(id: string) { try { await residentPortalApi.cancelBooking(id); setBookings(bookings.map(b => b.id === id ? { ...b, status: 'CANCELLED' } : b)); } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể hủy lịch.'); } } return <>{message && <p style={{ color: 'var(--danger-color)' }}>{message}</p>}<div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem', marginBottom: '1.25rem' }}>{facilities.length ? facilities.map(f => <Panel key={f.id}>{f.imageUrl ? <AuthenticatedImage src={f.imageUrl} alt={f.name} loading="lazy" style={{ width: '100%', height: 170, objectFit: 'cover', borderRadius: 'var(--radius-md)', marginBottom: '.85rem' }} /> : <div style={{ height: 170, display: 'grid', placeItems: 'center', background: 'var(--surface-secondary)', borderRadius: 'var(--radius-md)', marginBottom: '.85rem' }}><CalendarDays className="w-8 h-8" style={{ color: 'var(--text-muted)' }} /></div>}<h3 style={{ fontSize: '1rem', marginBottom: '.3rem' }}>{f.name}</h3><p style={{ color: 'var(--text-muted)', fontSize: '.8rem', marginBottom: '1rem' }}>{f.location || 'Chưa cập nhật địa điểm'} · {f.openTime.slice(0, 5)}–{f.closeTime.slice(0, 5)}</p><p style={{ color: 'var(--text-secondary)', fontSize: '.85rem', minHeight: 38 }}>{f.description || 'Chưa có mô tả.'}</p>{f.bookingRequired && <button className="btn btn-primary" onClick={() => book(f)}><CalendarDays className="w-4 h-4" /> Đặt lịch hôm nay</button>}</Panel>) : <Empty>Chưa có tiện ích được công bố.</Empty>}</div><Panel title="Lịch sử đặt tiện ích" icon={<CalendarDays className="w-4 h-4" />}>{bookings.length ? bookings.map(b => <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '.8rem 0', borderBottom: '1px solid var(--surface-border)' }}><span><b>{b.facility}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{dateText(b.date)} · {b.startTime.slice(0, 5)}–{b.endTime.slice(0, 5)}</small></span><span><Status tone={b.status === 'CONFIRMED' ? 'success' : b.status === 'CANCELLED' ? 'primary' : 'warning'}>{statusLabel(b.status)}</Status>{b.status !== 'CANCELLED' && <button className="btn btn-secondary" style={{ marginLeft: '.5rem' }} onClick={() => cancel(b.id)}>Hủy</button>}</span></div>) : <Empty>Chưa có lịch đặt tiện ích.</Empty>}</Panel></>; }

function Assistant() { const [messages, setMessages] = useState<{ from: 'bot' | 'me'; text: string }[]>([{ from: 'bot', text: 'Xin chào! Tôi có thể tra cứu dữ liệu cư dân hiện có trong hệ thống.' }]); const [input, setInput] = useState(''); const [sending, setSending] = useState(false); async function send(e: FormEvent) { e.preventDefault(); const question = input.trim(); if (!question || sending) return; setSending(true); setInput(''); try { const response = await residentPortalApi.assistant(question); setMessages(m => [...m, { from: 'me', text: question }, { from: 'bot', text: response.answer }]); } catch (err) { setMessages(m => [...m, { from: 'me', text: question }, { from: 'bot', text: err instanceof Error ? err.message : 'Không thể kết nối trợ lý.' }]); } finally { setSending(false); } } return <Panel title="Trợ lý cư dân" icon={<Bot className="w-4 h-4" />}><div style={{ minHeight: 340, maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '.75rem', padding: '.5rem 0' }}>{messages.map((m, i) => <div key={i} style={{ alignSelf: m.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '75%', padding: '.75rem 1rem', borderRadius: 'var(--radius-lg)', background: m.from === 'me' ? 'var(--primary-color)' : 'var(--surface-solid)', color: m.from === 'me' ? 'white' : 'var(--text-primary)' }}>{m.text}</div>)}</div><form onSubmit={send} style={{ display: 'flex', gap: '.6rem', borderTop: '1px solid var(--surface-border)', paddingTop: '1rem' }}><input className="form-input" value={input} onChange={e => setInput(e.target.value)} placeholder="Hỏi về căn hộ, khách, yêu cầu, thông báo…" /><button className="btn btn-primary" disabled={sending} aria-label="Gửi câu hỏi"><Send className="w-4 h-4" /></button></form></Panel>; }

export const ResidentApartmentPage = () => <ResidentPortalPage section="apartment" />;
export const ResidentVisitorPage = () => <ResidentPortalPage section="visitor" />;
export const ResidentParcelPage = () => <ResidentPortalPage section="parcels" />;
export const ResidentRequestPage = () => <ResidentPortalPage section="requests" />;
export const ResidentNotificationPage = () => <ResidentPortalPage section="notifications" />;
export const ResidentFacilityPage = () => <ResidentPortalPage section="facility" />;
export const ResidentAssistantPage = () => <ResidentPortalPage section="assistant" />;
