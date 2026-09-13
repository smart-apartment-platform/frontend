import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bell, CalendarDays, CheckCircle2, ClipboardList, RefreshCw, Send, Users, Wallet, Wrench, XCircle } from 'lucide-react';
import { managerApi, type ManagerBooking, type ManagerBookingStatus, type ManagerNotificationInput, type ManagerOverview, type ManagerRequest, type ManagerRequestStatus, type ManagerRevenueSummary, type ManagerVisitor, type ManagerVisitorStatus } from '../api/manager';
import { ApiError } from '../api/client';

const emptyOverview: ManagerOverview = { residentCount: 0, pendingVisitors: 0, openRequests: 0, activeFacilities: 0, generalNotifications: 0 };
const emptyRevenue: ManagerRevenueSummary = { totalInvoices: 0, paidInvoices: 0, unpaidInvoices: 0, processingInvoices: 0, overdueInvoices: 0, cancelledInvoices: 0, billedAmount: 0, collectedAmount: 0, outstandingAmount: 0 };
const initialNotification: ManagerNotificationInput = { audience: 'GENERAL', title: '', content: '', type: 'ANNOUNCEMENT' };

function errorText(error: unknown) { return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.'; }
function dateText(value: string | null) { return value ? new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN') : 'Theo ngày giao thực tế'; }
function timeText(value: string) { return new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }); }
function moneyText(value: number) { return `${new Intl.NumberFormat('vi-VN').format(value)} đ`; }
function visitorStatusText(status: ManagerVisitorStatus) { return { PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối', CANCELLED: 'Đã hủy', USED: 'Đã sử dụng' }[status]; }
function requestStatusText(status: ManagerRequestStatus) { return { NEW: 'Mới', PROCESSING: 'Đang xử lý', DONE: 'Hoàn tất', CANCELLED: 'Đã hủy' }[status]; }

function Stat({ label, value, icon: Icon, tone = 'var(--primary-color)' }: { label: string; value: number; icon: typeof Users; tone?: string }) {
  return <div className="glass-panel stat-card"><div className="stat-header"><span style={{ color: tone }}><Icon className="w-5 h-5" /></span></div><div style={{ fontSize: '1.45rem', fontWeight: 800 }}>{value}</div><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{label}</span></div>;
}

export function ManagerOperationsPage() {
  const [overview, setOverview] = useState(emptyOverview);
  const [revenue, setRevenue] = useState(emptyRevenue);
  const [visitors, setVisitors] = useState<ManagerVisitor[]>([]);
  const [requests, setRequests] = useState<ManagerRequest[]>([]);
  const [bookings, setBookings] = useState<ManagerBooking[]>([]);
  const [notification, setNotification] = useState(initialNotification);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [nextOverview, nextRevenue, nextVisitors, nextRequests, nextBookings] = await Promise.all([managerApi.overview(), managerApi.revenue(), managerApi.visitors(), managerApi.requests(), managerApi.bookings()]);
      setOverview(nextOverview); setRevenue(nextRevenue); setVisitors(nextVisitors); setRequests(nextRequests); setBookings(nextBookings);
    } catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function updateVisitor(visitor: ManagerVisitor, status: 'APPROVED' | 'REJECTED') {
    setSavingId(visitor.id); setError(''); setMessage('');
    try {
      const updated = await managerApi.updateVisitorStatus(visitor.id, status);
      setVisitors(current => current.map(item => item.id === updated.id ? updated : item));
      setOverview(current => ({ ...current, pendingVisitors: Math.max(0, current.pendingVisitors - (visitor.status === 'PENDING' ? 1 : 0)) }));
      setMessage(`Đã ${status === 'APPROVED' ? 'duyệt' : 'từ chối'} khách ${visitor.name}.`);
    } catch (err) { setError(errorText(err)); }
    finally { setSavingId(''); }
  }

  async function updateRequest(request: ManagerRequest, status: ManagerRequestStatus) {
    if (request.status === status) return;
    setSavingId(request.id); setError(''); setMessage('');
    try {
      const updated = await managerApi.updateRequestStatus(request.id, status);
      setRequests(current => current.map(item => item.id === updated.id ? updated : item));
      const wasOpen = request.status === 'NEW' || request.status === 'PROCESSING';
      const isOpen = status === 'NEW' || status === 'PROCESSING';
      setOverview(current => ({ ...current, openRequests: Math.max(0, current.openRequests + Number(isOpen) - Number(wasOpen)) }));
      setMessage('Đã cập nhật trạng thái yêu cầu dịch vụ.');
    } catch (err) { setError(errorText(err)); }
    finally { setSavingId(''); }
  }

  async function sendNotification(event: FormEvent) {
    event.preventDefault(); setSending(true); setError(''); setMessage('');
    try {
      if (notification.audience === 'PERSONAL' && !notification.userId?.trim()) throw new Error('Thông báo cá nhân cần nhập User ID.');
      await managerApi.createNotification({ ...notification, userId: notification.userId?.trim() || undefined, apartmentCode: notification.apartmentCode?.trim() || undefined });
      setNotification(initialNotification); setOverview(current => ({ ...current, generalNotifications: current.generalNotifications + 1 })); setMessage('Đã phát hành thông báo.');
    } catch (err) { setError(errorText(err)); }
    finally { setSending(false); }
  }

  async function updateBooking(booking: ManagerBooking, status: ManagerBookingStatus) {
    if (booking.status === status) return;
    setSavingId(booking.id); setError(''); setMessage('');
    try {
      const updated = await managerApi.updateBookingStatus(booking.id, status);
      setBookings(current => current.map(item => item.id === updated.id ? updated : item));
      setMessage(`Đã ${status === 'CONFIRMED' ? 'duyệt' : 'cập nhật'} lịch đặt ${booking.facility}.`);
    } catch (err) { setError(errorText(err)); }
    finally { setSavingId(''); }
  }

  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div><h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '.25rem' }}>Điều hành ban quản lý</h1><p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Tổng hợp cư dân, duyệt khách, xử lý yêu cầu và phát hành thông báo.</p></div>
      <button className="btn btn-secondary" onClick={() => void load()} disabled={loading}><RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới</button>
    </div>
    {message && <div style={{ color: 'var(--success-color)', display: 'flex', alignItems: 'center', gap: '.5rem' }}><CheckCircle2 className="w-4 h-4" />{message}</div>}
    {error && <div role="alert" style={{ color: 'var(--danger-color)' }}>{error}</div>}
    <div className="stat-grid"><Stat label="Cư dân" value={overview.residentCount} icon={Users} /><Stat label="Khách chờ duyệt" value={overview.pendingVisitors} icon={ClipboardList} tone="var(--warning-color)" /><Stat label="Yêu cầu đang mở" value={overview.openRequests} icon={Wrench} tone="var(--warning-color)" /><Stat label="Lịch chờ duyệt" value={bookings.filter(booking => booking.status === 'PENDING').length} icon={CalendarDays} tone="var(--warning-color)" /><Stat label="Tiện ích đang hoạt động" value={overview.activeFacilities} icon={ClipboardList} tone="var(--success-color)" /><Stat label="Thông báo chung" value={overview.generalNotifications} icon={Bell} /></div>

    <section className="glass-panel" style={{ padding: '1.25rem' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: '1rem' }}><div><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.25rem' }}><Wallet className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Tổng quan thu phí</h2><p style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Số liệu lấy trực tiếp từ hóa đơn và các giao dịch đã thu thành công.</p></div><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{revenue.totalInvoices} hóa đơn</span></div>{loading ? <div style={{ color: 'var(--text-muted)' }}>Đang tải…</div> : <><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '.75rem' }}><div style={{ background: 'var(--surface-color)', borderRadius: 'var(--radius-md)', padding: '.9rem' }}><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.75rem', marginBottom: '.35rem' }}>Tổng phải thu</span><strong style={{ fontSize: '1.1rem' }}>{moneyText(revenue.billedAmount)}</strong></div><div style={{ background: 'rgba(16,185,129,.08)', borderRadius: 'var(--radius-md)', padding: '.9rem' }}><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.75rem', marginBottom: '.35rem' }}>Đã thu</span><strong style={{ fontSize: '1.1rem', color: 'var(--success-color)' }}>{moneyText(revenue.collectedAmount)}</strong></div><div style={{ background: 'rgba(245,158,11,.08)', borderRadius: 'var(--radius-md)', padding: '.9rem' }}><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.75rem', marginBottom: '.35rem' }}>Còn phải thu</span><strong style={{ fontSize: '1.1rem', color: 'var(--warning-color)' }}>{moneyText(revenue.outstandingAmount)}</strong></div><div style={{ background: 'var(--surface-color)', borderRadius: 'var(--radius-md)', padding: '.9rem' }}><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.75rem', marginBottom: '.35rem' }}>Tỷ lệ thu</span><strong style={{ fontSize: '1.1rem', color: 'var(--primary-color)' }}>{revenue.billedAmount ? Math.round((revenue.collectedAmount / revenue.billedAmount) * 100) : 0}%</strong></div></div><div style={{ display: 'flex', justifyContent: 'space-between', gap: '.75rem', flexWrap: 'wrap', marginTop: '1rem', color: 'var(--text-muted)', fontSize: '.8rem' }}><span>Đã thanh toán: {revenue.paidInvoices}</span><span>Chưa thanh toán: {revenue.unpaidInvoices}</span><span>Đang xử lý: {revenue.processingInvoices}</span><span>Quá hạn: {revenue.overdueInvoices}</span><span>Đã hủy: {revenue.cancelledInvoices}</span></div></>}</section>

    <section className="glass-panel" style={{ padding: '1.25rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}><Users className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Duyệt khách thăm</h2>{loading ? <div style={{ color: 'var(--text-muted)' }}>Đang tải…</div> : visitors.length ? <div className="table-container"><table><thead><tr><th>Khách</th><th>Căn hộ</th><th>Ngày đến</th><th>Mục đích / mã</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{visitors.map(visitor => <tr key={visitor.id}><td><b>{visitor.name}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{visitor.phone}</small></td><td>{visitor.apartmentCode}</td><td>{dateText(visitor.date)}<small style={{ display: 'block', color: 'var(--text-muted)' }}>{timeText(visitor.createdAt)}</small></td><td>{visitor.purpose}{visitor.orderCode && <small style={{ display: 'block', color: 'var(--text-muted)' }}>Đơn: {visitor.orderCode}</small>}<small style={{ display: 'block', color: 'var(--text-muted)' }}>{visitor.code}</small></td><td><span className={`badge ${visitor.status === 'APPROVED' ? 'badge-success' : visitor.status === 'PENDING' ? 'badge-warning' : ''}`}>{visitorStatusText(visitor.status)}</span></td><td>{visitor.status === 'PENDING' ? <div style={{ display: 'flex', gap: '.4rem' }}><button className="btn btn-primary" disabled={savingId === visitor.id} onClick={() => void updateVisitor(visitor, 'APPROVED')}><CheckCircle2 className="w-4 h-4" /> Duyệt</button><button className="btn btn-secondary" disabled={savingId === visitor.id} onClick={() => void updateVisitor(visitor, 'REJECTED')}><XCircle className="w-4 h-4" /> Từ chối</button></div> : '—'}</td></tr>)}</tbody></table></div> : <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có đăng ký khách thăm.</div>}</section>

    <section className="glass-panel" style={{ padding: '1.25rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}><CalendarDays className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Duyệt lịch đặt tiện ích</h2>{loading ? <div style={{ color: 'var(--text-muted)' }}>Đang tải…</div> : bookings.length ? <div className="table-container"><table><thead><tr><th>Tiện ích</th><th>Căn hộ</th><th>Ngày đặt</th><th>Khung giờ</th><th>Trạng thái</th></tr></thead><tbody>{bookings.map(booking => <tr key={booking.id}><td><b>{booking.facility}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{timeText(booking.createdAt)}</small></td><td>{booking.apartmentCode}</td><td>{dateText(booking.date)}</td><td>{booking.startTime.slice(0, 5)}–{booking.endTime.slice(0, 5)}</td><td><select aria-label={`Trạng thái lịch ${booking.facility}`} className="form-input" style={{ minWidth: 145 }} value={booking.status} disabled={savingId === booking.id || booking.status === 'CANCELLED'} onChange={event => void updateBooking(booking, event.target.value as ManagerBookingStatus)}><option value="PENDING">Chờ duyệt</option><option value="CONFIRMED">Đã duyệt</option><option value="CANCELLED">Đã hủy</option></select></td></tr>)}</tbody></table></div> : <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có lịch đặt tiện ích.</div>}</section>

    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(300px, .65fr)', gap: '1.25rem', alignItems: 'start' }}>
      <section className="glass-panel" style={{ padding: '1.25rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}><Wrench className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Xử lý yêu cầu dịch vụ</h2>{loading ? <div style={{ color: 'var(--text-muted)' }}>Đang tải…</div> : requests.length ? <div className="table-container"><table><thead><tr><th>Yêu cầu</th><th>Căn hộ</th><th>Chi tiết</th><th>Trạng thái</th></tr></thead><tbody>{requests.map(request => <tr key={request.id}><td><b>{request.title}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{request.category} · {timeText(request.createdAt)}</small></td><td>{request.apartmentCode}</td><td style={{ maxWidth: 300 }}>{request.detail || '—'}</td><td><select aria-label={`Trạng thái ${request.title}`} className="form-input" style={{ minWidth: 140 }} value={request.status} disabled={savingId === request.id} onChange={event => void updateRequest(request, event.target.value as ManagerRequestStatus)}><option value="NEW">Mới</option><option value="PROCESSING">Đang xử lý</option><option value="DONE">Hoàn tất</option><option value="CANCELLED">Đã hủy</option></select><small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '.25rem' }}>{requestStatusText(request.status)}</small></td></tr>)}</tbody></table></div> : <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có yêu cầu dịch vụ.</div>}</section>

      <section className="glass-panel" style={{ padding: '1.25rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}><Bell className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Phát hành thông báo</h2><form onSubmit={sendNotification} style={{ display: 'grid', gap: '.8rem' }}><label className="form-group">Phạm vi<select className="form-input" value={notification.audience} onChange={event => setNotification({ ...notification, audience: event.target.value as ManagerNotificationInput['audience'] })}><option value="GENERAL">Toàn khu</option><option value="PERSONAL">Cá nhân</option></select></label>{notification.audience === 'PERSONAL' && <><label className="form-group">User ID<input className="form-input" required value={notification.userId ?? ''} onChange={event => setNotification({ ...notification, userId: event.target.value })} placeholder="UUID tài khoản nhận" /></label><label className="form-group">Căn hộ (tùy chọn)<input className="form-input" value={notification.apartmentCode ?? ''} onChange={event => setNotification({ ...notification, apartmentCode: event.target.value })} placeholder="Ví dụ: A-101" /></label></>}<label className="form-group">Tiêu đề<input className="form-input" required value={notification.title} onChange={event => setNotification({ ...notification, title: event.target.value })} placeholder="Ví dụ: Lịch bảo trì thang máy" /></label><label className="form-group">Nội dung<textarea className="form-input" rows={5} required value={notification.content} onChange={event => setNotification({ ...notification, content: event.target.value })} placeholder="Nội dung cư dân sẽ nhận được" /></label><button className="btn btn-primary" type="submit" disabled={sending}><Send className="w-4 h-4" />{sending ? 'Đang phát hành…' : 'Gửi thông báo'}</button></form></section>
    </div>
  </div>;
}
