import { useEffect, useState, type FormEvent } from 'react';
import { UserCheck } from 'lucide-react';
import { ApiError } from '../api/client';
import { PRIORITY_LABEL, type ManagerRequest, type RequestAssignmentInput, type RequestPriority } from '../api/manager';
import { staffApi, staffName, type StaffMember } from '../api/staff';
import { Alert, Field, Modal } from '../components/ui';

const ROLE_LABEL: Record<string, string> = { MANAGER: 'Ban quản lý', SECURITY: 'Bảo vệ', ADMIN: 'Quản trị' };
const PRIORITIES: RequestPriority[] = ['URGENT', 'HIGH', 'NORMAL', 'LOW'];

/** ISO UTC → giá trị ô datetime-local (giờ máy người dùng). */
function isoToLocal(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function roleText(roles: string[]) {
  return roles.map(r => ROLE_LABEL[r] ?? r).join(', ');
}

/** Phân công người phụ trách, mức ưu tiên và hạn xử lý cho một yêu cầu dịch vụ. */
export function RequestAssignModal({ request, onClose, onSubmit }: {
  request: ManagerRequest;
  onClose: () => void;
  /** Trả về true khi lưu thành công để đóng hộp thoại. */
  onSubmit: (input: RequestAssignmentInput) => Promise<boolean>;
}) {
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [staffError, setStaffError] = useState('');
  const [assigneeId, setAssigneeId] = useState(request.assigneeId ?? '');
  const [priority, setPriority] = useState<RequestPriority>(request.priority ?? 'NORMAL');
  const [dueLocal, setDueLocal] = useState(isoToLocal(request.dueAt));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    staffApi.list()
      .then(list => { if (active) setStaff(list); })
      .catch(err => { if (active) { setStaff([]); setStaffError(err instanceof ApiError ? err.detail : 'Không tải được danh sách nhân viên.'); } });
    return () => { active = false; };
  }, []);

  // Người đang phụ trách có thể không còn trong danh sách (bị khóa, đổi vai trò) — vẫn giữ để không mất lựa chọn.
  const missingCurrent = !!request.assigneeId && !!staff && !staff.some(m => m.id === request.assigneeId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const member = staff?.find(m => m.id === assigneeId);
    const assigneeName = !assigneeId ? null : member ? staffName(member) : request.assigneeName;
    setSaving(true);
    const ok = await onSubmit({
      assigneeId: assigneeId || null,
      assigneeName,
      priority,
      dueAt: dueLocal ? new Date(dueLocal).toISOString() : null,
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal title="Phân công xử lý" icon={<UserCheck className="w-5 h-5 text-accent" />} onClose={onClose} width={520} footer={<>
      <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
      <button type="submit" form="request-assign-form" className="btn btn-primary" disabled={saving || staff === null}>{saving ? 'Đang lưu…' : 'Lưu phân công'}</button>
    </>}>
      <form id="request-assign-form" onSubmit={e => void submit(e)} className="stack-sm">
        <div className="text-sm text-secondary">Yêu cầu <b>"{request.title}"</b> của căn hộ {request.apartmentCode}.</div>
        {staffError && <Alert tone="warning">{staffError}</Alert>}
        <Field label="Người phụ trách" htmlFor="rq-assignee" hint="Chọn “Chưa phân công” để bỏ phân công." className="m-0">
          <select id="rq-assignee" className="form-input" value={assigneeId} disabled={staff === null} onChange={e => setAssigneeId(e.target.value)}>
            <option value="">{staff === null ? 'Đang tải danh sách nhân viên…' : 'Chưa phân công'}</option>
            {missingCurrent && <option value={request.assigneeId!}>{request.assigneeName ?? 'Nhân viên hiện tại'} (không còn trong danh sách)</option>}
            {staff?.map(m => <option key={m.id} value={m.id}>{staffName(m)} · {roleText(m.roles)}</option>)}
          </select>
        </Field>
        <div className="form-grid">
          <Field label="Mức ưu tiên" htmlFor="rq-priority" className="m-0">
            <select id="rq-priority" className="form-input" value={priority} onChange={e => setPriority(e.target.value as RequestPriority)}>
              {PRIORITIES.map(p => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
            </select>
          </Field>
          <Field label="Hạn xử lý" htmlFor="rq-due" hint="Để trống nếu không đặt hạn." className="m-0">
            <input id="rq-due" className="form-input" type="datetime-local" value={dueLocal} onChange={e => setDueLocal(e.target.value)} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
