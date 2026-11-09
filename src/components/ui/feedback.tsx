import { useCallback, useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { Modal } from './Modal';
import { ConfirmContext, ToastContext, type ConfirmOptions, type ToastApi, type ToastTone } from './feedbackContext';

type ToastItem = { id: number; tone: ToastTone; message: React.ReactNode; ms: number };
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
    const ms = tone === 'error' ? 6000 : 3500;
    setToasts(ts => [...ts.slice(-3), { id, tone, message, ms }]);
    window.setTimeout(() => dong(id), ms);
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
          {/* Vỏ ngoài co/giãn chiều cao để các toast còn lại trượt êm vào chỗ trống; ruột trượt ngang. */}
          <AnimatePresence initial={false}>
            {toasts.map(t => { const Icon = TOAST_ICON[t.tone]; return (
              <m.div key={t.id} className="toast-item"
                initial={{ height: 0, opacity: 0, overflow: 'hidden' }}
                animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }}
                exit={{ height: 0, opacity: 0, overflow: 'hidden', transition: { duration: 0.16, ease: 'easeIn' } }}
                transition={{ duration: 0.2, ease: [0.215, 0.61, 0.355, 1] }}>
                <m.div className={`toast ${t.tone}`} initial={{ x: 24 }} animate={{ x: 0 }} exit={{ x: 24 }} transition={{ duration: 0.2, ease: [0.215, 0.61, 0.355, 1] }}>
                  <Icon className="w-4 h-4" style={{ marginTop: '.15rem' }} />
                  <span>{t.message}</span>
                  <button type="button" className="btn-icon" style={{ padding: '.15rem' }} onClick={() => dong(t.id)} aria-label="Đóng thông báo"><X className="w-3.5 h-3.5" /></button>
                  <span className="toast-progress" style={{ animationDuration: `${t.ms}ms` }} aria-hidden="true" />
                </m.div>
              </m.div>
            ); })}
          </AnimatePresence>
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
