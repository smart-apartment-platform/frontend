import { useCallback, useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';
import { managerApi, PRIORITY_LABEL, type ManagerRequest, type ManagerRequestStatus, type RequestPriority } from '../../api/manager';
import { Alert, Badge, EmptyState, Skeleton, useConfirm, type Tone } from '../../components/ui';
import { DinhKemPhanAnh, DongThoiGianPhanAnh } from '../../components/PhanAnh';
import { nhanLoai } from '../../components/phanAnhNhan';
import { errorText, timeText, useSecurityOutlet } from './shared';
import '../../styles/van-hanh.css';

const STATUS_TEXT: Record<ManagerRequestStatus, string> = { NEW: 'Mới', PROCESSING: 'Đang xử lý', DONE: 'Hoàn tất', CANCELLED: 'Đã hủy' };
const STATUS_TONE: Record<ManagerRequestStatus, Tone> = { NEW: 'primary', PROCESSING: 'warning', DONE: 'success', CANCELLED: 'neutral' };
const PRIORITY_TONE: Record<RequestPriority, Tone> = { URGENT: 'danger', HIGH: 'warning', NORMAL: 'neutral', LOW: 'neutral' };

/**
 * Yêu cầu dịch vụ ban quản lý phân công cho chính nhân viên đang đăng nhập. Bảo vệ không cần
 * quyền REQUEST_MANAGE: backend chỉ trả và chỉ cho sửa yêu cầu có người phụ trách là mình.
 */
export function YeuCauTab() {
  const { refreshKey, notify } = useSecurityOutlet();
  const confirm = useConfirm();
  const [items, setItems] = useState<ManagerRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loi, setLoi] = useState('');
  const [savingId, setSavingId] = useState('');

  const load = useCallback(async () => {
    try { setItems(await managerApi.assignedRequests()); setLoi(''); }
    catch (err) { setLoi(errorText(err)); }
    finally { setLoaded(true); }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey
  useEffect(() => { void load(); }, [refreshKey]);

  async function doiTrangThai(request: ManagerRequest, status: 'PROCESSING' | 'DONE') {
    if (status === 'DONE' && !(await confirm({
      title: `Hoàn tất "${request.title}"?`,
      message: `Căn hộ ${request.apartmentCode}. Cư dân sẽ nhận thông báo yêu cầu đã xử lý xong.`,
      confirmText: 'Hoàn tất', cancelText: 'Không',
    }))) return;
    setSavingId(request.id);
    try {
      const updated = await managerApi.updateAssignedRequest(request.id, status);
      setItems(current => current.map(item => item.id === updated.id ? updated : item));
      notify(status === 'DONE' ? 'Đã hoàn tất yêu cầu.' : 'Đã tiếp nhận yêu cầu.');
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setSavingId(''); }
  }

  if (loi) return <Alert tone="danger" title="Không tải được yêu cầu được giao" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>{loi}</Alert>;
  if (!loaded) return <div className="panel"><Skeleton lines={4} /></div>;
  if (!items.length) return <div className="panel"><EmptyState icon={<Wrench className="w-6 h-6" />} title="Chưa có yêu cầu nào được giao"
    description="Khi ban quản lý phân công yêu cầu của cư dân cho bạn, yêu cầu sẽ hiện ở đây." /></div>;

  return <div className="request-list">{items.map(request => {
    const priority = request.priority ?? 'NORMAL';
    return <article className={`request-card${request.overdue ? ' rq-overdue' : ''}`} key={request.id}>
      <div className="request-card-main">
        <div className="row"><Badge tone="primary">{nhanLoai(request.category)}</Badge><Badge tone={PRIORITY_TONE[priority]}>{PRIORITY_LABEL[priority]}</Badge>{request.overdue && <Badge tone="danger" dot>Quá hạn</Badge>}<span className="text-sm text-muted">Căn hộ {request.apartmentCode}</span></div>
        <h3 className="request-card-title">{request.title}</h3>
        <p className="request-card-detail">{request.detail || 'Cư dân chưa cung cấp mô tả chi tiết.'}</p>
        <div className="request-card-meta"><span>Gửi lúc {timeText(request.createdAt)}</span><span>Cập nhật {timeText(request.updatedAt)}</span></div>
        <DinhKemPhanAnh items={request.attachments} />
        <DongThoiGianPhanAnh history={request.history} />
      </div>
      <div className="request-card-actions">
        <div className="request-card-status"><span className="request-card-label">Trạng thái</span><Badge tone={STATUS_TONE[request.status]}>{STATUS_TEXT[request.status]}</Badge></div>
        <div className="rq-assign-row"><span className="request-card-label">Hạn xử lý</span>{request.dueAt
          ? <span className={`tabular${request.overdue ? ' text-danger font-semibold' : ''}`}>{timeText(request.dueAt)}</span>
          : <span className="text-muted">Chưa đặt</span>}</div>
        <div>
          <span className="request-card-label">Thao tác</span>
          {request.status === 'NEW' || request.status === 'PROCESSING'
            ? <div className="request-card-buttons">
              {request.status === 'NEW' && <button className="btn btn-sm btn-primary" disabled={savingId === request.id} onClick={() => void doiTrangThai(request, 'PROCESSING')}>Tiếp nhận</button>}
              <button className="btn btn-sm btn-success" disabled={savingId === request.id} onClick={() => void doiTrangThai(request, 'DONE')}>Hoàn tất</button>
            </div>
            : <div className="text-sm text-muted mt-2">Yêu cầu đã kết thúc</div>}
        </div>
      </div>
    </article>;
  })}</div>;
}
