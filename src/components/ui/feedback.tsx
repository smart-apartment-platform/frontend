import { useCallback, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { Modal } from './Modal';
import { ConfirmContext, ToastContext, type ConfirmOptions, type ToastApi, type ToastTone } from './feedbackContext';

type ToastItem = { id: number; tone: ToastTone; message: React.ReactNode };
const TOAST_ICON = { success: CheckCircle2, error: XCircle, info: Info, warning: AlertTriangle };

type ConfirmState = ConfirmOptions & { resolve: (ok: boolean) => void };

/** Gắn một lần ở gốc app (main.tsx). Cung cấp useToast() và useConfirm() cho mọi trang. */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const nextId = useRef(1);

  const dong = useCallback((id: number) => setToasts(ts => ts.filter(t => t.id !== id)), []);
  const day = useCallback((tone: ToastTone, message: React.ReactNode) => {
    const id = nextId.current++;
    setToasts(ts => [...ts.slice(-3), { id, tone, message }]);
    window.setTimeout(() => dong(id), tone === 'error' ? 6000 : 3500);
  }, [dong]);
  const [toastApi] = useState<ToastApi>(() => ({
    success: m => day('success', m), error: m => day('error', m), info: m => day('info', m), warning: m => day('warning', m),
  }));

  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>(resolve => setConfirmState({ ...o, resolve })), []);
  const tra = (ok: boolean) => { confirmState?.resolve(ok); setConfirmState(null); };

  return (
    <ToastContext.Provider value={toastApi}>
      <ConfirmContext.Provider value={confirm}>
        {children}
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map(t => { const Icon = TOAST_ICON[t.tone]; return (
            <div key={t.id} className={`toast ${t.tone}`}>
              <Icon className="w-4 h-4" style={{ marginTop: '.15rem' }} />
              <span>{t.message}</span>
              <button type="button" className="btn-icon" style={{ padding: '.15rem' }} onClick={() => dong(t.id)} aria-label="Đóng thông báo"><X className="w-3.5 h-3.5" /></button>
            </div>
          ); })}
        </div>
        {confirmState && (
          <Modal
            title={confirmState.title}
            icon={confirmState.tone === 'danger' ? <AlertTriangle className="w-5 h-5 text-danger" /> : undefined}
            width={440}
            onClose={() => tra(false)}
            footer={<>
              <button type="button" className="btn btn-secondary" onClick={() => tra(false)}>{confirmState.cancelText ?? 'Hủy'}</button>
              <button type="button" className={`btn ${confirmState.tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} onClick={() => tra(true)} autoFocus>{confirmState.confirmText ?? 'Xác nhận'}</button>
            </>}
          >
            {confirmState.message && <div className="text-secondary text-sm">{confirmState.message}</div>}
          </Modal>
        )}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}
