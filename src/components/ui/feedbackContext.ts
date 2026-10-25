import { createContext, useContext } from 'react';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';
export type ToastApi = Record<ToastTone, (message: React.ReactNode) => void>;
export type ConfirmOptions = {
  title: string;
  message?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  /** danger = nút đỏ, dùng cho xóa/hủy/từ chối. */
  tone?: 'danger' | 'primary';
};

export const ToastContext = createContext<ToastApi | null>(null);
export const ConfirmContext = createContext<((o: ConfirmOptions) => Promise<boolean>) | null>(null);

/** toast.success('Đã lưu') / toast.error(errorText(err)). */
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast phải nằm trong FeedbackProvider');
  return ctx;
}

/** `if (!(await confirm({ title: 'Xóa căn hộ?', tone: 'danger' }))) return;` — thay window.confirm. */
export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm phải nằm trong FeedbackProvider');
  return ctx;
}
