import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlarmClock, Bell, CalendarDays, CheckCircle2, ClipboardList, RefreshCw, Send, UserCheck, Users, Wallet, Wrench, XCircle } from 'lucide-react';
import { managerApi, PRIORITY_LABEL, type RequestAssignmentInput, type RequestPriority, type ManagerBooking, type ManagerBookingStatus, type ManagerNotificationInput, type ManagerOverview, type ManagerRequest, type ManagerRequestStatus, type ManagerRevenueSummary } from '../api/manager';
import { visitorsApi, type Visitor } from '../api/visitors';
import { ApiError } from '../api/client';
import { DinhKemPhanAnh, DongThoiGianPhanAnh, SaoDanhGia } from '../components/PhanAnh';
import { nhanLoai } from '../components/phanAnhNhan';
import { Alert, Badge, EmptyState, Field, LoadingState, Modal, PageHeader, Panel, SearchBox, StatCard, useConfirm, useToast, type Tone } from '../components/ui';
import { LichBaoTriQuanLy } from './manager/LichBaoTriQuanLy';
import { RejectReasonModal } from './RejectReasonModal';
import { RequestAssignModal } from './RequestAssignModal';
import { useQuyen } from '../auth/useQuyen';
import '../styles/van-hanh.css';

const emptyOverview: ManagerOverview = { residentCount: 0, pendingVisitors: 0, openRequests: 0, activeFacilities: 0, generalNotifications: 0 };
const emptyRevenue: ManagerRevenueSummary = { totalInvoices: 0, paidInvoices: 0, unpaidInvoices: 0, processingInvoices: 0, overdueInvoices: 0, cancelledInvoices: 0, billedAmount: 0, collectedAmount: 0, outstandingAmount: 0 };
const initialNotification: ManagerNotificationInput = { audience: 'GENERAL', title: '', content: '', type: 'ANNOUNCEMENT' };

type VisitorFilter = 'PENDING' | 'ALL' | 'HIEU_LUC' | 'TU_CHOI' | 'DA_HUY';
type RequestFilter = 'OPEN' | 'ALL' | 'DONE' | 'CANCELLED';
type PriorityFilter = 'ALL' | RequestPriority;
type BookingFilter = 'PENDING' | 'ALL' | 'CONFIRMED' | 'CANCELLED';
type RequestAction = { status: Exclude<ManagerRequestStatus, 'NEW'>; label: string; className: string };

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
function visitorStatus(visitor: Visitor): { text: string; tone: Tone } {
  if (visitor.status === 'TU_CHOI') return { text: 'Từ chối', tone: 'danger' };
  if (visitor.status === 'DA_HUY') return { text: 'Đã hủy', tone: 'neutral' };
  if (visitor.expired) return { text: 'Hết hạn', tone: 'neutral' };
  if (visitor.status === 'HIEU_LUC') return { text: 'Đã duyệt', tone: 'success' };
  return { text: visitor.createdBy === 'BAO_VE' ? 'Chờ cư dân xác nhận' : 'Chờ duyệt', tone: 'warning' };
}

/** Quản lý chỉ duyệt khách đăng ký trước; vãng lai do cư dân/bảo vệ quyết (bảng 3.1). */
function isManagerPending(visitor: Visitor) {
  // Hết hạn thì không còn duyệt được (backend trả 409) — không tính là đang chờ.
  return visitor.createdBy === 'CU_DAN' && visitor.status === 'CHO_DUYET' && !visitor.expired;
}

function timeRangeText(visitor: Visitor) {
  return `${timeText(visitor.validFrom)} – ${timeText(visitor.validTo)}`;
}

function requestStatusText(status: ManagerRequestStatus) {
  return { NEW: 'Mới', PROCESSING: 'Đang xử lý', DONE: 'Hoàn tất', CANCELLED: 'Đã hủy' }[status];
}

const PRIORITY_TONE: Record<RequestPriority, Tone> = { URGENT: 'danger', HIGH: 'warning', NORMAL: 'neutral', LOW: 'neutral' };
const PRIORITY_RANK: Record<RequestPriority, number> = { URGENT: 3, HIGH: 2, NORMAL: 1, LOW: 0 };

/** Quá hạn lên đầu, rồi ưu tiên cao trước; cùng hạng giữ thứ tự backend trả. */
function compareRequests(a: ManagerRequest, b: ManagerRequest) {
  return Number(!!b.overdue) - Number(!!a.overdue)
    || PRIORITY_RANK[b.priority ?? 'NORMAL'] - PRIORITY_RANK[a.priority ?? 'NORMAL'];
}

function bookingStatusText(status: ManagerBookingStatus) {
  return { PENDING: 'Chờ duyệt', CONFIRMED: 'Đã duyệt', CANCELLED: 'Đã hủy' }[status];
}

function statusTone(status: ManagerRequestStatus | ManagerBookingStatus): Tone {
  if (status === 'DONE' || status === 'CONFIRMED') return 'success';
  if (status === 'NEW') return 'primary';
  if (status === 'PENDING' || status === 'PROCESSING') return 'warning';
  return 'neutral';
}

function bookingOptions(status: ManagerBookingStatus): ManagerBookingStatus[] {
  if (status === 'PENDING') return ['PENDING', 'CONFIRMED', 'CANCELLED'];
  if (status === 'CONFIRMED') return ['CONFIRMED', 'CANCELLED'];
  return ['CANCELLED'];
}

function requestActions(status: ManagerRequestStatus): RequestAction[] {
  if (status === 'NEW') return [
    { status: 'PROCESSING', label: 'Tiếp nhận', className: 'btn-primary' },
    { status: 'CANCELLED', label: 'Hủy yêu cầu', className: 'btn-outline-danger' },
  ];
  if (status === 'PROCESSING') return [
    { status: 'DONE', label: 'Hoàn tất', className: 'btn-success' },
    { status: 'CANCELLED', label: 'Hủy xử lý', className: 'btn-outline-danger' },
  ];
  return [];
}

/**
 * Xác nhận đổi trạng thái yêu cầu + ghi chú cho cư dân (không bắt buộc) trong một hộp thoại —
 * thay cho cặp window.confirm + window.prompt cũ. Bấm Hủy = không đổi trạng thái.
 */
function RequestActionModal({ request, action, onClose, onConfirm }: {
  request: ManagerRequest;
  action: RequestAction;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState('');
  const huy = action.status === 'CANCELLED';
  const title = action.status === 'DONE' ? 'Xác nhận đã xử lý xong?' : action.status === 'PROCESSING' ? 'Tiếp nhận yêu cầu?' : `${action.label}?`;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onConfirm(note.trim().slice(0, 1000));
    onClose();
  };
  return (
    <Modal title={title} onClose={onClose} width={480} footer={<>
      <button type="button" className="btn btn-secondary" onClick={onClose}>Không</button>
      <button type="submit" form="request-action-form" className={`btn ${huy ? 'btn-danger' : 'btn-primary'}`}>{action.label}</button>
    </>}>
      <form id="request-action-form" onSubmit={submit} className="stack-sm">
        <div className="text-sm text-secondary">Yêu cầu <b>"{request.title}"</b> của căn hộ {request.apartmentCode}.</div>
        <Field label="Ghi chú cho cư dân" htmlFor="request-note" hint="Không bắt buộc · hiển thị trên dòng thời gian của yêu cầu." className="m-0">
          <textarea id="request-note" className="form-input" rows={3} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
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
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [assigning, setAssigning] = useState<ManagerRequest | null>(null);
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>('PENDING');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [rejecting, setRejecting] = useState<Visitor | null>(null);
  const [pendingAction, setPendingAction] = useState<{ request: ManagerRequest; action: RequestAction } | null>(null);
  const toast = useToast();
  const confirm = useConfirm();
  // Bảo vệ được cấp REQUEST_MANAGE/NOTIFICATION_SEND chỉ vào đúng section đó; section nào chỉ tải
  // API của mình. Tổng quan chỉ tải yêu cầu (thẻ "Quá hạn xử lý") khi có REQUEST_MANAGE.
  const coYeuCau = useQuyen().co('REQUEST_MANAGE');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      // [PL2 T13 - Trần Đoàn Khỏe] Nạp dữ liệu theo mục vận hành của Ban quản lý.
      const tongQuan = section === 'tong-quan';
      // Mỗi điều kiện đứng trước lời gọi API. Ví dụ vào mục khách thì chỉ gọi listAll để nạp lượt thăm.
      await Promise.all([
        tongQuan && managerApi.overview().then(setOverview),
        tongQuan && managerApi.revenue().then(setRevenue),
        (tongQuan || section === 'khach') && visitorsApi.listAll({}).then(setVisitors),
        // Trên trang tổng quan, chỉ tải thêm các yêu cầu khi tài khoản có quyền xem mục này.
        ((tongQuan && coYeuCau) || section === 'yeu-cau') && managerApi.requests().then(setRequests),
        (tongQuan || section === 'dat-cho') && managerApi.bookings().then(setBookings),
      ]);
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [section, coYeuCau]);

  useEffect(() => { void load(); }, [load]);
  const heading = SECTION_TITLE[section];
  const hasData = section !== 'lich-bao-tri' && section !== 'thong-bao';

  // [PL2 T05 - Trần Đoàn Khỏe] Ban quản lý tra cứu khách trên danh sách đã tải.
  const visibleVisitors = useMemo(() => {
    const query = visitorQuery.trim().toLowerCase();
    // Mục chờ duyệt chỉ tính lượt do cư dân tạo, còn hạn và đang ở trạng thái CHO_DUYET.
    return visitors.filter(visitor => (visitorFilter === 'ALL' || (visitorFilter === 'PENDING' ? isManagerPending(visitor) : visitor.status === visitorFilter))
      // Sau khi lọc trạng thái, chỉ cần một trường chứa từ khóa. Bỏ trống từ khóa sẽ giữ mọi lượt đã lọc.
      && (!query || [visitor.fullName, visitor.phone ?? '', visitor.apartmentCode, visitor.plateNumber ?? '', visitor.code].some(value => value.toLowerCase().includes(query))));
  }, [visitorFilter, visitorQuery, visitors]);

  const visibleRequests = useMemo(() => {
    const query = requestQuery.trim().toLowerCase();
    return requests.filter(request => (requestFilter === 'ALL'
      || (requestFilter === 'OPEN' && (request.status === 'NEW' || request.status === 'PROCESSING'))
      || request.status === requestFilter)
      && (priorityFilter === 'ALL' || (request.priority ?? 'NORMAL') === priorityFilter)
      && (!overdueOnly || request.overdue)
      && (!query || [request.title, request.category, request.apartmentCode, request.detail ?? '', request.assigneeName ?? ''].some(value => value.toLowerCase().includes(query))))
      .sort(compareRequests);
  }, [requestFilter, requestQuery, priorityFilter, overdueOnly, requests]);

  const visibleBookings = useMemo(() => bookings.filter(booking => bookingFilter === 'ALL' || booking.status === bookingFilter), [bookingFilter, bookings]);

  /** Từ chối cần lý do — nhập ở RejectReasonModal rồi mới gọi hàm này. */
  async function decideVisitor(visitor: Visitor, decision: 'DUYET' | 'TU_CHOI', reason?: string) {
    if (decision === 'TU_CHOI' && !reason) return;
    // Đánh dấu đúng dòng đang gửi yêu cầu để giao diện biết lượt khách nào đang được xử lý.
    setSavingId(visitor.id);
    try {
      // [PL2 T05 - Trần Đoàn Khỏe] Duyệt hoặc từ chối một lượt khách.
      const updated = await visitorsApi.decide(visitor.id, { decision, reason });
      // Dùng bản ghi máy chủ trả về để cập nhật trạng thái và giữ nguyên các dòng khách khác.
      setVisitors(current => current.map(item => item.id === updated.id ? updated : item));
      toast.success(`Đã ${decision === 'DUYET' ? 'duyệt' : 'từ chối'} khách ${visitor.fullName}.`);
    } catch (err) {
      // 409: người khác vừa xử lý — tải lại để thấy trạng thái thật.
      if (err instanceof ApiError && err.status === 409) void load();
      toast.error(errorText(err));
    } finally {
      setSavingId('');
    }
  }

  async function updateRequest(request: ManagerRequest, status: ManagerRequestStatus, note?: string) {
    if (request.status === status) return;
    setSavingId(request.id);
    try {
      const updated = await managerApi.updateRequestStatus(request.id, status, note);
      setRequests(current => current.map(item => item.id === updated.id ? updated : item));
      const wasOpen = request.status === 'NEW' || request.status === 'PROCESSING';
      const isOpen = status === 'NEW' || status === 'PROCESSING';
      setOverview(current => ({ ...current, openRequests: Math.max(0, current.openRequests + Number(isOpen) - Number(wasOpen)) }));
      toast.success('Đã cập nhật trạng thái yêu cầu dịch vụ.');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSavingId('');
    }
  }

  async function assignRequest(request: ManagerRequest, input: RequestAssignmentInput) {
    setSavingId(request.id);
    try {
      const updated = await managerApi.assignRequest(request.id, input);
      setRequests(current => current.map(item => item.id === updated.id ? updated : item));
      toast.success(input.assigneeId ? `Đã phân công cho ${input.assigneeName ?? 'nhân viên'}.` : 'Đã cập nhật (bỏ phân công).');
      return true;
    } catch (err) {
      toast.error(errorText(err));
      return false;
    } finally {
      setSavingId('');
    }
  }

  async function sendNotification(event: FormEvent) {
    event.preventDefault();
    setSending(true);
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
      toast.success(wasGeneral ? 'Đã phát hành thông báo toàn khu.' : 'Đã gửi thông báo đến căn hộ.');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSending(false);
    }
  }

  async function updateBooking(booking: ManagerBooking, status: ManagerBookingStatus) {
    if (booking.status === status) return;
    // Lịch đã hủy không đổi lại được (bookingOptions) nên hỏi lại trước khi hủy.
    if (status === 'CANCELLED' && !(await confirm({
      title: `Hủy lịch đặt ${booking.facility}?`,
      message: `Căn hộ ${booking.apartmentCode} · ${dateText(booking.date)} ${booking.startTime.slice(0, 5)}–${booking.endTime.slice(0, 5)}. Lịch đã hủy không đổi lại được.`,
      confirmText: 'Hủy lịch', cancelText: 'Không', tone: 'danger',
    }))) return;
    setSavingId(booking.id);
    try {
      const updated = await managerApi.updateBookingStatus(booking.id, status);
      setBookings(current => current.map(item => item.id === updated.id ? updated : item));
      toast.success(`Đã ${status === 'CONFIRMED' ? 'duyệt' : 'hủy'} lịch đặt ${booking.facility}.`);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSavingId('');
    }
  }

  const dash = (value: number) => (loading ? '—' : value);
  const retry = <button className="btn btn-secondary btn-sm" onClick={() => void load()}><RefreshCw className="w-4 h-4" /> Thử lại</button>;
  // Lỗi tải mà chưa có dữ liệu thì chỉ hiện Alert phía trên, không hiện "trống" gây hiểu nhầm.
  const blocked = !!loadError;

  return <div className="fade-in ops-page">
    {rejecting && (
      <RejectReasonModal
        title="Từ chối khách thăm?"
        message={<>Khách <b>{rejecting.fullName}</b> (căn {rejecting.apartmentCode}).</>}
        onClose={() => setRejecting(null)}
        onConfirm={reason => void decideVisitor(rejecting, 'TU_CHOI', reason)}
      />
    )}
    {pendingAction && (
      <RequestActionModal
        request={pendingAction.request}
        action={pendingAction.action}
        onClose={() => setPendingAction(null)}
        onConfirm={note => void updateRequest(pendingAction.request, pendingAction.action.status, note)}
      />
    )}
    {assigning && (
      <RequestAssignModal
        request={assigning}
        onClose={() => setAssigning(null)}
        onSubmit={input => assignRequest(assigning, input)}
      />
    )}

    <PageHeader
      title={heading.title}
      subtitle={heading.sub}
      actions={hasData && <button className="btn btn-secondary" onClick={() => void load()} disabled={loading}><RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới</button>}
    />

    <div className="stack-lg">
      {hasData && loadError && (
        <Alert tone="danger" title="Không tải được dữ liệu điều hành" action={retry}>{loadError}</Alert>
      )}

      {section === 'tong-quan' && <>
        <div className="ops-stats">
          <StatCard label="Cư dân" value={dash(overview.residentCount)} icon={<Users className="w-5 h-5" />} />
          <StatCard label="Khách chờ duyệt" value={dash(visitors.filter(isManagerPending).length)} icon={<ClipboardList className="w-5 h-5" />} tone="warning" />
          <StatCard label="Yêu cầu đang mở" value={dash(overview.openRequests)} icon={<Wrench className="w-5 h-5" />} tone="warning" />
          {coYeuCau && <StatCard label="Quá hạn xử lý" value={dash(requests.filter(request => request.overdue).length)} icon={<AlarmClock className="w-5 h-5" />} tone="danger" to="/operations/yeu-cau" />}
          <StatCard label="Lịch chờ duyệt" value={dash(bookings.filter(booking => booking.status === 'PENDING').length)} icon={<CalendarDays className="w-5 h-5" />} tone="warning" />
          <StatCard label="Tiện ích hoạt động" value={dash(overview.activeFacilities)} icon={<ClipboardList className="w-5 h-5" />} tone="success" />
          <StatCard label="Thông báo toàn khu" value={dash(overview.generalNotifications)} icon={<Bell className="w-5 h-5" />} />
        </div>

        <Panel title="Tổng quan thu phí" icon={<Wallet className="w-4 h-4 text-accent" />}
          actions={<span className="text-xs text-muted">{loading ? 'Đang tải…' : `${revenue.totalInvoices} hóa đơn`}</span>}>
          <p className="text-sm text-muted mb-4">Số liệu lấy trực tiếp từ hóa đơn và giao dịch đã thu thành công.</p>
          {loading ? <LoadingState /> : <div className="stack-sm">
            <div className="ops-stats">
              <div className="metric-tile"><span className="text-xs text-muted">Tổng phải thu</span><strong className="metric-value tabular">{moneyText(revenue.billedAmount)}</strong></div>
              <div className="metric-tile success"><span className="text-xs text-muted">Đã thu</span><strong className="metric-value tabular">{moneyText(revenue.collectedAmount)}</strong></div>
              <div className="metric-tile warning"><span className="text-xs text-muted">Còn phải thu</span><strong className="metric-value tabular">{moneyText(revenue.outstandingAmount)}</strong></div>
              <div className="metric-tile primary"><span className="text-xs text-muted">Tỷ lệ thu</span><strong className="metric-value tabular">{revenue.billedAmount ? Math.round((revenue.collectedAmount / revenue.billedAmount) * 100) : 0}%</strong></div>
            </div>
            <div className="row mt-2">
              <Badge tone="success">Đã thanh toán: {revenue.paidInvoices}</Badge>
              <Badge tone="warning">Chưa thanh toán: {revenue.unpaidInvoices}</Badge>
              <Badge tone="primary">Đang xử lý: {revenue.processingInvoices}</Badge>
              <Badge tone="danger">Quá hạn: {revenue.overdueInvoices}</Badge>
              <Badge tone="neutral">Đã hủy: {revenue.cancelledInvoices}</Badge>
            </div>
          </div>}
        </Panel>
      </>}

      {section === 'khach' && <section aria-label="Danh sách khách thăm">
        <p className="text-sm text-muted mb-4">Chỉ xử lý khách thăm đã đăng ký. Giao hàng/shipper do bảo vệ tiếp nhận tại chốt.</p>
        <div className="toolbar">
          <SearchBox value={visitorQuery} onChange={setVisitorQuery} placeholder="Tìm tên, căn hộ, điện thoại hoặc mã" label="Tìm khách thăm" />
          <select className="form-input compact" value={visitorFilter} onChange={event => setVisitorFilter(event.target.value as VisitorFilter)} aria-label="Lọc khách thăm">
            <option value="PENDING">Chờ duyệt</option><option value="ALL">Tất cả trạng thái</option><option value="HIEU_LUC">Đã duyệt</option><option value="TU_CHOI">Từ chối</option><option value="DA_HUY">Đã hủy</option>
          </select>
          <span className="ml-auto text-xs text-muted">{visibleVisitors.length} bản ghi</span>
        </div>
        {loading ? <div className="panel"><LoadingState /></div> : blocked ? null : visibleVisitors.length ? <div className="table-container panel ops-table"><table>
          <thead><tr><th>Khách</th><th>Căn hộ</th><th>Thời gian</th><th>Loại / mã</th><th>Trạng thái</th><th className="actions">Thao tác</th></tr></thead>
          <tbody>{visibleVisitors.map(visitor => {
            const status = visitorStatus(visitor);
            return <tr key={visitor.id}>
              <td>
                <span className="row gap-1"><span className="font-semibold">{visitor.fullName}</span>{visitor.quaDem && <Badge tone="primary">Qua đêm · {visitor.soDem} đêm</Badge>}</span>
                <span className="cell-sub">{[visitor.phone, visitor.plateNumber].filter(Boolean).join(' · ')}{visitor.quaDem && visitor.cccdKhach ? ` · CCCD ${visitor.cccdKhach}` : ''}</span>
              </td>
              <td>{visitor.apartmentCode}</td>
              <td className="tabular">{timeRangeText(visitor)}</td>
              <td>{visitor.createdBy === 'CU_DAN' ? 'Đăng ký trước' : 'Vãng lai'}<span className="cell-sub mono">{visitor.code}</span></td>
              <td><Badge tone={status.tone}>{status.text}</Badge>{visitor.status === 'TU_CHOI' && visitor.rejectReason && <span className="cell-sub">{visitor.rejectReason}</span>}</td>
              <td className="actions">{isManagerPending(visitor) ? <span className="row-actions">
                <button className="btn btn-success btn-sm" disabled={savingId === visitor.id} onClick={() => void decideVisitor(visitor, 'DUYET')}><CheckCircle2 className="w-4 h-4" /> Duyệt</button>
                <button className="btn btn-outline-danger btn-sm" disabled={savingId === visitor.id} onClick={() => setRejecting(visitor)}><XCircle className="w-4 h-4" /> Từ chối</button>
              </span> : <span className="text-muted">—</span>}</td>
            </tr>;
          })}</tbody>
        </table></div> : <div className="panel"><EmptyState icon={<Users className="w-6 h-6" />} title={visitors.length ? 'Không có khách thăm phù hợp với bộ lọc' : 'Chưa có đăng ký khách thăm'}
          description={visitors.length ? 'Đổi bộ lọc trạng thái hoặc từ khóa để xem thêm.' : 'Khách do cư dân đăng ký trước sẽ hiện ở đây để ban quản lý duyệt.'} /></div>}
      </section>}

      {section === 'dat-cho' && <section aria-label="Danh sách lịch đặt tiện ích">
        <p className="text-sm text-muted mb-4">Mặc định chỉ hiển thị lịch đang chờ để ban quản lý xử lý nhanh.</p>
        <div className="toolbar">
          <select className="form-input compact" value={bookingFilter} onChange={event => setBookingFilter(event.target.value as BookingFilter)} aria-label="Lọc lịch đặt tiện ích">
            <option value="PENDING">Chờ duyệt</option><option value="ALL">Tất cả trạng thái</option><option value="CONFIRMED">Đã duyệt</option><option value="CANCELLED">Đã hủy</option>
          </select>
          <span className="ml-auto text-xs text-muted">{visibleBookings.length} lịch</span>
        </div>
        {loading ? <div className="panel"><LoadingState /></div> : blocked ? null : visibleBookings.length ? <div className="table-container panel ops-table"><table>
          <thead><tr><th>Tiện ích</th><th>Căn hộ</th><th>Ngày đặt</th><th>Khung giờ</th><th>Trạng thái</th><th className="actions">Đổi trạng thái</th></tr></thead>
          <tbody>{visibleBookings.map(booking => <tr key={booking.id}>
            <td><span className="font-semibold">{booking.facility}</span><span className="cell-sub">{timeText(booking.createdAt)}</span></td>
            <td>{booking.apartmentCode}</td>
            <td className="tabular">{dateText(booking.date)}</td>
            <td className="tabular">{booking.startTime.slice(0, 5)}–{booking.endTime.slice(0, 5)}</td>
            <td><Badge tone={statusTone(booking.status)}>{bookingStatusText(booking.status)}</Badge></td>
            <td className="actions">{booking.status === 'CANCELLED' ? <span className="text-muted">—</span> :
              <select aria-label={`Trạng thái lịch ${booking.facility}`} className="form-input compact" value={booking.status} disabled={savingId === booking.id} onChange={event => void updateBooking(booking, event.target.value as ManagerBookingStatus)}>
                {bookingOptions(booking.status).map(status => <option key={status} value={status}>{bookingStatusText(status)}</option>)}
              </select>}
            </td>
          </tr>)}</tbody>
        </table></div> : <div className="panel"><EmptyState icon={<CalendarDays className="w-6 h-6" />} title={bookings.length ? 'Không có lịch đặt phù hợp với bộ lọc' : 'Chưa có lịch đặt tiện ích'}
          description={bookings.length ? 'Chọn "Tất cả trạng thái" để xem lịch đã xử lý.' : 'Lịch cư dân đặt tiện ích sẽ hiện ở đây.'} /></div>}
      </section>}

      {section === 'lich-bao-tri' && <LichBaoTriQuanLy />}

      {section === 'yeu-cau' && <section aria-label="Danh sách yêu cầu dịch vụ">
        <p className="text-sm text-muted mb-4">Luồng xử lý: <b>Mới</b> → <b>Đang xử lý</b> → <b>Hoàn tất</b>. Nếu không thể xử lý, hãy hủy yêu cầu.</p>
        <div className="toolbar">
          <SearchBox value={requestQuery} onChange={setRequestQuery} placeholder="Tìm yêu cầu, căn hộ..." label="Tìm yêu cầu dịch vụ" />
          <select className="form-input compact" value={requestFilter} onChange={event => setRequestFilter(event.target.value as RequestFilter)} aria-label="Lọc yêu cầu dịch vụ">
            <option value="OPEN">Đang cần xử lý</option><option value="ALL">Tất cả trạng thái</option><option value="DONE">Hoàn tất</option><option value="CANCELLED">Đã hủy</option>
          </select>
          <select className="form-input compact" value={priorityFilter} onChange={event => setPriorityFilter(event.target.value as PriorityFilter)} aria-label="Lọc theo mức ưu tiên">
            <option value="ALL">Mọi mức ưu tiên</option>
            {(['URGENT', 'HIGH', 'NORMAL', 'LOW'] as const).map(priority => <option key={priority} value={priority}>{PRIORITY_LABEL[priority]}</option>)}
          </select>
          <label className="rq-check"><input type="checkbox" checked={overdueOnly} onChange={event => setOverdueOnly(event.target.checked)} /> Chỉ quá hạn</label>
          <span className="ml-auto text-xs text-muted">{visibleRequests.length} yêu cầu</span>
        </div>
        {loading ? <div className="panel"><LoadingState /></div> : blocked ? null : visibleRequests.length ? <div className="request-list">{visibleRequests.map(request => {
          const actions = requestActions(request.status);
          const priority = request.priority ?? 'NORMAL';
          const open = request.status === 'NEW' || request.status === 'PROCESSING';
          return <article className={`request-card${request.overdue ? ' rq-overdue' : ''}`} key={request.id}>
            <div className="request-card-main">
              <div className="row"><Badge tone="primary">{nhanLoai(request.category)}</Badge><span className={priority === 'LOW' ? 'rq-priority-low' : undefined}><Badge tone={PRIORITY_TONE[priority]}>{PRIORITY_LABEL[priority]}</Badge></span>{request.overdue && <Badge tone="danger" dot>Quá hạn</Badge>}<span className="text-sm text-muted">Căn hộ {request.apartmentCode}</span></div>
              <h3 className="request-card-title">{request.title}</h3>
              <p className="request-card-detail">{request.detail || 'Cư dân chưa cung cấp mô tả chi tiết.'}</p>
              <div className="request-card-meta"><span>Gửi lúc {timeText(request.createdAt)}</span><span>Cập nhật {timeText(request.updatedAt)}</span></div>
              <DinhKemPhanAnh items={request.attachments} />
              <DongThoiGianPhanAnh history={request.history} />
              {request.rating != null && <div className="text-sm mt-2">Cư dân đánh giá: <SaoDanhGia value={request.rating} />{request.ratingComment && <span className="text-secondary"> — {request.ratingComment}</span>}</div>}
            </div>
            <div className="request-card-actions">
              <div className="request-card-status"><span className="request-card-label">Trạng thái</span><Badge tone={statusTone(request.status)}>{requestStatusText(request.status)}</Badge></div>
              <div className="rq-assign">
                <div className="rq-assign-row"><span className="request-card-label">Phụ trách</span><span className={request.assigneeName ? 'font-semibold' : 'text-muted'}>{request.assigneeName ?? 'Chưa phân công'}</span></div>
                <div className="rq-assign-row"><span className="request-card-label">Hạn xử lý</span>{request.dueAt
                  ? <span className={`tabular${request.overdue ? ' text-danger font-semibold' : ''}`}>{timeText(request.dueAt)}</span>
                  : <span className="text-muted">Chưa đặt</span>}</div>
                {open && <button className="btn btn-secondary btn-sm" disabled={savingId === request.id} onClick={() => setAssigning(request)}><UserCheck className="w-4 h-4" /> Phân công</button>}
              </div>
              <div>
                <span className="request-card-label">Thao tác</span>
                {actions.length > 0
                  ? <div className="request-card-buttons">{actions.map(action => <button key={action.status} className={`btn btn-sm ${action.className}`} disabled={savingId === request.id} onClick={() => setPendingAction({ request, action })}>{action.label}</button>)}</div>
                  : <div className="text-sm text-muted mt-2">Yêu cầu đã kết thúc</div>}
              </div>
            </div>
          </article>;
        })}</div> : <div className="panel"><EmptyState icon={<Wrench className="w-6 h-6" />} title={requests.length ? 'Không có yêu cầu phù hợp với bộ lọc' : 'Chưa có yêu cầu dịch vụ'}
          description={requests.length ? 'Đổi bộ lọc hoặc từ khóa để xem thêm.' : 'Yêu cầu cư dân gửi từ app sẽ hiện ở đây.'} /></div>}
      </section>}

      {section === 'thong-bao' && <Panel title="Phát hành thông báo" icon={<Bell className="w-4 h-4 text-accent" />} className="ops-narrow">
        <p className="text-sm text-muted mb-4">Gửi toàn khu hoặc gửi theo mã căn hộ, không cần nhớ User ID.</p>
        <form onSubmit={sendNotification}>
          <Field label="Phạm vi" htmlFor="noti-audience">
            <select id="noti-audience" className="form-input" value={notification.audience} onChange={event => setNotification({ ...notification, audience: event.target.value as ManagerNotificationInput['audience'], apartmentCode: undefined })}><option value="GENERAL">Toàn khu</option><option value="PERSONAL">Theo căn hộ</option></select>
          </Field>
          {notification.audience === 'PERSONAL' && (
            <Field label="Mã căn hộ" htmlFor="noti-apartment" required hint="Tất cả cư dân đang liên kết với căn hộ này sẽ nhận được thông báo.">
              <input id="noti-apartment" className="form-input" required value={notification.apartmentCode ?? ''} onChange={event => setNotification({ ...notification, apartmentCode: event.target.value })} placeholder="Ví dụ: A-101" />
            </Field>
          )}
          <Field label="Tiêu đề" htmlFor="noti-title" required>
            <input id="noti-title" className="form-input" required value={notification.title} onChange={event => setNotification({ ...notification, title: event.target.value })} placeholder="Ví dụ: Lịch bảo trì thang máy" />
          </Field>
          <Field label="Nội dung" htmlFor="noti-content" required>
            <textarea id="noti-content" className="form-input" rows={5} required value={notification.content} onChange={event => setNotification({ ...notification, content: event.target.value })} placeholder="Nội dung cư dân sẽ nhận được" />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={sending}><Send className="w-4 h-4" />{sending ? 'Đang phát hành…' : 'Gửi thông báo'}</button>
        </form>
      </Panel>}
    </div>
  </div>;
}
