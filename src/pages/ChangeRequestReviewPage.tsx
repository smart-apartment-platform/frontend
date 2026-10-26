import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, UserPen, XCircle } from 'lucide-react';
import {
  CHANGE_STATUS_LABELS, changeRequestsApi,
  type ChangeRequest, type ChangeRequestStatus,
} from '../api/changeRequests';
import { Alert, Badge, EmptyState, PageHeader, Panel, Skeleton, useConfirm, useToast, type Tone } from '../components/ui';
import { NAV_BADGES_REFRESH } from '../components/useNavBadges';
import { RejectReasonModal } from './RejectReasonModal';
import { ChangeCompareTable } from './ChangeCompareTable';
import { doiLoi } from './residentErrors';
import '../styles/van-hanh.css';
import '../styles/hop-dong.css';

const STATUS_TONE: Record<ChangeRequestStatus, Tone> = { PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' };

function thoiDiem(iso: string | null) {
  return iso ? new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—';
}

/** Ban quản lý duyệt đề nghị đổi thông tin hồ sơ của cư dân. */
export function ChangeRequestReviewPage() {
  const [status, setStatus] = useState<ChangeRequestStatus | ''>('PENDING');
  const [items, setItems] = useState<ChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [rejecting, setRejecting] = useState<ChangeRequest | null>(null);
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setItems(await changeRequestsApi.list(status || undefined)); }
    catch (err) { setError(doiLoi(err)); }
    finally { setLoading(false); }
  }, [status]);

  useEffect(() => { void load(); }, [load]);

  /** Thay bản ghi đã xử lý; đang lọc "Chờ duyệt" thì bỏ khỏi danh sách. */
  const applied = (updated: ChangeRequest) => {
    setItems(prev => status && updated.status !== status
      ? prev.filter(x => x.id !== updated.id)
      : prev.map(x => x.id === updated.id ? updated : x));
    window.dispatchEvent(new Event(NAV_BADGES_REFRESH));
  };

  const approve = async (req: ChangeRequest) => {
    const ok = await confirm({
      title: `Duyệt đề nghị của ${req.residentName}?`,
      message: 'Thông tin mới sẽ được ghi vào hồ sơ cư dân và cư dân nhận được thông báo.',
      confirmText: 'Duyệt', tone: 'primary',
    });
    if (!ok) return;
    setBusyId(req.id);
    try {
      applied(await changeRequestsApi.approve(req.id));
      toast.success('Đã duyệt và cập nhật hồ sơ cư dân.');
    } catch (err) { toast.error(doiLoi(err)); }
    finally { setBusyId(''); }
  };

  const reject = async (req: ChangeRequest, note: string) => {
    setBusyId(req.id);
    try {
      applied(await changeRequestsApi.reject(req.id, note));
      toast.success('Đã từ chối đề nghị.');
    } catch (err) { toast.error(doiLoi(err)); }
    finally { setBusyId(''); }
  };

  const danhSach = () => {
    if (loading && !items.length) return <div className="panel panel-body"><Skeleton lines={6} /></div>;
    if (error && !items.length) return null;
    if (!items.length) {
      return (
        <div className="panel">
          <EmptyState icon={<UserPen className="w-6 h-6" />}
            title={status === 'PENDING' ? 'Không còn đề nghị nào chờ duyệt' : 'Không có đề nghị nào'}
            description={status ? 'Chọn "Tất cả trạng thái" để xem các đề nghị đã xử lý.' : 'Cư dân gửi đề nghị từ trang Hồ sơ của tôi.'} />
        </div>
      );
    }
    return (
      <div className="stack">
        {items.map(req => {
          const busy = busyId === req.id;
          return (
            <Panel key={req.id}
              title={<>{req.residentName}{req.apartmentCode && <span className="text-sm text-muted font-medium">· Căn {req.apartmentCode}</span>}</>}
              actions={<Badge tone={STATUS_TONE[req.status]}>{CHANGE_STATUS_LABELS[req.status]}</Badge>}
              footer={req.status === 'PENDING' ? (
                <div className="cr-actions">
                  <button className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => setRejecting(req)}><XCircle className="w-4 h-4" /> Từ chối</button>
                  <button className="btn btn-success btn-sm" disabled={busy} onClick={() => void approve(req)}>
                    {busy ? <RefreshCw className="w-4 h-4 spin" /> : <CheckCircle2 className="w-4 h-4" />} Duyệt
                  </button>
                </div>
              ) : undefined}>
              <div className="stack-sm">
                <div className="cr-meta">
                  <span>Gửi lúc {thoiDiem(req.createdAt)}</span>
                  {req.reviewedAt && <span>Xử lý lúc {thoiDiem(req.reviewedAt)}</span>}
                </div>
                <ChangeCompareTable req={req} />
                {req.reason && <div className="cr-note"><span className="cr-note-label">Lý do của cư dân</span>{req.reason}</div>}
                {req.reviewNote && <div className="cr-note"><span className="cr-note-label">Ghi chú xử lý</span>{req.reviewNote}</div>}
              </div>
            </Panel>
          );
        })}
      </div>
    );
  };

  return (
    <div className="fade-in ops-page">
      {rejecting && (
        <RejectReasonModal
          title="Từ chối đề nghị đổi thông tin?"
          message={<>Đề nghị của <b>{rejecting.residentName}</b>{rejecting.apartmentCode && <> (căn {rejecting.apartmentCode})</>}.</>}
          hint="Cư dân sẽ nhận được thông báo kèm lý do này."
          onClose={() => setRejecting(null)}
          onConfirm={note => void reject(rejecting, note)}
        />
      )}

      <PageHeader
        title="Duyệt đổi thông tin"
        subtitle="Cư dân đề nghị cập nhật hồ sơ; ban quản lý đối chiếu rồi duyệt hoặc từ chối."
        actions={
          <button className="btn btn-secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới
          </button>
        }
      />

      <div className="stack">
        {error && (
          <Alert tone="danger" title="Không tải được danh sách đề nghị" onClose={() => setError('')}
            action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>
            {error}
          </Alert>
        )}
        <div>
          <div className="toolbar">
            <select className="form-input compact" value={status} onChange={e => setStatus(e.target.value as ChangeRequestStatus | '')} aria-label="Lọc theo trạng thái">
              <option value="PENDING">Chờ duyệt</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="REJECTED">Từ chối</option>
              <option value="">Tất cả trạng thái</option>
            </select>
            <span className="ml-auto text-xs text-muted">{items.length} đề nghị</span>
          </div>
          {danhSach()}
        </div>
      </div>
    </div>
  );
}
