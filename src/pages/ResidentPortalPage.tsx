import { Component, useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Bell, Building2, CheckCircle2, Edit3, Package, RefreshCw, UserRound, Users, Wrench } from 'lucide-react';
import { useAuth } from '../auth/useAuth';
import { residentsApi, type ResidentProfile } from '../api/residents';
import { visitorsApi, type Visitor } from '../api/visitors';
import { residentPortalApi, type ResidentApartmentView, type ResidentNotification, type ResidentRequest } from '../api/residentPortal';
import { NAV_BADGES_REFRESH } from '../components/useNavBadges';
import { Alert, EmptyState, Field, LoadingState, Modal, PageHeader, Panel, useToast } from '../components/ui';
import { ResidentParcelSection } from './ResidentParcelSection';
import { RequestPage } from './resident/YeuCauPhanAnh';
import { LichSapToi } from './resident/LichSapToi';
import { VisitorPage } from './resident/KhachTham';
import { dateText, statusLabel } from './resident/dinhDang';
import '../styles/cu-dan.css';

/**
 * Khung chung cho các mục của cổng cư dân: tải hồ sơ (cho dòng chào) + dữ liệu của mục rồi
 * giao cho component từng mục. Tổng quan nằm riêng ở ResidentDashboardPage; tiện ích và trợ lý
 * có trang riêng (ResidentFacilityPage, ResidentAssistantPage) nên không còn mục ở đây.
 */
export type ResidentSection = 'apartment' | 'visitor' | 'parcels' | 'requests' | 'notifications';
function dateTimeText(value: string) { return new Date(value).toLocaleString('vi-VN'); }

const PAGE: Record<ResidentSection, { title: string; icon: ReactNode }> = {
  apartment: { title: 'Thông tin căn hộ', icon: <Building2 className="w-5 h-5" /> },
  visitor: { title: 'Khách thăm', icon: <Users className="w-5 h-5" /> },
  parcels: { title: 'Đơn hàng', icon: <Package className="w-5 h-5" /> },
  requests: { title: 'Yêu cầu dịch vụ', icon: <Wrench className="w-5 h-5" /> },
  notifications: { title: 'Thông báo', icon: <Bell className="w-5 h-5" /> },
};

export function ResidentPortalPage({ section }: { section: ResidentSection }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<ResidentProfile | null>(null);
  const [apartmentData, setApartmentData] = useState<ResidentApartmentView | null>(null);
  const [guests, setGuests] = useState<Visitor[]>([]);
  const [requests, setRequests] = useState<ResidentRequest[]>([]);
  const [notifications, setNotifications] = useState<ResidentNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setLoading(true); setError('');
    const sectionLoad = section === 'apartment' ? residentPortalApi.apartment().then(setApartmentData)
      : section === 'visitor' ? visitorsApi.mine().then(setGuests)
      : section === 'requests' ? residentPortalApi.requests().then(setRequests)
      : section === 'notifications' ? residentPortalApi.notifications().then(setNotifications)
      : Promise.resolve();
    Promise.allSettled([residentsApi.getMe(), sectionLoad]).then(([p, s]) => {
      if (p.status === 'fulfilled') setProfile(p.value);
      if (s.status === 'rejected') setError(s.reason instanceof Error ? s.reason.message : 'Không thể tải dữ liệu cư dân.');
      setLoading(false);
    });
  }, [section, retryKey]);

  const displayName = profile?.fullName ?? user?.username ?? 'Cư dân';
  const apartment = profile?.apartmentCode ?? '—';

  return <div className="fade-in stack-lg">
    <PageHeader title={PAGE[section].title} icon={PAGE[section].icon} subtitle={<>Xin chào <b className="text-primary">{displayName}</b> · Căn hộ {apartment}</>} />
    {error && <Alert tone="danger" title="Không tải được dữ liệu" action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => setRetryKey(key => key + 1)} disabled={loading}><RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Thử lại</button>}>{error}</Alert>}
    <SectionBoundary key={section}>
      {loading ? <LoadingState label="Đang tải không gian cư dân…" />
        : section === 'apartment' ? <Apartment data={apartmentData} profile={profile} />
        : section === 'visitor' ? <VisitorPage guests={guests} setGuests={setGuests} />
        : section === 'requests' ? <RequestPage requests={requests} setRequests={setRequests} />
        : section === 'notifications' ? <NotificationPage notifications={notifications} setNotifications={setNotifications} />
        : <ResidentParcelSection />}
    </SectionBoundary>
  </div>;
}

// Lỗi khi render một mục chỉ làm hỏng mục đó, không làm trắng cả trang.
class SectionBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <EmptyState title="Không tải được phần này." description="Tải lại trang để thử lại." /> : this.props.children; }
}

function Apartment({ data, profile }: { data: ResidentApartmentView | null; profile: ResidentProfile | null }) {
  const a = data?.apartment;
  return <div className="stack-lg">
    <Panel title="Thông tin căn hộ" icon={<Building2 className="w-4 h-4 text-accent" />}>
      {a ? <dl className="kv-grid m-0">
        {([['Mã căn hộ', a.code], ['Tòa nhà', a.block], ['Tầng', a.floor], ['Trạng thái', statusLabel(a.status)], ['Diện tích', `${a.areaSqm} m²`], ['Phòng ngủ', a.bedrooms], ['Phòng tắm', a.bathrooms], ['Chủ hộ', profile?.fullName ?? '—'], ['Ngày nhận nhà', a.moveInDate ? dateText(a.moveInDate) : '—']] as const).map(([l, v]) => <div key={l}><dt>{l}</dt><dd className="m-0">{v}</dd></div>)}
      </dl> : <EmptyState icon={<Building2 className="w-5 h-5" />} title="Chưa có dữ liệu căn hộ trong hệ thống" description="Liên hệ ban quản lý để được cập nhật." />}
    </Panel>
    <ContactPanel profile={profile} />
  </div>;
}

function ContactPanel({ profile }: { profile: ResidentProfile | null }) {
  const toast = useToast();
  const [shown, setShown] = useState(profile);
  const [editing, setEditing] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: profile?.fullName ?? '', phone: profile?.phone ?? '', email: profile?.email ?? '' });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { setShown(profile); setProfileForm({ name: profile?.fullName ?? '', phone: profile?.phone ?? '', email: profile?.email ?? '' }); }, [profile]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setSaving(true); setMessage('');
    try { setShown(await residentsApi.updateMe({ name: profileForm.name, phone: profileForm.phone, email: profileForm.email })); setEditing(false); toast.success('Đã cập nhật thông tin liên hệ.'); }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ.'); }
    finally { setSaving(false); }
  }

  return <Panel title="Thông tin liên hệ" icon={<UserRound className="w-4 h-4 text-accent" />}
    actions={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setMessage(''); setEditing(true); }}><Edit3 className="w-4 h-4" /> Chỉnh sửa</button>}>
    <dl className="kv-grid m-0">
      <div><dt>Họ tên</dt><dd className="m-0">{shown?.fullName || '—'}</dd></div>
      <div><dt>Số điện thoại</dt><dd className="m-0">{shown?.phone || '—'}</dd></div>
      <div><dt>Email</dt><dd className="m-0">{shown?.email || '—'}</dd></div>
    </dl>
    {editing && <Modal title="Sửa thông tin liên hệ" icon={<UserRound className="w-5 h-5" />} onClose={() => setEditing(false)}
      footer={<><button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>Hủy</button><button className="btn btn-primary" disabled={saving} type="submit" form="cd-contact-form">{saving ? 'Đang lưu…' : 'Lưu thay đổi'}</button></>}>
      <form id="cd-contact-form" onSubmit={saveProfile}>
        <Field label="Họ tên" htmlFor="cd-name" required><input id="cd-name" className="form-input" required value={profileForm.name} onChange={e => setProfileForm({ ...profileForm, name: e.target.value })} /></Field>
        <Field label="Số điện thoại" htmlFor="cd-phone" hint="10 số, bắt đầu bằng 0"><input id="cd-phone" className="form-input" type="tel" inputMode="numeric" pattern="0[0-9]{9}" value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })} /></Field>
        <Field label="Email" htmlFor="cd-email" error={message}><input id="cd-email" className="form-input" type="email" value={profileForm.email} onChange={e => setProfileForm({ ...profileForm, email: e.target.value })} /></Field>
      </form>
    </Modal>}
  </Panel>;
}

// Mã loại do backend đặt (residence/billing). Không bao giờ hiện mã thô cho cư dân;
// loại mới chưa có ở đây thì rơi về "Thông báo".
const NHAN_LOAI_THONG_BAO: Record<string, string> = {
  GENERAL: 'Thông báo chung', PERSONAL: 'Cá nhân', HOA_DON: 'Hóa đơn', BILLING: 'Hóa đơn',
  SERVICE_REQUEST_STATUS: 'Yêu cầu dịch vụ', LICH_BAO_TRI: 'Lịch bảo trì',
  VEHICLE_DECISION: 'Phương tiện', VISITOR_DECISION: 'Khách thăm', VISITOR_CONFIRMATION: 'Khách thăm',
  BOOKING_STATUS: 'Tiện ích', PARCEL_ARRIVED: 'Đơn hàng', PARCEL_PICKED_UP: 'Đơn hàng',
  CHANGE_REQUEST: 'Đổi thông tin', HO_GIA_DINH: 'Hộ gia đình',
};

function NotificationPage({ notifications, setNotifications }: { notifications: ResidentNotification[]; setNotifications: (n: ResidentNotification[]) => void }) {
  const [markingAll, setMarkingAll] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;
  async function markRead(id: string) { const item = notifications.find(n => n.id === id); if (!item || item.read) return; try { await residentPortalApi.markNotificationRead(id); setNotifications(notifications.map(n => n.id === id ? { ...n, read: true } : n)); window.dispatchEvent(new Event(NAV_BADGES_REFRESH)); } catch { /* giữ chưa đọc để thử lại */ } }
  async function markAllRead() { setMarkingAll(true); try { await residentPortalApi.markAllNotificationsRead(); setNotifications(notifications.map(n => ({ ...n, read: true }))); window.dispatchEvent(new Event(NAV_BADGES_REFRESH)); } catch { /* giữ nguyên để thử lại */ } finally { setMarkingAll(false); } }
  return <div className="stack-lg">
    <LichSapToi />
    <Panel title="Thông báo mới nhất" icon={<Bell className="w-4 h-4 text-accent" />}
      actions={unreadCount > 0 && <button type="button" className="btn btn-secondary btn-sm" disabled={markingAll} onClick={() => void markAllRead()}><CheckCircle2 className="w-4 h-4" /> {markingAll ? 'Đang đánh dấu…' : 'Đọc tất cả'}</button>}>
      {unreadCount > 0 && <p className="text-sm text-muted m-0">{unreadCount} thông báo chưa đọc · chạm vào thông báo để đánh dấu đã đọc</p>}
      {notifications.length ? notifications.map(n => {
        const body = <>
          <span className="cd-dot-icon" aria-hidden><Bell className="w-4 h-4" /></span>
          <span className="flex-1">
            <span className="row gap-1"><span className="cd-notice-title flex-1">{n.title}</span><span className="text-xs text-muted">{dateTimeText(n.createdAt)}</span></span>
            <span className="text-sm text-secondary cd-block">{n.text}</span>
            <span className="text-xs text-accent">{NHAN_LOAI_THONG_BAO[n.type] ?? 'Thông báo'}{!n.read && ' · Chưa đọc'}</span>
          </span>
        </>;
        // Chỉ thông báo chưa đọc mới bấm được (đánh dấu đã đọc); đã đọc thì là dòng tĩnh.
        return n.read
          ? <div key={n.id} className="cd-notice read">{body}</div>
          : <button key={n.id} type="button" className="cd-notice unread" onClick={() => void markRead(n.id)}>{body}</button>;
      }) : <EmptyState icon={<Bell className="w-5 h-5" />} title="Chưa có thông báo" description="Thông báo từ ban quản lý sẽ hiện ở đây." />}
    </Panel>
  </div>;
}

export const ResidentApartmentPage = () => <ResidentPortalPage section="apartment" />;
export const ResidentVisitorPage = () => <ResidentPortalPage section="visitor" />;
export const ResidentParcelPage = () => <ResidentPortalPage section="parcels" />;
export const ResidentRequestPage = () => <ResidentPortalPage section="requests" />;
export const ResidentNotificationPage = () => <ResidentPortalPage section="notifications" />;
