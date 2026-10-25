import { useState } from 'react';
import { XCircle } from 'lucide-react';
import { Field, Modal } from '../components/ui';

/**
 * Hộp thoại từ chối có ô nhập lý do — thay cho cặp window.prompt + window.confirm cũ.
 * useConfirm không có ô nhập nên dùng Modal riêng; nút xác nhận màu đỏ như confirm tone danger.
 * Lý do bắt buộc (bỏ trống thì không gửi), giống hành vi cũ khi prompt trả rỗng.
 */
export function RejectReasonModal({ title, message, hint, confirmText = 'Từ chối', onClose, onConfirm }: {
  title: string;
  message?: React.ReactNode;
  hint?: string;
  confirmText?: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const trimmed = reason.trim();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    onConfirm(trimmed);
    onClose();
  };
  return (
    <Modal title={title} onClose={onClose} width={460} footer={<>
      <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
      <button type="submit" form="reject-reason-form" className="btn btn-danger" disabled={!trimmed}><XCircle className="w-4 h-4" /> {confirmText}</button>
    </>}>
      <form id="reject-reason-form" onSubmit={submit} className="stack-sm">
        {message && <div className="text-sm text-secondary">{message}</div>}
        <Field label="Lý do từ chối" htmlFor="reject-reason" required hint={hint} className="m-0">
          <textarea id="reject-reason" className="form-input" rows={3} value={reason} onChange={e => setReason(e.target.value)} required />
        </Field>
      </form>
    </Modal>
  );
}
