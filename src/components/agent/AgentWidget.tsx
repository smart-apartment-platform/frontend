import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { AgentChatPanel } from './AgentChatPanel';
import '../../styles/agent.css';

/** Nút nổi mở khung chat trợ lý AI ở mọi trang (trừ trang trợ lý cư dân đã có khung đầy đủ). */
export function AgentWidget() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const fabRef = useRef<HTMLButtonElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const daMo = useRef(false);

  // Mở: đưa focus vào ô nhập. Đóng: trả focus về nút nổi. Khung luôn được giữ (chỉ ẩn) nên hội thoại không mất.
  useEffect(() => {
    if (open) {
      daMo.current = true;
      floatRef.current?.querySelector<HTMLTextAreaElement>('.ag-input')?.focus();
    } else if (daMo.current) {
      fabRef.current?.focus();
    }
  }, [open]);

  if (pathname.replace(/\/+$/, '') === '/resident/assistant') return null;

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
  };

  return (
    <>
      <div ref={floatRef} className="ag-float" role="dialog" aria-label="Trợ lý AI" hidden={!open} onKeyDown={onKey}>
        <AgentChatPanel onClose={() => setOpen(false)} />
      </div>
      {!open && (
        <button ref={fabRef} type="button" className="ag-fab" onClick={() => setOpen(true)} aria-label="Mở trợ lý AI" title="Trợ lý AI">
          <Sparkles className="w-5 h-5" />
        </button>
      )}
    </>
  );
}
