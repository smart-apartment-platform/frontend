import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bell, CalendarDays, CheckCircle2, ClipboardList, Filter, RefreshCw, Search, Send, Users, Wallet, Wrench, XCircle } from 'lucide-react';
import { managerApi, type ManagerBooking, type ManagerBookingStatus, type ManagerNotificationInput, type ManagerOverview, type ManagerRequest, type ManagerRequestStatus, type ManagerRevenueSummary } from '../api/manager';
import { visitorsApi, type Visitor } from '../api/visitors';
import { ApiError } from '../api/client';
import { DinhKemPhanAnh, DongThoiGianPhanAnh, SaoDanhGia } from '../components/PhanAnh';
import { nhanLoai } from '../components/phanAnhNhan';
import { LichBaoTriQuanLy } from './manager/LichBaoTriQuanLy';

const emptyOverview: ManagerOverview = { residentCount: 0, pendingVisitors: 0, openRequests: 0, activeFacilities: 0, generalNotifications: 0 };
const emptyRevenue: ManagerRevenueSummary = { totalInvoices: 0, paidInvoices: 0, unpaidInvoices: 0, processingInvoices: 0, overdueInvoices: 0, cancelledInvoices: 0, billedAmount: 0, collectedAmount: 0, outstandingAmount: 0 };
const initialNotification: ManagerNotificationInput = { audience: 'GENERAL', title: '', content: '', type: 'ANNOUNCEMENT' };

type VisitorFilter = 'PENDING' | 'ALL' | 'HIEU_LUC' | 'TU_CHOI' | 'DA_HUY';
type RequestFilter = 'OPEN' | 'ALL' | 'DONE' | 'CANCELLED';
type BookingFilter = 'PENDING' | 'ALL' | 'CONFIRMED' | 'CANCELLED';

function errorText(error: unknown) {
  if (error instanceof ApiError) return error.detail;
  if (error instanceof Error) return error.message;
  return 'Không kết nối được máy chủ.';
}

function dateText(value: string | null) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN') : 'Chưa xác định';
}

function timeText(value: string) {
  return new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

function moneyText(value: number) {
  return `${new Intl.NumberFormat('vi-VN').format(value)} đ`;
}

/** HET_HAN không lưu ở DB mà suy ra từ `expired` (spec 2026-10-02 mục 3.1). */
function visitorStatus(visitor: Visitor): { text: string; className: string } {
  if (visitor.status === 'TU_CHOI') return { text: 'Từ chối', className: 'badge badge-danger' };
  if (visitor.status === 'DA_HUY') return { text: 'Đã hủy', className: 'badge badge-danger' };
  if (visitor.expired) return { text: 'Hết hạn', className: 'badge badge-primary' };
  if (visitor.status === 'HIEU_LUC') return { text: 'Đã duyệt', className: 'badge badge-success' };
  return { text: visitor.createdBy === 'BAO_VE' ? 'Chờ cư dân xác nhận' : 'Chờ duyệt', className: 'badge badge-warning' };
}

/** Quản lý chỉ duyệt khách đăng ký trước; vãng lai do cư dân/bảo vệ quyết (bảng 3.1). */
function isManagerPending(visitor: Visitor) {
  return visitor.createdBy === 'CU_DAN' && visitor.status === 'CHO_DUYET';
}

function timeRangeText(visitor: Visitor) {
  return `${timeText(visitor.validFrom)} – ${timeText(visitor.validTo)}`;
}

function requestStatusText(status: ManagerRequestStatus) {
  return { NEW: 'Mới', PROCESSING: 'Đang xử lý', DONE: 'Hoàn tất', CANCELLED: 'Đã hủy' }[status];
}

function bookingStatusText(status: ManagerBookingStatus) {
  return { PENDING: 'Chờ duyệt', CONFIRMED: 'Đã duyệt', CANCELLED: 'Đã hủy' }[status];
}

function badgeClass(status: ManagerRequestStatus | ManagerBookingStatus) {
  if (status === 'DONE' || status === 'CONFIRMED') return 'badge badge-success';
  if (status === 'PENDING' || status === 'NEW' || status === 'PROCESSING') return 'badge badge-warning';
  return 'badge badge-danger';
}

function Stat({ label, value, icon: Icon, tone = 'var(--primary-color)' }: { label: string; value: number | string; icon: typeof Users; tone?: string }) {
  return <div className="glass-panel stat-card"><div className="stat-header"><span style={{ color: tone }}><Icon className="w-5 h-5" /></span></div><div style={{ fontSize: '1.45rem', fontWeight: 800 }}>{value}</div><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{label}</span></div>;
}

function EmptyState({ children }: { children: string }) {
  return <div style={{ padding: '1.75rem', textAlign: 'center', color: 'var(--text-muted)' }}>{children}</div>;
}

function bookingOptions(status: ManagerBookingStatus): ManagerBookingStatus[] {
  if (status === 'PENDING') return ['PENDING', 'CONFIRMED', 'CANCELLED'];
  if (status === 'CONFIRMED') return ['CONFIRMED', 'CANCELLED'];
  return ['CANCELLED'];
}

function requestActions(status: ManagerRequestStatus): Array<{ status: Exclude<ManagerRequestStatus, 'NEW'>; label: string; className: string }> {
  if (status === 'NEW') return [
    { status: 'PROCESSING', label: 'Tiếp nhận', className: 'btn-primary' },
    { status: 'CANCELLED', label: 'Hủy yêu cầu', className: 'btn-secondary' },
  ];
  if (status === 'PROCESSING') return [
    { status: 'DONE', label: 'Hoàn tất', className: 'btn-primary' },
    { status: 'CANCELLED', label: 'Hủy xử lý', className: 'btn-secondary' },
  ];
  return [];
}

export type OperationsSection = 'tong-quan' | 'yeu-cau' | 'khach' | 'dat-cho' | 'lich-bao-tri' | 'thong-bao';

const SECTION_TITLE: Record<OperationsSection, { title: string; sub: string }> = {
  'tong-quan': { title: 'Tổng quan vận hành', sub: 'Số việc đang chờ của cư dân và tình hình thu phí.' },
  'yeu-cau': { title: 'Yêu cầu dịch vụ', sub: 'Tiếp nhận và xử lý phản ánh, yêu cầu của cư dân.' },
  khach: { title: 'Duyệt khách thăm', sub: 'Khách cư dân đăng ký trước chờ ban quản lý duyệt.' },
  'dat-cho': { title: 'Duyệt đặt tiện ích', sub: 'Lịch đặt tiện ích của cư dân.' },
  'lich-bao-tri': { title: 'Lịch bảo trì', sub: 'Lịch bảo trì, cắt điện nước báo trước cho cư dân.' },
  'thong-bao': { title: 'Phát hành thông báo', sub: 'Gửi thông báo toàn khu hoặc theo căn hộ.' },
};

/**
 * Trang Điều hành tách theo khu: mỗi `section` là một màn ở /operations/<muc>, chỉ tải dữ liệu
 * mình cần. `tong-quan` (/operations) giữ các ô số liệu và thu phí.
 */
export function ManagerOperationsPage({ section }: { section: OperationsSection }) {
  const [overview, setOverview] = useState(emptyOverview);
  const [revenue, setRevenue] = useState(emptyRevenue);
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [requests, setRequests] = useState<ManagerRequest[]>([]);
  const [bookings, setBookings] = useState<ManagerBooking[]>([]);
  const [notification, setNotification] = useState(initialNotification);
  const [visitorFilter, setVisitorFilter] = useState<VisitorFilter>('PENDING');
  const [visitorQuery, setVisitorQuery] = useState('');
  const [requestFilter, setRequestFilter] = useState<RequestFilter>('OPEN');
  const [requestQuery, setRequestQuery] = useState('');
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>('PENDING');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const tongQuan = section === 'tong-quan';
      await Promise.all([
        tongQuan && managerApi.overview().then(setOverview),
        tongQuan && managerApi.revenue().then(setRevenue),
        (tongQuan || section === 'khach') && visitorsApi.listAll({}).then(setVisitors),
        section === 'yeu-cau' && managerApi.requests().then(setRequests),
        (tongQuan || section === 'dat-cho') && managerApi.bookings().then(setBookings),
      ]);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [section]);

  useEffect(() => { void load(); }, [load]);
  const heading = SECTION_TITLE[section];
  const hasData = section !== 'lich-bao-tri' && section !== 'thong-bao';

  const visibleVisitors = useMemo(() => {
    const query = visitorQuery.trim().toLowerCase();
    return visitors.filter(visitor => (visitorFilter === 'ALL' || (visitorFilter === 'PENDING' ? isManagerPending(visitor) : visitor.status === visitorFilter))
      && (!query || [visitor.fullName, visitor.phone ?? '', visitor.apartmentCode, visitor.plateNumber ?? '', visitor.code].some(value => value.toLowerCase().includes(query))));
  }, [visitorFilter, visitorQuery, visitors]);

  const visibleRequests = useMemo(() => {
    const query = requestQuery.trim().toLowerCase();
    return requests.filter(request => (requestFilter === 'ALL'
      || (requestFilter === 'OPEN' && (request.status === 'NEW' || request.status === 'PROCESSING'))
      || request.status === requestFilter)
      && (!query || [request.title, request.category, request.apartmentCode, request.detail ?? ''].some(value => value.toLowerCase().includes(query))));
  }, [requestFilter, requestQuery, requests]);

  const visibleBookings = useMemo(() => bookings.filter(booking => bookingFilter === 'ALL' || booking.status === bookingFilter), [bookingFilter, bookings]);

  async function decideVisitor(visitor: Visitor, decision: 'DUYET' | 'TU_CHOI') {
    let reason: string | undefined;
    if (decision === 'TU_CHOI') {
      reason = window.prompt(`Lý do từ chối khách ${visitor.fullName} (căn ${visitor.apartmentCode})?`)?.trim();
      if (!reason) return;
    }
    setSavingId(visitor.id);
    setError('');
    setMessage('');
    try {
      const updated = await visitorsApi.decide(visitor.id, { decision, reason });
      setVisitors(current => current.map(item => item.id === updated.id ? updated : item));
      setMessage(`Đã ${decision === 'DUYET' ? 'duyệt' : 'từ chối'} khách ${visitor.fullName}.`);
    } catch (err) {
      // 409: người khác vừa xử lý — tải lại để thấy trạng thái thật.
      if (err instanceof ApiError && err.status === 409) void load();
      setError(errorText(err));
    } finally {
      setSavingId('');
    }
  }

  async function updateRequest(request: ManagerRequest, status: ManagerRequestStatus, note?: string) {
    if (request.status === status) return;
    setSavingId(request.id);
    setError('');
    setMessage('');
    try {
      const updated = await managerApi.updateRequestStatus(request.id, status, note);
      setRequests(current => current.map(item => item.id === updated.id ? updated : item));
      const wasOpen = request.status === 'NEW' || request.status === 'PROCESSING';
      const isOpen = status === 'NEW' || status === 'PROCESSING';
      setOverview(current => ({ ...current, openRequests: Math.max(0, current.openRequests + Number(isOpen) - Number(wasOpen)) }));
      setMessage('Đã cập nhật trạng thái yêu cầu dịch vụ.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSavingId('');
    }
  }

  function handleRequestAction(request: ManagerRequest, status: Exclude<ManagerRequestStatus, 'NEW'>) {
    if (status === 'DONE' && !window.confirm(`Xác nhận yêu cầu "${request.title}" của căn hộ ${request.apartmentCode} đã được xử lý xong?`)) return;
    if (status === 'CANCELLED') {
      const action = request.status === 'NEW' ? 'Hủy yêu cầu' : 'Hủy xử lý';
      if (!window.confirm(`${action} yêu cầu "${request.title}" của căn hộ ${request.apartmentCode}?`)) return;
    }
    // Ghi chú hiển thị cho cư dân trên dòng thời gian; Hủy hộp thoại = không đổi trạng thái.
    const note = window.prompt('Ghi chú cho cư dân (không bắt buộc)', '');
    if (note === null) return;
    void updateRequest(request, status, note.trim().slice(0, 1000));
  }

  async function sendNotification(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError('');
    setMessage('');
    try {
      if (notification.audience === 'PERSONAL' && !notification.apartmentCode?.trim()) {
        throw new Error('Vui lòng nhập mã căn hộ cần nhận thông báo.');
      }
      await managerApi.createNotification({
        ...notification,
        userId: undefined,
        apartmentCode: notification.apartmentCode?.trim() || undefined,
      });
      const wasGeneral = notification.audience === 'GENERAL';
      setNotification(initialNotification);
      setOverview(current => ({ ...current, generalNotifications: current.generalNotifications + (wasGeneral ? 1 : 0) }));
      setMessage(wasGeneral ? 'Đã phát hành thông báo toàn khu.' : 'Đã gửi thông báo đến căn hộ.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  }

  async function updateBooking(booking: ManagerBooking, status: ManagerBookingStatus) {
    if (booking.status === status) return;
    setSavingId(booking.id);
    setError('');
    setMessage('');
    try {
      const updated = await managerApi.updateBookingStatus(booking.id, status);
      setBookings(current => current.map(item => item.id === updated.id ? updated : item));
      setMessage(`Đã ${status === 'CONFIRMED' ? 'duyệt' : 'hủy'} lịch đặt ${booking.facility}.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSavingId('');
    }
  }

  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div>
        <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '.25rem' }}>{heading.title}</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>{heading.sub}</p>
      </div>
      {hasData && <button className="btn btn-secondary" onClick={() => void load()} disabled={loading}><RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới</button>}
    </div>

    {message && <div style={{ color: 'var(--success-color)', display: 'flex', alignItems: 'center', gap: '.5rem' }}><CheckCircle2 className="w-4 h-4" />{message}</div>}
    {error && <div role="alert" style={{ color: 'var(--danger-color)' }}>{error}</div>}

    {section === 'tong-quan' && <><div className="stat-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', marginBottom: 0 }}>
      <Stat label="Cư dân" value={loading ? '—' : overview.residentCount} icon={Users} />
      <Stat label="Khách chờ duyệt" value={loading ? '—' : visitors.filter(isManagerPending).length} icon={ClipboardList} tone="var(--warning-color)" />
      <Stat label="Yêu cầu đang mở" value={loading ? '—' : overview.openRequests} icon={Wrench} tone="var(--warning-color)" />
      <Stat label="Lịch chờ duyệt" value={loading ? '—' : bookings.filter(booking => booking.status === 'PENDING').length} icon={CalendarDays} tone="var(--warning-color)" />
      <Stat label="Tiện ích hoạt động" value={loading ? '—' : overview.activeFacilities} icon={ClipboardList} tone="var(--success-color)" />
      <Stat label="Thông báo toàn khu" value={loading ? '—' : overview.generalNotifications} icon={Bell} />
    </div>

    <section className="glass-panel" style={{ padding: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <div><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.25rem' }}><Wallet className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Tổng quan thu phí</h2><p style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Số liệu lấy trực tiếp từ hóa đơn và giao dịch đã thu thành công.</p></div>
        <span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{loading ? 'Đang tải…' : `${revenue.totalInvoices} hóa đơn`}</span>
      </div>
      {loading ? <div style={{ color: 'var(--text-muted)' }}>Đang tải…</div> : <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '.75rem' }}>
          <div style={{ background: 'var(--surface-color)', borderRadius: 'var(--radius-md)', padding: '.9rem' }}><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.75rem', marginBottom: '.35rem' }}>Tổng phải thu</span><strong style={{ fontSize: '1.1rem' }}>{moneyText(revenue.billedAmount)}</strong></div>
          <div style={{ background: 'rgba(16,185,129,.08)', borderRadius: 'var(--radius-md)', padding: '.9rem' }}><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.75rem', marginBottom: '.35rem' }}>Đã thu</span><strong style={{ fontSize: '1.1rem', color: 'var(--success-color)' }}>{moneyText(revenue.collectedAmount)}</strong></div>
          <div style={{ background: 'rgba(245,158,11,.08)', borderRadius: 'var(--radius-md)', padding: '.9rem' }}><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.75rem', marginBottom: '.35rem' }}>Còn phải thu</span><strong style={{ fontSize: '1.1rem', color: 'var(--warning-color)' }}>{moneyText(revenue.outstandingAmount)}</strong></div>
          <div style={{ background: 'var(--surface-color)', borderRadius: 'var(--radius-md)', padding: '.9rem' }}><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.75rem', marginBottom: '.35rem' }}>Tỷ lệ thu</span><strong style={{ fontSize: '1.1rem', color: 'var(--primary-color)' }}>{revenue.billedAmount ? Math.round((revenue.collectedAmount / revenue.billedAmount) * 100) : 0}%</strong></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.75rem', flexWrap: 'wrap', marginTop: '1rem', color: 'var(--text-muted)', fontSize: '.8rem' }}><span>Đã thanh toán: {revenue.paidInvoices}</span><span>Chưa thanh toán: {revenue.unpaidInvoices}</span><span>Đang xử lý: {revenue.processingInvoices}</span><span>Quá hạn: {revenue.overdueInvoices}</span><span>Đã hủy: {revenue.cancelledInvoices}</span></div>
      </>}
    </section></>}

    {section === 'khach' && <section className="glass-panel" style={{ padding: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.25rem' }}><Users className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Duyệt khách thăm</h2><p style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Chỉ xử lý khách thăm đã đăng ký. Giao hàng/shipper do bảo vệ tiếp nhận tại chốt.</p></div>
        <span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{visibleVisitors.length} bản ghi</span>
      </div>
      <div className="filter-bar solid-panel" style={{ marginTop: '1rem' }}><div className="filter-group" style={{ flex: 1 }}><div style={{ position: 'relative', flex: 1 }}><Search className="w-4 h-4" style={{ position: 'absolute', left: '.75rem', top: '.75rem', color: 'var(--text-muted)' }} /><input className="form-input" style={{ paddingLeft: '2.25rem' }} value={visitorQuery} onChange={event => setVisitorQuery(event.target.value)} placeholder="Tìm tên, căn hộ, điện thoại hoặc mã" aria-label="Tìm khách thăm" /></div><select className="form-input" style={{ minWidth: 170, width: 'auto' }} value={visitorFilter} onChange={event => setVisitorFilter(event.target.value as VisitorFilter)} aria-label="Lọc khách thăm"><option value="PENDING">Chờ duyệt</option><option value="ALL">Tất cả trạng thái</option><option value="HIEU_LUC">Đã duyệt</option><option value="TU_CHOI">Từ chối</option><option value="DA_HUY">Đã hủy</option></select></div><span style={{ color: 'var(--text-muted)', fontSize: '.8rem', display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}><Filter className="w-4 h-4" /> Ưu tiên việc chờ duyệt</span></div>
      {loading ? <div style={{ color: 'var(--text-muted)' }}>Đang tải…</div> : visibleVisitors.length ? <div className="table-container"><table><thead><tr><th>Khách</th><th>Căn hộ</th><th>Thời gian</th><th>Loại / mã</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{visibleVisitors.map(visitor => { const status = visitorStatus(visitor); return <tr key={visitor.id}><td><b>{visitor.fullName}</b>{visitor.quaDem && <span className="badge badge-primary" style={{ marginLeft: '.4rem' }}>Qua đêm · {visitor.soDem} đêm</span>}<small style={{ display: 'block', color: 'var(--text-muted)' }}>{[visitor.phone, visitor.plateNumber].filter(Boolean).join(' · ')}{visitor.quaDem && visitor.cccdKhach ? ` · CCCD ${visitor.cccdKhach}` : ''}</small></td><td>{visitor.apartmentCode}</td><td>{timeRangeText(visitor)}</td><td>{visitor.createdBy === 'CU_DAN' ? 'Đăng ký trước' : 'Vãng lai'}<small style={{ display: 'block', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{visitor.code}</small></td><td><span className={status.className}>{status.text}</span>{visitor.status === 'TU_CHOI' && visitor.rejectReason && <small style={{ display: 'block', color: 'var(--text-muted)' }}>{visitor.rejectReason}</small>}</td><td>{isManagerPending(visitor) ? <div style={{ display: 'flex', gap: '.4rem' }}><button className="btn btn-primary" disabled={savingId === visitor.id} onClick={() => void decideVisitor(visitor, 'DUYET')}><CheckCircle2 className="w-4 h-4" /> Duyệt</button><button className="btn btn-secondary" disabled={savingId === visitor.id} onClick={() => void decideVisitor(visitor, 'TU_CHOI')}><XCircle className="w-4 h-4" /> Từ chối</button></div> : '—'}</td></tr>; })}</tbody></table></div> : <EmptyState>{visitors.length ? 'Không có khách thăm phù hợp với bộ lọc.' : 'Chưa có đăng ký khách thăm.'}</EmptyState>}
    </section>}

    {section === 'dat-cho' && <section className="glass-panel" style={{ padding: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}><div><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.25rem' }}><CalendarDays className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Duyệt lịch đặt tiện ích</h2><p style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Mặc định chỉ hiển thị lịch đang chờ để ban quản lý xử lý nhanh.</p></div><div style={{ display: 'flex', alignItems: 'center', gap: '.75rem' }}><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{visibleBookings.length} lịch</span><select className="form-input" style={{ minWidth: 165 }} value={bookingFilter} onChange={event => setBookingFilter(event.target.value as BookingFilter)} aria-label="Lọc lịch đặt tiện ích"><option value="PENDING">Chờ duyệt</option><option value="ALL">Tất cả trạng thái</option><option value="CONFIRMED">Đã duyệt</option><option value="CANCELLED">Đã hủy</option></select></div></div>
      {loading ? <div style={{ color: 'var(--text-muted)' }}>Đang tải…</div> : visibleBookings.length ? <div className="table-container" style={{ marginTop: '1rem' }}><table><thead><tr><th>Tiện ích</th><th>Căn hộ</th><th>Ngày đặt</th><th>Khung giờ</th><th>Trạng thái</th></tr></thead><tbody>{visibleBookings.map(booking => <tr key={booking.id}><td><b>{booking.facility}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{timeText(booking.createdAt)}</small></td><td>{booking.apartmentCode}</td><td>{dateText(booking.date)}</td><td>{booking.startTime.slice(0, 5)}–{booking.endTime.slice(0, 5)}</td><td><select aria-label={`Trạng thái lịch ${booking.facility}`} className="form-input" style={{ minWidth: 145 }} value={booking.status} disabled={savingId === booking.id || booking.status === 'CANCELLED'} onChange={event => void updateBooking(booking, event.target.value as ManagerBookingStatus)}>{bookingOptions(booking.status).map(status => <option key={status} value={status}>{bookingStatusText(status)}</option>)}</select><small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '.25rem' }}>{bookingStatusText(booking.status)}</small></td></tr>)}</tbody></table></div> : <EmptyState>{bookings.length ? 'Không có lịch đặt phù hợp với bộ lọc.' : 'Chưa có lịch đặt tiện ích.'}</EmptyState>}
    </section>}

    {section === 'lich-bao-tri' && <LichBaoTriQuanLy />}

    {section === 'yeu-cau' && <section className="glass-panel" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}><div><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.25rem' }}><Wrench className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Xử lý yêu cầu dịch vụ</h2><p style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Luồng xử lý: <b>Mới</b> → <b>Đang xử lý</b> → <b>Hoàn tất</b>. Nếu không thể xử lý, hãy hủy yêu cầu.</p></div><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{visibleRequests.length} yêu cầu</span></div>
        <div className="filter-bar solid-panel" style={{ marginTop: '1rem' }}><div className="filter-group" style={{ flex: 1 }}><div style={{ position: 'relative', flex: 1 }}><Search className="w-4 h-4" style={{ position: 'absolute', left: '.75rem', top: '.75rem', color: 'var(--text-muted)' }} /><input className="form-input" style={{ paddingLeft: '2.25rem' }} value={requestQuery} onChange={event => setRequestQuery(event.target.value)} placeholder="Tìm yêu cầu, căn hộ..." aria-label="Tìm yêu cầu dịch vụ" /></div><select className="form-input" style={{ minWidth: 155, width: 'auto' }} value={requestFilter} onChange={event => setRequestFilter(event.target.value as RequestFilter)} aria-label="Lọc yêu cầu dịch vụ"><option value="OPEN">Đang cần xử lý</option><option value="ALL">Tất cả trạng thái</option><option value="DONE">Hoàn tất</option><option value="CANCELLED">Đã hủy</option></select></div></div>
        {loading ? <div style={{ color: 'var(--text-muted)' }}>Đang tải…</div> : visibleRequests.length ? <div className="request-list">{visibleRequests.map(request => { const actions = requestActions(request.status); return <article className="request-card" key={request.id}><div className="request-card-main"><div style={{ display: 'flex', alignItems: 'center', gap: '.6rem', flexWrap: 'wrap' }}><span className="badge badge-primary">{nhanLoai(request.category)}</span><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Căn hộ {request.apartmentCode}</span></div><h3 className="request-card-title">{request.title}</h3><p className="request-card-detail">{request.detail || 'Cư dân chưa cung cấp mô tả chi tiết.'}</p><div className="request-card-meta"><span>Gửi lúc {timeText(request.createdAt)}</span><span>Cập nhật {timeText(request.updatedAt)}</span></div><DinhKemPhanAnh items={request.attachments} /><DongThoiGianPhanAnh history={request.history} />{request.rating != null && <div style={{ marginTop: '.5rem', fontSize: '.8rem' }}>Cư dân đánh giá: <SaoDanhGia value={request.rating} />{request.ratingComment && <span style={{ color: 'var(--text-secondary)' }}> — {request.ratingComment}</span>}</div>}</div><div className="request-card-actions"><div className="request-card-status"><span className="request-card-label">Trạng thái</span><span className={badgeClass(request.status)}>{requestStatusText(request.status)}</span></div><div><span className="request-card-label">Thao tác</span>{actions.length > 0 ? <div className="request-card-buttons">{actions.map(action => <button key={action.status} className={`btn ${action.className}`} style={{ padding: '.5rem .7rem', fontSize: '.78rem' }} disabled={savingId === request.id} onClick={() => handleRequestAction(request, action.status)}>{action.label}</button>)}</div> : <div style={{ color: 'var(--text-muted)', fontSize: '.8rem', marginTop: '.35rem' }}>Yêu cầu đã kết thúc</div>}</div></div></article>; })}</div> : <EmptyState>{requests.length ? 'Không có yêu cầu phù hợp với bộ lọc.' : 'Chưa có yêu cầu dịch vụ.'}</EmptyState>}
      </section>}

      {section === 'thong-bao' && <section className="glass-panel" style={{ padding: '1.25rem' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.25rem' }}><Bell className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Phát hành thông báo</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '.8rem', marginBottom: '1rem' }}>Gửi toàn khu hoặc gửi theo mã căn hộ, không cần nhớ User ID.</p>
        <form onSubmit={sendNotification} style={{ display: 'grid', gap: '.8rem' }}>
          <label className="form-group">Phạm vi<select className="form-input" value={notification.audience} onChange={event => setNotification({ ...notification, audience: event.target.value as ManagerNotificationInput['audience'], apartmentCode: undefined })}><option value="GENERAL">Toàn khu</option><option value="PERSONAL">Theo căn hộ</option></select></label>
          {notification.audience === 'PERSONAL' && <label className="form-group">Mã căn hộ<input className="form-input" required value={notification.apartmentCode ?? ''} onChange={event => setNotification({ ...notification, apartmentCode: event.target.value })} placeholder="Ví dụ: A-101" /><small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '.3rem' }}>Tất cả cư dân đang liên kết với căn hộ này sẽ nhận được thông báo.</small></label>}
          <label className="form-group">Tiêu đề<input className="form-input" required value={notification.title} onChange={event => setNotification({ ...notification, title: event.target.value })} placeholder="Ví dụ: Lịch bảo trì thang máy" /></label>
          <label className="form-group">Nội dung<textarea className="form-input" rows={5} required value={notification.content} onChange={event => setNotification({ ...notification, content: event.target.value })} placeholder="Nội dung cư dân sẽ nhận được" /></label>
          <button className="btn btn-primary" type="submit" disabled={sending}><Send className="w-4 h-4" />{sending ? 'Đang phát hành…' : 'Gửi thông báo'}</button>
        </form>
      </section>}
  </div>;
}
