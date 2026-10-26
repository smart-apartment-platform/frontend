import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { AgentChatPanel } from './AgentChatPanel';
import '../../styles/agent.css';

/** Nút nổi mở khung chat trợ lý AI ở mọi trang (trừ trang trợ lý cư dân đã có khung đầy đủ). */
export function AgentWidget() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  if (pathname === '/resident/assistant') return null;
  return (
    <>
      {open && <div className="ag-float"><AgentChatPanel onClose={() => setOpen(false)} /></div>}
      {!open && (
        <button type="button" className="ag-fab" onClick={() => setOpen(true)} aria-label="Mở trợ lý AI" title="Trợ lý AI">
          <Sparkles className="w-5 h-5" />
        </button>
      )}
    </>
  );
}
