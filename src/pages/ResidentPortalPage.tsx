import { Component, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { FormEvent, ReactNode } from 'react';
import { Bell, Bot, Building2, CalendarDays, Car, CheckCircle2, Home, Phone, Plus, QrCode, RefreshCw, Send, Ticket, UserRound, Users, Wrench, X } from 'lucide-react';
import { useAuth } from '../auth/useAuth';
import { residentsApi, type ResidentProfile } from '../api/residents';
import { phiCuaToiApi, type HoaDonCuaToi } from '../api/phiCuaToi';
import { visitorsApi, type Visitor } from '../api/visitors';
import { residentPortalApi, type LicensePlateColor, type ResidentApartmentView, type ResidentBooking, type ResidentFacility, type ResidentNotification, type ResidentOverview, type ResidentRequest, type ResidentVehicle, type ResidentVisitor } from '../api/residentPortal';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { ResidentSosPanel } from '../components/emergency/ResidentSosPanel';
import { startTicker } from '../components/emergency/pollTicker';
import { NAV_BADGES_REFRESH } from '../components/useNavBadges';
import { ResidentParcelSection } from './ResidentParcelSection';

export type ResidentSection = 'dashboard' | 'apartment' | 'visitor' | 'parcels' | 'requests' | 'notifications' | 'facility' | 'assistant';
const today = new Date().toISOString().slice(0, 10);

function Panel({ children, title, icon }: { children: React.ReactNode; title?: string; icon?: React.ReactNode }) { return <section className="glass-panel" style={{ padding: '1.25rem' }}>{title && <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}>{icon}{title}</h2>}{children}</section>; }
function Status({ children, tone = 'primary' }: { children: React.ReactNode; tone?: 'primary' | 'success' | 'warning' | 'danger' }) { return <span className={`badge badge-${tone}`}>{children}</span>; }
function Empty({ children }: { children: React.ReactNode }) { return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>{children}</div>; }
function dateText(value: string | null) { return value ? new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN') : 'Chưa xác định'; }
function dateTimeText(value: string) { return new Date(value).toLocaleString('vi-VN'); }
function statusLabel(status: string) { return ({ PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', USED: 'Đã sử dụng', CANCELLED: 'Đã hủy', REJECTED: 'Từ chối', HELD_AT_CHECKPOINT: 'Đang giữ tại chốt', DELIVERED: 'Đã giao cư dân', NEW: 'Mới tạo', PROCESSING: 'Đang xử lý', DONE: 'Đã hoàn tất', CONFIRMED: 'Đã xác nhận' } as Record<string, string>)[status] ?? status; }
const VEHICLE_COLORS = ['Đen', 'Trắng', 'Đỏ', 'Xanh', 'Xám', 'Bạc', 'Vàng', 'Nâu'];
const PLATE_COLORS: { value: LicensePlateColor; label: string }[] = [
  { value: 'WHITE', label: 'Trắng · cá nhân' },
  { value: 'YELLOW', label: 'Vàng · kinh doanh' },
  { value: 'BLUE', label: 'Xanh · cơ quan' },
  { value: 'RED', label: 'Đỏ · đặc thù' },
];

export function ResidentPortalPage({ section }: { section: ResidentSection }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<ResidentProfile | null>(null); const [billing, setBilling] = useState<HoaDonCuaToi | null>(null); const [overview, setOverview] = useState<ResidentOverview | null>(null); const [apartmentData, setApartmentData] = useState<ResidentApartmentView | null>(null); const [visitors, setVisitors] = useState<ResidentVisitor[]>([]); const [guests, setGuests] = useState<Visitor[]>([]); const [requests, setRequests] = useState<ResidentRequest[]>([]); const [notifications, setNotifications] = useState<ResidentNotification[]>([]); const [facilities, setFacilities] = useState<ResidentFacility[]>([]); const [bookings, setBookings] = useState<ResidentBooking[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [retryKey, setRetryKey] = useState(0);
  useEffect(() => {
    setLoading(true); setError('');
    const sectionLoad = section === 'dashboard' ? Promise.all([residentPortalApi.overview(), visitorsApi.mine(), residentPortalApi.requests(), residentPortalApi.notifications()]).then(([o, g, r, n]) => { setOverview(o); setGuests(g); setRequests(r); setNotifications(n); }) : section === 'apartment' ? residentPortalApi.apartment().then(setApartmentData) : section === 'visitor' ? visitorsApi.mine().then(setGuests) : section === 'requests' ? residentPortalApi.requests().then(setRequests) : section === 'notifications' ? Promise.all([residentPortalApi.notifications(), residentPortalApi.visitors()]).then(([n, v]) => { setNotifications(n); setVisitors(v); }) : section === 'facility' ? Promise.all([residentPortalApi.facilities(), residentPortalApi.bookings()]).then(([f, b]) => { setFacilities(f); setBookings(b); }) : Promise.resolve();
    Promise.allSettled([residentsApi.getMe(), phiCuaToiApi.danhSach(), sectionLoad]).then(([p, b, s]) => { if (p.status === 'fulfilled') setProfile(p.value); if (b.status === 'fulfilled') setBilling(b.value); if (s.status === 'rejected') setError(s.reason instanceof Error ? s.reason.message : 'Không thể tải dữ liệu cư dân.'); setLoading(false); });
  }, [section, retryKey]);
  const displayName = profile?.fullName ?? user?.username ?? 'Cư dân'; const apartment = profile?.apartmentCode ?? overview?.apartmentCode ?? '—';
  const pageTitle: Record<ResidentSection, string> = { dashboard: 'Tổng quan cư dân', apartment: 'Căn hộ của tôi', visitor: 'Khách thăm', parcels: 'Đơn hàng', requests: 'Yêu cầu dịch vụ', notifications: 'Thông báo', facility: 'Tiện ích cư dân', assistant: 'Trợ lý SmartRes' };
  return <div className="fade-in"><div className="page-header"><div><h1 style={{ marginBottom: '.25rem' }}>{pageTitle[section]}</h1><p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Xin chào <b style={{ color: 'var(--text-primary)' }}>{displayName}</b> · Căn hộ {apartment}</p></div></div>{section === 'dashboard' && <ResidentSosPanel />}{error && <Panel><div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', color: 'var(--danger-color)' }}><span style={{ flex: 1 }}>{error}</span><button className="btn btn-secondary" onClick={() => setRetryKey(key => key + 1)} disabled={loading}><RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Thử lại</button></div></Panel>}<SectionBoundary key={section}>{loading ? <Empty>Đang tải không gian cư dân…</Empty> : section === 'dashboard' ? <Dashboard apartment={apartment} billing={billing} guests={guests} requests={requests} overview={overview} notifications={notifications} /> : section === 'apartment' ? <Apartment data={apartmentData} profile={profile} /> : section === 'visitor' ? <VisitorPage guests={guests} setGuests={setGuests} /> : section === 'requests' ? <RequestPage requests={requests} setRequests={setRequests} /> : section === 'notifications' ? <NotificationPage notifications={notifications} setNotifications={setNotifications} visitors={visitors} setVisitors={setVisitors} /> : section === 'parcels' ? <ResidentParcelSection /> : section === 'facility' ? <FacilityPage facilities={facilities} bookings={bookings} setBookings={setBookings} /> : <Assistant />}</SectionBoundary></div>;
}

// Nút SOS nằm ngoài ranh giới này để vẫn sống khi phần còn lại của trang lỗi khi render.
class SectionBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Empty>Không tải được phần này.</Empty> : this.props.children; }
}

type DashboardProps = { apartment: string; billing: HoaDonCuaToi | null; guests: Visitor[]; requests: ResidentRequest[]; overview: ResidentOverview | null; notifications: ResidentNotification[] };

function Dashboard({ notifications, ...summary }: DashboardProps) {
  return <><DashboardSummary {...summary} /><Panel title="Thông báo mới" icon={<Bell className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}><div>{notifications.slice(0, 3).map(notification => <div key={notification.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', padding: '.7rem 0', borderBottom: '1px solid var(--surface-border)', opacity: notification.read ? .65 : 1 }}><span><b>{notification.title}</b><small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '.2rem' }}>{notification.text}</small></span><small style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{dateTimeText(notification.createdAt)}</small></div>)}</div>{!notifications.length && <Empty>Chưa có thông báo mới.</Empty>}<button type="button" className="btn btn-secondary" style={{ marginTop: '.75rem' }} onClick={() => window.location.assign('/resident/notifications')}>Xem tất cả thông báo</button></Panel></>;
}

function DashboardSummary({ apartment, billing, guests, requests, overview }: { apartment: string; billing: HoaDonCuaToi | null; guests: Visitor[]; requests: ResidentRequest[]; overview: ResidentOverview | null }) { const debt = billing?.totalDue ?? 0; const todayGuests = guests.filter(isGuestToday); return <><div className="stat-grid">{[[<Home key="home" className="w-5 h-5" />, apartment, 'Căn hộ'], [<Bell key="bell" className="w-5 h-5" />, overview?.unreadNotifications ?? 0, 'Thông báo mới'], [<Wrench key="wrench" className="w-5 h-5" />, overview?.openRequests ?? requests.filter(r => r.status !== 'DONE').length, 'Yêu cầu đang xử lý'], [<Ticket key="ticket" className="w-5 h-5" />, `${debt.toLocaleString('vi-VN')} đ`, 'Còn phải thanh toán']].map(([icon, value, label]) => <div className="glass-panel stat-card" key={String(label)}><div className="stat-header"><span style={{ color: 'var(--primary-color)' }}>{icon}</span></div><div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{value}</div><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{label}</span></div>)}</div><div style={{ display: 'grid', gridTemplateColumns: '1.2fr .8fr', gap: '1.25rem' }}><Panel title="Khoản phí gần đây" icon={<Ticket className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>{billing?.page.items.length ? billing.page.items.slice(0, 3).map(i => <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '.8rem 0', borderBottom: '1px solid var(--surface-border)' }}><span>{i.code}<small style={{ display: 'block', color: 'var(--text-muted)' }}>Kỳ {i.period}</small></span><b>{i.totalAmount.toLocaleString('vi-VN')} đ</b></div>) : <Empty>Chưa có khoản phí cần thanh toán.</Empty>}</Panel><Panel title="Khách hôm nay" icon={<Users className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>{todayGuests.map(v => { const s = guestStatus(v); return <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', padding: '.6rem 0' }}><span>{v.fullName}<small style={{ display: 'block', color: 'var(--text-muted)' }}>{timeRangeText(v)}</small></span><Status tone={s.tone}>{s.label}</Status></div>; })}{todayGuests.length === 0 && <Empty>Hôm nay chưa có khách đăng ký.</Empty>}</Panel></div></>; }

function Apartment({ data, profile }: { data: ResidentApartmentView | null; profile: ResidentProfile | null }) { const [view, setView] = useState(data); useEffect(() => setView(data), [data]); const a = view?.apartment; return <div style={{ display: 'grid', gap: '1.25rem' }}><ApartmentActions profile={profile} data={view} onChange={setView} /><Panel title="Thông tin căn hộ" icon={<Building2 className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>{a ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>{[['Mã căn hộ', a.code], ['Tòa nhà', a.block], ['Tầng', a.floor], ['Trạng thái', statusLabel(a.status)], ['Diện tích', `${a.areaSqm} m²`], ['Phòng ngủ', a.bedrooms], ['Phòng tắm', a.bathrooms], ['Chủ hộ', profile?.fullName ?? '—'], ['Ngày nhận nhà', a.moveInDate ? dateText(a.moveInDate) : '—']].map(([l, v]) => <div key={String(l)}><small style={{ color: 'var(--text-muted)' }}>{l}</small><div style={{ fontWeight: 700, marginTop: '.2rem' }}>{v}</div></div>)}</div> : <Empty>Chưa có dữ liệu căn hộ trong hệ thống.</Empty>}</Panel><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}><Panel title="Thành viên hộ gia đình" icon={<Users className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>{view?.members.length ? view.members.map(m => <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.55rem 0', borderBottom: '1px solid var(--surface-border)' }}><div className="avatar" style={{ display: 'grid', placeItems: 'center', background: 'var(--primary-color)', color: 'white' }}>{m.fullName.charAt(0)}</div><div><b>{m.fullName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{m.relation} · {m.dob}</small></div><CheckCircle2 className="w-4 h-4" aria-label="Đã đăng ký" style={{ color: 'var(--success-color)', marginLeft: 'auto' }} /></div>) : <Empty>Chưa có thành viên hộ gia đình.</Empty>}</Panel><Panel title="Phương tiện" icon={<Car className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>{view?.vehicles.length ? view.vehicles.map(v => <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '.55rem 0', borderBottom: '1px solid var(--surface-border)' }}><span>{v.brand || v.vehicleType}<br /><small style={{ color: 'var(--text-muted)' }}>{v.licensePlate ?? 'Không có biển số'}</small></span><Status tone={v.status === 'APPROVED' ? 'success' : v.status === 'REJECTED' ? 'danger' : 'warning'}>{statusLabel(v.status)}</Status></div>) : <Empty>Chưa có phương tiện đăng ký.</Empty>}</Panel></div></div>; }

function ApartmentActions({ profile, data, onChange }: { profile: ResidentProfile | null; data: ResidentApartmentView | null; onChange: (v: ResidentApartmentView | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: profile?.fullName ?? '', phone: profile?.phone ?? '', email: profile?.email ?? '' });
  const [vehicleForm, setVehicleForm] = useState<{ vehicleType: string; brand: string; color: string; licensePlate: string; licensePlateColor: LicensePlateColor | null }>({ vehicleType: 'MOTORBIKE', brand: '', color: '', licensePlate: '', licensePlateColor: 'WHITE' });
  const [resubmittingId, setResubmittingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => setProfileForm({ name: profile?.fullName ?? '', phone: profile?.phone ?? '', email: profile?.email ?? '' }), [profile]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setSaving(true); setMessage('');
    try { await residentsApi.updateMe({ name: profileForm.name, phone: profileForm.phone, email: profileForm.email }); setEditing(false); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ.'); }
    finally { setSaving(false); }
  }

  async function addVehicle(e: FormEvent) {
    e.preventDefault();
    if (!vehicleForm.color) { setMessage('Vui lòng chọn màu xe.'); return; }
    setSaving(true); setMessage('');
    const bicycle = vehicleForm.vehicleType === 'BICYCLE';
    try {
      const input = { ...vehicleForm, licensePlate: bicycle ? null : vehicleForm.licensePlate, licensePlateColor: bicycle ? null : vehicleForm.licensePlateColor };
      const saved = resubmittingId ? await residentPortalApi.updateVehicle(resubmittingId, input) : await residentPortalApi.createVehicle(input);
      if (data) onChange({ ...data, vehicles: resubmittingId ? data.vehicles.map(v => v.id === saved.id ? saved : v) : [saved, ...data.vehicles] });
      setResubmittingId(null);
      setVehicleForm({ vehicleType: 'MOTORBIKE', brand: '', color: '', licensePlate: '', licensePlateColor: 'WHITE' });
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể đăng ký phương tiện.'); }
    finally { setSaving(false); }
  }

  async function removeVehicle(id: string) {
    try { await residentPortalApi.deleteVehicle(id); if (data) onChange({ ...data, vehicles: data.vehicles.filter(v => v.id !== id) }); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể xóa phương tiện.'); }
  }

  function startResubmit(vehicle: ResidentVehicle) {
    setResubmittingId(vehicle.id);
    setVehicleForm({ vehicleType: vehicle.vehicleType, brand: vehicle.brand ?? '', color: vehicle.color ?? '', licensePlate: vehicle.licensePlate ?? '', licensePlateColor: vehicle.licensePlateColor ?? 'WHITE' });
    setMessage('Bạn có thể chỉnh lại thông tin rồi gửi duyệt lại.');
  }

  function cancelResubmit() {
    setResubmittingId(null);
    setVehicleForm({ vehicleType: 'MOTORBIKE', brand: '', color: '', licensePlate: '', licensePlateColor: 'WHITE' });
    setMessage('');
  }

  return <>
    {message && <p style={{ color: 'var(--danger-color)' }}>{message}</p>}
    <Panel title="Thông tin liên hệ" icon={<UserRound className="w-4 h-4" />}>
      <button className="btn btn-secondary" onClick={() => setEditing(!editing)}>{editing ? 'Đóng' : 'Chỉnh sửa'}</button>
      {editing && <form onSubmit={saveProfile} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem', marginTop: '1rem' }}><label className="form-group">Họ tên<input className="form-input" required value={profileForm.name} onChange={e => setProfileForm({ ...profileForm, name: e.target.value })} /></label><label className="form-group">Số điện thoại<input className="form-input" pattern="0[0-9]{9}" value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })} /></label><label className="form-group">Email<input className="form-input" type="email" value={profileForm.email} onChange={e => setProfileForm({ ...profileForm, email: e.target.value })} /></label><div><button className="btn btn-primary" disabled={saving} type="submit">Lưu thay đổi</button></div></form>}
    </Panel>
    <Panel title="Đăng ký phương tiện" icon={<Car className="w-4 h-4" />}>
      <p style={{ color: 'var(--text-muted)', fontSize: '.82rem', marginBottom: '.9rem' }}>{resubmittingId ? 'Cập nhật thông tin bị từ chối rồi gửi lại cho ban quản lý duyệt.' : 'Chọn đúng màu xe và màu biển số để bảo vệ đối chiếu khi phương tiện ra vào. Đăng ký mới sẽ chờ ban quản lý duyệt.'}</p>
      <form onSubmit={addVehicle} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '.75rem', alignItems: 'end' }}>
        <label className="form-group">Loại xe<select className="form-input" value={vehicleForm.vehicleType} onChange={e => { const vehicleType = e.target.value; setVehicleForm(current => ({ ...current, vehicleType, licensePlate: vehicleType === 'BICYCLE' ? '' : current.licensePlate, licensePlateColor: vehicleType === 'BICYCLE' ? null : current.licensePlateColor ?? 'WHITE' })); }}><option value="MOTORBIKE">Xe máy</option><option value="CAR">Ô tô</option><option value="BICYCLE">Xe đạp</option></select></label>
        <label className="form-group">Nhãn hiệu<input className="form-input" value={vehicleForm.brand} onChange={e => setVehicleForm({ ...vehicleForm, brand: e.target.value })} placeholder="Honda, Toyota…" /></label>
        <label className="form-group">Màu xe <span style={{ color: 'var(--danger-color)' }}>*</span><select className="form-input" required value={vehicleForm.color} onChange={e => setVehicleForm({ ...vehicleForm, color: e.target.value })}><option value="">Chọn màu xe…</option>{VEHICLE_COLORS.map(color => <option key={color} value={color}>{color}</option>)}</select></label>
        {vehicleForm.vehicleType === 'BICYCLE' ? <div style={{ padding: '.75rem 0', color: 'var(--text-muted)', fontSize: '.78rem' }}>Xe đạp không cần biển số hoặc màu biển số.</div> : <><label className="form-group">Biển số xe <span style={{ color: 'var(--danger-color)' }}>*</span><input className="form-input" required value={vehicleForm.licensePlate} onChange={e => setVehicleForm({ ...vehicleForm, licensePlate: e.target.value })} placeholder={vehicleForm.vehicleType === 'MOTORBIKE' ? '59A1-123.45' : '30A-123.45'} /></label><label className="form-group">Màu biển số <span style={{ color: 'var(--danger-color)' }}>*</span><select className="form-input" required value={vehicleForm.licensePlateColor ?? 'WHITE'} onChange={e => setVehicleForm({ ...vehicleForm, licensePlateColor: e.target.value as LicensePlateColor })}>{PLATE_COLORS.map(color => <option key={color.value} value={color.value}>{color.label}</option>)}</select></label></>}
        <span style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}><button className="btn btn-primary" disabled={saving} type="submit"><Plus className="w-4 h-4" /> {resubmittingId ? 'Gửi duyệt lại' : 'Đăng ký'}</button>{resubmittingId && <button className="btn btn-secondary" disabled={saving} type="button" onClick={cancelResubmit}>Hủy sửa</button>}</span>
      </form>
      {data?.vehicles.map((v: ResidentVehicle) => <div key={v.id} style={{ marginTop: '.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.75rem', paddingTop: '.65rem', borderTop: '1px solid var(--surface-border)' }}><span><b>{v.brand || statusLabel(v.vehicleType)}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{v.licensePlate ?? 'Xe đạp không có biển số'} · Màu xe: {v.color || 'Chưa cập nhật'}{v.licensePlate ? ` · Biển ${PLATE_COLORS.find(color => color.value === v.licensePlateColor)?.label.split(' · ')[0] ?? 'Trắng'}` : ''}</small></span><span style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}><Status tone={v.status === 'APPROVED' ? 'success' : v.status === 'REJECTED' ? 'danger' : 'warning'}>{statusLabel(v.status)}</Status>{v.status === 'PENDING' && <button className="btn btn-secondary" onClick={() => removeVehicle(v.id)}>Hủy</button>}{v.status === 'REJECTED' && <button className="btn btn-secondary" onClick={() => startResubmit(v)}>Đăng ký lại</button>}</span></div>)}
    </Panel>
  </>;
}

function pad2(n: number) { return String(n).padStart(2, '0'); }
function toLocalInput(d: Date) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
function endOfToday() { const d = new Date(); d.setHours(23, 59, 0, 0); return d; }
const emptyGuestForm = () => ({ fullName: '', phone: '', plateNumber: '', fromLocal: toLocalInput(new Date()), toLocal: toLocalInput(endOfToday()) });
function timeRangeText(v: Pick<Visitor, 'validFrom' | 'validTo'>) { const opts: Intl.DateTimeFormatOptions = { dateStyle: 'short', timeStyle: 'short' }; return `${new Date(v.validFrom).toLocaleString('vi-VN', opts)} – ${new Date(v.validTo).toLocaleString('vi-VN', opts)}`; }
function isGuestToday(v: Visitor) { const s = new Date(); s.setHours(0, 0, 0, 0); const e = endOfToday(); return (v.status === 'CHO_DUYET' || v.status === 'HIEU_LUC') && new Date(v.validTo) >= s && new Date(v.validFrom) <= e; }
/** HET_HAN không lưu ở DB mà suy ra từ `expired` (spec 2026-10-02 mục 3.1). */
function guestStatus(v: Visitor): { label: string; tone: 'primary' | 'success' | 'warning' | 'danger' } {
  if (v.status === 'TU_CHOI') return { label: 'Từ chối', tone: 'danger' };
  if (v.status === 'DA_HUY') return { label: 'Đã hủy', tone: 'primary' };
  if (v.expired) return { label: 'Hết hạn', tone: 'primary' };
  if (v.status === 'HIEU_LUC') return { label: 'Đã duyệt', tone: 'success' };
  return { label: v.createdBy === 'BAO_VE' ? 'Chờ bạn xác nhận' : 'Chờ duyệt', tone: 'warning' };
}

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
        validTo: new Date(form.toLocal).toISOString(),
        note: null,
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
        <label className="form-group">Đến lúc<input className="form-input" type="datetime-local" required min={form.fromLocal} value={form.toLocal} onChange={e => setForm({ ...form, toLocal: e.target.value })} /></label>
        <div style={{ gridColumn: '1 / -1' }}><button className="btn btn-primary" disabled={saving} type="submit">{saving ? 'Đang gửi…' : 'Gửi đăng ký'}</button><button className="btn btn-secondary" type="button" style={{ marginLeft: '.5rem' }} onClick={() => setOpen(false)}>Hủy</button></div>
      </form>
    </Panel>}
    {qrVisitor && <GuestQr visitor={qrVisitor} onClose={() => setQrId('')} />}
    <Panel title="Lịch sử khách thăm" icon={<Users className="w-4 h-4" />}><div className="table-container">{guests.length ? <table><thead><tr><th>Khách thăm</th><th>Thời gian</th><th>Mã ra vào</th><th>Trạng thái</th><th /></tr></thead><tbody>{guests.map(v => { const s = guestStatus(v); const usable = v.status === 'HIEU_LUC' && !v.expired; return <tr key={v.id}><td><b>{v.fullName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{[v.phone, v.plateNumber].filter(Boolean).join(' · ')}{v.createdBy === 'BAO_VE' ? ' · Vãng lai' : ''}</small></td><td>{timeRangeText(v)}</td><td>{usable ? <button className="btn btn-secondary" onClick={() => setQrId(v.id)}><QrCode className="w-4 h-4" /> Xem QR</button> : <span style={{ color: 'var(--text-muted)', fontFamily: 'monospace' }}>{v.code}</span>}</td><td><Status tone={s.tone}>{s.label}</Status>{v.status === 'TU_CHOI' && v.rejectReason && <small style={{ display: 'block', color: 'var(--text-muted)' }}>{v.rejectReason}</small>}</td><td>{v.createdBy === 'CU_DAN' && (v.status === 'CHO_DUYET' || v.status === 'HIEU_LUC') && !v.expired && <button className="btn btn-secondary" disabled={busyId === v.id} onClick={() => cancel(v)}>Hủy</button>}</td></tr>; })}</tbody></table> : <Empty>Chưa có lượt khách thăm nào.</Empty>}</div></Panel>
  </>;
}

function RequestPage({ requests, setRequests }: { requests: ResidentRequest[]; setRequests: (r: ResidentRequest[]) => void }) { const [form, setForm] = useState({ title: '', category: 'Kỹ thuật', detail: '' }); const [message, setMessage] = useState(''); const [saving, setSaving] = useState(false); async function submit(e: FormEvent) { e.preventDefault(); setSaving(true); setMessage(''); try { const created = await residentPortalApi.createRequest(form); setRequests([created, ...requests]); setForm({ title: '', category: 'Kỹ thuật', detail: '' }); } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể gửi yêu cầu.'); } finally { setSaving(false); } } async function cancel(id: string) { setMessage(''); try { await residentPortalApi.cancelRequest(id); setRequests(requests.map(r => r.id === id ? { ...r, status: 'CANCELLED' } : r)); } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể hủy yêu cầu.'); } } return <div style={{ display: 'grid', gridTemplateColumns: '.8fr 1.2fr', gap: '1.25rem' }}><Panel title="Tạo yêu cầu mới" icon={<Plus className="w-4 h-4" />}><form onSubmit={submit}><label className="form-group">Tiêu đề<input className="form-input" required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Ví dụ: Vòi nước bị rò rỉ" /></label><label className="form-group">Phân loại<select className="form-input" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}><option>Kỹ thuật</option><option>Vệ sinh</option><option>An ninh</option><option>Dịch vụ khác</option></select></label><label className="form-group">Mô tả<textarea className="form-input" rows={4} value={form.detail} onChange={e => setForm({ ...form, detail: e.target.value })} /></label>{message && <p style={{ color: 'var(--danger-color)' }}>{message}</p>}<button className="btn btn-primary" disabled={saving} type="submit"><Send className="w-4 h-4" /> {saving ? 'Đang gửi…' : 'Gửi yêu cầu'}</button></form></Panel><Panel title="Theo dõi yêu cầu" icon={<Wrench className="w-4 h-4" />}>{requests.length ? requests.map(r => <div key={r.id} style={{ padding: '1rem 0', borderBottom: '1px solid var(--surface-border)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem' }}><b>{r.title}</b><div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}><Status tone={r.status === 'DONE' ? 'success' : r.status === 'PROCESSING' ? 'warning' : 'primary'}>{statusLabel(r.status)}</Status>{r.status === 'NEW' && <button className="btn btn-secondary" onClick={() => cancel(r.id)}>Hủy</button>}</div></div><small style={{ color: 'var(--text-muted)' }}>{r.category} · {dateTimeText(r.createdAt)}</small><p style={{ marginTop: '.35rem', color: 'var(--text-secondary)', fontSize: '.85rem' }}>{r.detail || 'Không có mô tả.'}</p></div>) : <Empty>Chưa có yêu cầu dịch vụ.</Empty>}</Panel></div>; }

function NotificationPage({ notifications, setNotifications, visitors, setVisitors }: { notifications: ResidentNotification[]; setNotifications: (n: ResidentNotification[]) => void; visitors: ResidentVisitor[]; setVisitors: (v: ResidentVisitor[]) => void }) {
  const pendingDeliveries = visitors.filter(visitor => visitor.purpose.toLowerCase().includes('giao') && visitor.status === 'PENDING');
  const heldDeliveries = visitors.filter(visitor => visitor.purpose.toLowerCase().includes('giao') && visitor.status === 'HELD_AT_CHECKPOINT');
  const [markingAll, setMarkingAll] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;
  async function markRead(id: string) { const item = notifications.find(n => n.id === id); if (!item || item.read) return; try { await residentPortalApi.markNotificationRead(id); setNotifications(notifications.map(n => n.id === id ? { ...n, read: true } : n)); window.dispatchEvent(new Event(NAV_BADGES_REFRESH)); } catch { /* giữ chưa đọc để thử lại */ } }
  async function markAllRead() { setMarkingAll(true); try { await residentPortalApi.markAllNotificationsRead(); setNotifications(notifications.map(n => ({ ...n, read: true }))); window.dispatchEvent(new Event(NAV_BADGES_REFRESH)); } catch { /* giữ nguyên để thử lại */ } finally { setMarkingAll(false); } }
  async function decideDelivery(id: string, status: 'APPROVED' | 'REJECTED') { try { const updated = await residentPortalApi.decideVisitor(id, status); setVisitors(visitors.map(visitor => visitor.id === updated.id ? updated : visitor)); } catch { /* giữ phiếu để thử lại */ } }
  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    {pendingDeliveries.length > 0 && <Panel title="Shipper đang chờ xác nhận" icon={<Bell className="w-4 h-4" />}><p style={{ color: 'var(--text-muted)', fontSize: '.85rem', marginBottom: '.75rem' }}>Bảo vệ đã tiếp nhận shipper tại chốt. Bạn chỉ cần cho phép hoặc từ chối; nếu không phản hồi, bảo vệ sẽ giữ hàng tại chốt.</p>{pendingDeliveries.map(visitor => <div key={visitor.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '.8rem 0', borderBottom: '1px solid var(--surface-border)', flexWrap: 'wrap' }}><span><b>{visitor.name}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{visitor.phone}{visitor.orderCode ? ` · Đơn ${visitor.orderCode}` : ''}</small></span><span style={{ display: 'flex', gap: '.4rem' }}><button className="btn btn-primary" onClick={() => void decideDelivery(visitor.id, 'APPROVED')}>Cho phép vào</button><button className="btn btn-secondary" onClick={() => void decideDelivery(visitor.id, 'REJECTED')}>Từ chối</button></span></div>)}</Panel>}
    {heldDeliveries.length > 0 && <Panel title="Hàng đang giữ tại chốt" icon={<Bell className="w-4 h-4" />}><p style={{ color: 'var(--text-muted)', fontSize: '.85rem', marginBottom: '.75rem' }}>Bạn chưa cần phản hồi ngay. Vui lòng mang CCCD đến quầy bảo vệ để nhận hàng.</p>{heldDeliveries.map(visitor => <div key={visitor.id} style={{ padding: '.8rem 0', borderBottom: '1px solid var(--surface-border)' }}><b>{visitor.name}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{visitor.phone}{visitor.orderCode ? ` · Đơn ${visitor.orderCode}` : ''} · {statusLabel(visitor.status)}</small></div>)}</Panel>}
    <Panel title="Thông báo mới nhất" icon={<Bell className="w-4 h-4" />}>{unreadCount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '.5rem', flexWrap: 'wrap' }}><span style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>{unreadCount} thông báo chưa đọc</span><button className="btn btn-secondary" disabled={markingAll} onClick={() => void markAllRead()}><CheckCircle2 className="w-4 h-4" /> {markingAll ? 'Đang đánh dấu…' : 'Đánh dấu đã đọc tất cả'}</button></div>}{notifications.length ? notifications.map(n => <div key={n.id} onClick={() => void markRead(n.id)} style={{ display: 'flex', gap: '1rem', padding: '1rem 0', borderBottom: '1px solid var(--surface-border)', cursor: n.read ? 'default' : 'pointer', opacity: n.read ? .65 : 1 }}><div style={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--primary-light)', color: 'var(--primary-color)', flexShrink: 0 }}><Bell className="w-4 h-4" /></div><div style={{ flex: 1 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem' }}><b>{n.title}</b><small style={{ color: 'var(--text-muted)' }}>{dateTimeText(n.createdAt)}</small></div><p style={{ color: 'var(--text-secondary)', fontSize: '.85rem' }}>{n.text}</p><small style={{ color: 'var(--primary-color)' }}>{n.type}{!n.read && ' · Chưa đọc'}</small></div></div>) : <Empty>Chưa có thông báo.</Empty>}</Panel>
  </div>;
}

function FacilityPage({ facilities, bookings, setBookings }: { facilities: ResidentFacility[]; bookings: ResidentBooking[]; setBookings: (b: ResidentBooking[]) => void }) { const [message, setMessage] = useState(''); const book = async (facility: ResidentFacility) => { setMessage(''); try { const created = await residentPortalApi.createBooking(facility.id, { date: today, startTime: facility.openTime.slice(0, 5), endTime: facility.closeTime.slice(0, 5) }); setBookings([created, ...bookings]); } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể đặt lịch.'); } }; async function cancel(id: string) { try { await residentPortalApi.cancelBooking(id); setBookings(bookings.map(b => b.id === id ? { ...b, status: 'CANCELLED' } : b)); } catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể hủy lịch.'); } } return <>{message && <p style={{ color: 'var(--danger-color)' }}>{message}</p>}<div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem', marginBottom: '1.25rem' }}>{facilities.length ? facilities.map(f => <Panel key={f.id}>{f.imageUrl ? <AuthenticatedImage src={f.imageUrl} alt={f.name} loading="lazy" style={{ width: '100%', height: 170, objectFit: 'cover', borderRadius: 'var(--radius-md)', marginBottom: '.85rem' }} /> : <div style={{ height: 170, display: 'grid', placeItems: 'center', background: 'var(--surface-secondary)', borderRadius: 'var(--radius-md)', marginBottom: '.85rem' }}><CalendarDays className="w-8 h-8" style={{ color: 'var(--text-muted)' }} /></div>}<h3 style={{ fontSize: '1rem', marginBottom: '.3rem' }}>{f.name}</h3><p style={{ color: 'var(--text-muted)', fontSize: '.8rem', marginBottom: '1rem' }}>{f.location || 'Chưa cập nhật địa điểm'} · {f.openTime.slice(0, 5)}–{f.closeTime.slice(0, 5)}</p><p style={{ color: 'var(--text-secondary)', fontSize: '.85rem', minHeight: 38 }}>{f.description || 'Chưa có mô tả.'}</p>{f.bookingRequired && <button className="btn btn-primary" onClick={() => book(f)}><CalendarDays className="w-4 h-4" /> Đặt lịch hôm nay</button>}</Panel>) : <Empty>Chưa có tiện ích được công bố.</Empty>}</div><Panel title="Lịch sử đặt tiện ích" icon={<CalendarDays className="w-4 h-4" />}>{bookings.length ? bookings.map(b => <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '.8rem 0', borderBottom: '1px solid var(--surface-border)' }}><span><b>{b.facility}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{dateText(b.date)} · {b.startTime.slice(0, 5)}–{b.endTime.slice(0, 5)}</small></span><span><Status tone={b.status === 'CONFIRMED' ? 'success' : b.status === 'CANCELLED' ? 'primary' : 'warning'}>{statusLabel(b.status)}</Status>{b.status !== 'CANCELLED' && <button className="btn btn-secondary" style={{ marginLeft: '.5rem' }} onClick={() => cancel(b.id)}>Hủy</button>}</span></div>) : <Empty>Chưa có lịch đặt tiện ích.</Empty>}</Panel></>; }

function Assistant() { const [messages, setMessages] = useState<{ from: 'bot' | 'me'; text: string }[]>([{ from: 'bot', text: 'Xin chào! Tôi có thể tra cứu dữ liệu cư dân hiện có trong hệ thống.' }]); const [input, setInput] = useState(''); const [sending, setSending] = useState(false); async function send(e: FormEvent) { e.preventDefault(); const question = input.trim(); if (!question || sending) return; setSending(true); setInput(''); try { const response = await residentPortalApi.assistant(question); setMessages(m => [...m, { from: 'me', text: question }, { from: 'bot', text: response.answer }]); } catch (err) { setMessages(m => [...m, { from: 'me', text: question }, { from: 'bot', text: err instanceof Error ? err.message : 'Không thể kết nối trợ lý.' }]); } finally { setSending(false); } } return <Panel title="Trợ lý cư dân" icon={<Bot className="w-4 h-4" />}><div style={{ minHeight: 340, maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '.75rem', padding: '.5rem 0' }}>{messages.map((m, i) => <div key={i} style={{ alignSelf: m.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '75%', padding: '.75rem 1rem', borderRadius: 'var(--radius-lg)', background: m.from === 'me' ? 'var(--primary-color)' : 'var(--surface-solid)', color: m.from === 'me' ? 'white' : 'var(--text-primary)' }}>{m.text}</div>)}</div><form onSubmit={send} style={{ display: 'flex', gap: '.6rem', borderTop: '1px solid var(--surface-border)', paddingTop: '1rem' }}><input className="form-input" value={input} onChange={e => setInput(e.target.value)} placeholder="Hỏi về căn hộ, khách, yêu cầu, thông báo…" /><button className="btn btn-primary" disabled={sending} aria-label="Gửi câu hỏi"><Send className="w-4 h-4" /></button></form></Panel>; }

export const ResidentDashboardPage = () => <ResidentPortalPage section="dashboard" />;
export const ResidentApartmentPage = () => <ResidentPortalPage section="apartment" />;
export const ResidentVisitorPage = () => <ResidentPortalPage section="visitor" />;
export const ResidentParcelPage = () => <ResidentPortalPage section="parcels" />;
export const ResidentRequestPage = () => <ResidentPortalPage section="requests" />;
export const ResidentNotificationPage = () => <ResidentPortalPage section="notifications" />;
export const ResidentFacilityPage = () => <ResidentPortalPage section="facility" />;
export const ResidentAssistantPage = () => <ResidentPortalPage section="assistant" />;
