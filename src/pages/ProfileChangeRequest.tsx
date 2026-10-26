import { useCallback, useEffect, useState } from 'react';
import { FilePen, Plus, RefreshCw, Send, Trash2, X } from 'lucide-react';
import { ApiError } from '../api/client';
import type { ResidentProfile } from '../api/residents';
import {
  CHANGE_FIELD_LABELS, CHANGE_STATUS_LABELS, changeRequestsApi, formatChangeValue,
  type ChangeField, type ChangeRequest, type ChangeRequestStatus,
} from '../api/changeRequests';
import { Alert, Badge, EmptyState, Field, LoadingState, Panel, useConfirm, useToast, type Tone } from '../components/ui';
import { ChangeCompareTable } from './ChangeCompareTable';
import { doiLoi } from './residentErrors';
import '../styles/hop-dong.css';

const FIELDS = Object.keys(CHANGE_FIELD_LABELS) as ChangeField[];
const STATUS_TONE: Record<ChangeRequestStatus, Tone> = { PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' };

type Row = { field: ChangeField; value: string };

function ValueInput({ id, field, value, onChange }: { id: string; field: ChangeField; value: string; onChange: (v: string) => void }) {
  const common = { id, className: 'form-input', value, required: true };
  switch (field) {
    case 'gender':
      return (
        <select {...common} onChange={e => onChange(e.target.value)}>
          <option value="">Chọn…</option>
          <option value="MALE">Nam</option>
          <option value="FEMALE">Nữ</option>
        </select>
      );
    case 'dateOfBirth':
      return <input {...common} type="date" onChange={e => onChange(e.target.value)} />;
    case 'phone':
      return <input {...common} type="tel" inputMode="tel" placeholder="09xxxxxxxx" pattern="0[0-9]{9}" maxLength={10} onChange={e => onChange(e.target.value)} />;
    case 'email':
      return <input {...common} type="email" placeholder="ten@vidu.vn" onChange={e => onChange(e.target.value)} />;
    default:
      return <input {...common} type="text" maxLength={field === 'fullName' ? 120 : 255} onChange={e => onChange(e.target.value)} />;
  }
}

/** Khối "Đề nghị cập nhật thông tin" trong tab Thông tin chung của cư dân. */
export function ProfileChangeRequest({ profile }: { profile: ResidentProfile | null }) {
  const [items, setItems] = useState<ChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [rows, setRows] = useState<Row[]>([{ field: 'phone', value: '' }]);
  const [reason, setReason] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState('');
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try { setItems(await changeRequestsApi.mine()); }
    catch (err) { setLoadError(doiLoi(err)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const hasPending = items.some(i => i.status === 'PENDING');
  const current = (f: ChangeField): string | null => (profile ? (profile[f] as string | null) : null);
  const unused = FIELDS.filter(f => !rows.some(r => r.field === f));

  const setRow = (i: number, patch: Partial<Row>) =>
    setRows(rs => rs.map((r, idx) => idx === i ? { ...r, ...patch, ...(patch.field && { value: '' }) } : r));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const changes: Partial<Record<ChangeField, string>> = {};
    rows.forEach(r => { const v = r.value.trim(); if (v && v !== (current(r.field) ?? '')) changes[r.field] = v; });
    if (!Object.keys(changes).length) { setError('Giá trị mới đang giống thông tin hiện tại — không có gì để đề nghị.'); return; }
    if (!reason.trim()) { setError('Vui lòng nêu lý do để ban quản lý đối chiếu.'); return; }
    setSending(true);
    setError('');
    try {
      const created = await changeRequestsApi.create(changes, reason.trim());
      setItems(prev => [created, ...prev]);
      setRows([{ field: 'phone', value: '' }]);
      setReason('');
      toast.success('Đã gửi đề nghị. Ban quản lý sẽ xem xét và thông báo cho bạn.');
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409
        ? 'Bạn đang có một đề nghị chờ duyệt. Hãy chờ ban quản lý xử lý hoặc hủy đề nghị đó trước khi gửi đề nghị mới.'
        : doiLoi(err));
    } finally { setSending(false); }
  };

  const cancel = async (req: ChangeRequest) => {
    if (!(await confirm({ title: 'Hủy đề nghị này?', message: 'Ban quản lý sẽ không xem xét đề nghị đã hủy.', confirmText: 'Hủy đề nghị', cancelText: 'Giữ lại', tone: 'danger' }))) return;
    setCancellingId(req.id);
    try {
      await changeRequestsApi.cancel(req.id);
      setItems(prev => prev.filter(x => x.id !== req.id));
      toast.success('Đã hủy đề nghị.');
    } catch (err) { toast.error(doiLoi(err)); }
    finally { setCancellingId(''); }
  };

  const danhSach = () => {
    if (loading && !items.length) return <LoadingState label="Đang tải đề nghị…" />;
    if (loadError) {
      return <Alert tone="danger" title="Không tải được đề nghị của bạn"
        action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>{loadError}</Alert>;
    }
    if (!items.length) return <EmptyState icon={<FilePen className="w-6 h-6" />} title="Chưa có đề nghị nào" description="Các đề nghị bạn gửi sẽ hiện ở đây kèm trạng thái xử lý." />;
    return (
      <div className="stack-sm">
        {items.map(req => (
          <div key={req.id} className="cr-mine-item stack-sm">
            <div className="row">
              <Badge tone={STATUS_TONE[req.status]}>{CHANGE_STATUS_LABELS[req.status]}</Badge>
              <span className="text-xs text-muted">Gửi {new Date(req.createdAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</span>
              {req.status === 'PENDING' && (
                <button type="button" className="btn btn-ghost btn-sm ml-auto" disabled={cancellingId === req.id} onClick={() => void cancel(req)}>
                  <Trash2 className="w-4 h-4" /> Hủy
                </button>
              )}
            </div>
            <ChangeCompareTable req={req} />
            {req.reviewNote && (
              <div className="cr-note"><span className="cr-note-label">{req.status === 'REJECTED' ? 'Lý do từ chối' : 'Ghi chú của ban quản lý'}</span>{req.reviewNote}</div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <Panel title="Đề nghị cập nhật thông tin" icon={<FilePen className="w-4 h-4" />} className="mt-6">
      <div className="stack">
        <p className="form-hint m-0">
          Các thông tin như họ tên, ngày sinh, quê quán cần ban quản lý đối chiếu trước khi ghi vào hồ sơ. Mỗi lần chỉ có một đề nghị chờ duyệt.
        </p>
        {hasPending ? (
          <Alert tone="info">Bạn đang có một đề nghị chờ duyệt. Có thể hủy đề nghị đó nếu muốn gửi lại.</Alert>
        ) : (
          <form onSubmit={submit} className="stack-sm">
            {rows.map((r, i) => (
              <div key={r.field} className="form-grid">
                <Field label="Trường cần đổi" htmlFor={`cr-field-${i}`} hint={`Hiện tại: ${formatChangeValue(r.field, current(r.field))}`}>
                  <select id={`cr-field-${i}`} className="form-input" value={r.field} onChange={e => setRow(i, { field: e.target.value as ChangeField })}>
                    {[r.field, ...unused].map(f => <option key={f} value={f}>{CHANGE_FIELD_LABELS[f]}</option>)}
                  </select>
                </Field>
                <Field label="Giá trị mới" htmlFor={`cr-value-${i}`} required>
                  <div className="row nowrap">
                    <div className="flex-1"><ValueInput id={`cr-value-${i}`} field={r.field} value={r.value} onChange={v => setRow(i, { value: v })} /></div>
                    {rows.length > 1 && (
                      <button type="button" className="btn-icon" aria-label="Bỏ trường này" title="Bỏ trường này" onClick={() => setRows(rs => rs.filter((_, idx) => idx !== i))}><X className="w-4 h-4" /></button>
                    )}
                  </div>
                </Field>
              </div>
            ))}
            {unused.length > 0 && (
              <div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows(rs => [...rs, { field: unused[0], value: '' }])}>
                  <Plus className="w-4 h-4" /> Thêm trường
                </button>
              </div>
            )}
            <Field label="Lý do" htmlFor="cr-reason" required hint="Ví dụ: đổi số điện thoại, sai chính tả khi đăng ký…">
              <textarea id="cr-reason" className="form-input" rows={2} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} required />
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="row justify-end">
              <button type="submit" className="btn btn-primary" disabled={sending}>
                {sending ? <><RefreshCw className="w-4 h-4 spin" /> Đang gửi…</> : <><Send className="w-4 h-4" /> Gửi đề nghị</>}
              </button>
            </div>
          </form>
        )}
        <div className="stack-sm">
          <div className="eyebrow">Đề nghị của tôi</div>
          {danhSach()}
        </div>
      </div>
    </Panel>
  );
}
