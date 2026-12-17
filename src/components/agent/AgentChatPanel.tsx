import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useAgentChat, type Msg } from './AgentChatContext';
import { History, Loader2, Plus, Send, Sparkles, X } from 'lucide-react';
import { agentApi, loiAgent, type ConversationSummary } from '../../api/agent';
import { useAuth } from '../../auth/useAuth';
import { ActionCardView } from './ActionCardView';
import { RenderText } from './renderText';
import { FeedbackButtons } from './FeedbackButtons';
import '../../styles/agent.css';

const GOI_Y: Record<string, string[]> = {
  RESIDENT: ['Tháng này tôi còn nợ bao nhiêu?', 'Đăng ký khách cho tôi tối nay 7h', 'Hồ bơi mấy giờ mở cửa?'],
  SECURITY: ['Hôm nay có bao nhiêu lượt vào?', 'Có cảnh báo nào chưa xử lý?', 'Tra cứu biển số 51A-12345'],
  MANAGER: ['Căn nào còn nợ phí?', 'Có yêu cầu nào quá hạn?', 'Hợp đồng nào sắp hết hạn?'],
  ADMIN: ['Doanh thu kỳ này thế nào?', 'Tài khoản nào đang bị khóa?', 'Hôm qua ai xóa cư dân?'],
};
const UU_TIEN = ['ADMIN', 'MANAGER', 'SECURITY', 'RESIDENT'];
const MAX_CHAR = 1000;

let seq = 0;
const nextKey = () => `m${++seq}`;

export function AgentChatPanel({ full = false, onClose }: { full?: boolean; onClose?: () => void }) {
  const { user } = useAuth();
  // [PL2 T12 - Trần Đoàn Khỏe] Gợi ý câu hỏi theo vai trò. Máy chủ kiểm tra quyền tra cứu.
  // Nếu tài khoản có nhiều vai trò, chọn bộ gợi ý đầu tiên theo thứ tự ADMIN, MANAGER, SECURITY, RESIDENT.
  const vaiTro = UU_TIEN.find(r => user?.roles.includes(r)) ?? 'RESIDENT';
  const { messages, setMessages, conversationId, setConversationId, sending, setSending, token, abort, usage, setUsage } = useAgentChat();
  const [input, setInput] = useState('');
  const [showList, setShowList] = useState(false);
  const [list, setList] = useState<ConversationSummary[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Tin mới luôn nằm cuối khung (cuộn riêng khung tin, không kéo cả trang).
  useEffect(() => { const b = bodyRef.current; if (b) b.scrollTop = b.scrollHeight; }, [messages, sending]);

  const gui = async (noiDung: string) => {
    const text = noiDung.trim();
    if (!text || sending) return;
    // Mỗi lượt gửi có một số thứ tự. Khi đổi hội thoại, token thay đổi để bỏ qua các đoạn trả lời đến muộn.
    const tok = ++token.current;
    setInput('');
    setShowList(false);
    // Tạo sẵn một tin nhắn trống cho trợ lý. botKey giúp cập nhật đúng tin này khi từng đoạn chữ về.
    const botKey = nextKey();
    setMessages(cur => [...cur, { key: nextKey(), from: 'user', text }, { key: botKey, from: 'bot', text: '', streaming: true }]);
    setSending(true);
    const ac = new AbortController();
    abort.current = ac;
    const sua = (f: (m: Msg) => Msg) => setMessages(cur => cur.map(m => (m.key === botKey ? f(m) : m)));
    try {
      // [PL2 T12 - Trần Đoàn Khỏe] Hiển thị tiến độ tra cứu và câu trả lời theo từng phần.
      const r = await agentApi.chatStream(conversationId, text, {
        // Ghi nhớ ID do máy chủ cấp để câu hỏi tiếp theo thuộc cùng cuộc trò chuyện.
        onStart: id => { if (tok === token.current) setConversationId(id); },
        // Hiện tên công cụ đang tra cứu để người dùng biết trợ lý đang làm gì trước khi có câu trả lời.
        onTool: (_n, label) => { if (tok === token.current) sua(m => ({ ...m, status: label })); },
        // Nối đoạn chữ mới vào phần đã nhận, đồng thời bỏ nhãn công cụ đang chạy.
        onDelta: t => { if (tok === token.current) sua(m => ({ ...m, text: m.text + t, status: undefined })); },
      }, ac.signal);
      if (tok !== token.current) return;
      setConversationId(r.conversationId);
      if (r.usage) setUsage(r.usage);
      // Khi nhận đủ, thay nội dung tạm bằng câu trả lời hoàn chỉnh kèm thẻ thao tác và nguồn trích dẫn.
      sua(() => ({ key: botKey, from: 'bot', text: r.reply, cards: r.cards, citations: r.citations, tools: r.toolsUsed, model: r.model ?? undefined, messageId: r.messageId ?? undefined }));
    } catch (e) {
      if (tok !== token.current) return;
      // Bỏ phần chữ dở (khớp lịch sử đã lưu), chỉ hiện bong bóng lỗi.
      setMessages(cur => cur.flatMap(m => (m.key !== botKey ? [m] : [])).concat({ key: nextKey(), from: 'system', text: loiAgent(e) }));
    } finally { if (tok === token.current) { setSending(false); abort.current = null; } }
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void gui(input); }
  };

  const moiMoi = () => { token.current++; abort.current?.abort(); setSending(false); setConversationId(null); setMessages([]); setShowList(false); };

  const moDanhSach = async () => {
    const mo = !showList;
    setShowList(mo);
    if (!mo) return;
    setListError(null);
    try { setList(await agentApi.conversations()); } catch (e) { setListError(loiAgent(e)); }
  };

  const moCuoc = async (id: string) => {
    const tok = ++token.current;
    abort.current?.abort();
    setSending(false);
    setListError(null);
    try {
      const { messages: ms } = await agentApi.conversation(id);
      if (tok !== token.current) return;
      setConversationId(id);
      setMessages(ms.map((m): Msg => ({
        key: nextKey(),
        from: m.role === 'USER' ? 'user' : 'bot',
        text: m.content,
        cards: m.cards ?? undefined,
        // Đánh dấu thẻ cũ để ActionCardView chỉ cho xem, tránh xác nhận lại thao tác trong lịch sử.
        docLai: true,
        messageId: m.role === 'ASSISTANT' && !m.kind ? m.id : undefined,
        model: m.role === 'ASSISTANT' ? m.model ?? undefined : undefined,
        feedback: m.feedback,
        feedbackComment: m.feedbackComment,
      })));
      setShowList(false);
    } catch (e) {
      if (tok !== token.current) return;
      setListError(loiAgent(e));
    }
  };

  return (
    <section className={`ag-panel ${full ? 'is-full' : ''}`} aria-label="Trợ lý AI">
      <header className="ag-head">
        <div className="ag-head-title"><Sparkles className="w-4 h-4" /> Trợ lý AI</div>
        <div className="row" style={{ gap: '.25rem' }}>
          <button type="button" className="btn-icon" onClick={moiMoi} disabled={sending} aria-label="Cuộc trò chuyện mới" title="Cuộc trò chuyện mới"><Plus className="w-4 h-4" /></button>
          <button type="button" className="btn-icon" onClick={() => void moDanhSach()} disabled={sending} aria-label="Lịch sử trò chuyện" aria-expanded={showList} title="Lịch sử trò chuyện"><History className="w-4 h-4" /></button>
          {onClose && <button type="button" className="btn-icon" onClick={onClose} aria-label="Đóng trợ lý AI"><X className="w-4 h-4" /></button>}
        </div>
      </header>

      {showList ? (
        <div className="ag-list-view">
          <button type="button" className="btn btn-primary btn-sm" onClick={moiMoi} disabled={sending}><Plus className="w-4 h-4" /> Cuộc trò chuyện mới</button>
          {listError && <div className="ag-msg ag-system" role="alert">{listError}</div>}
          {list === null && !listError && <div className="text-muted">Đang tải…</div>}
          {list?.length === 0 && <div className="text-muted">Chưa có cuộc trò chuyện nào.</div>}
          <ul className="ag-convs">
            {list?.map(c => (
              <li key={c.id}>
                <button type="button" className="ag-conv" disabled={sending} onClick={() => void moCuoc(c.id)}>
                  <span className="ag-conv-title">{c.title || 'Cuộc trò chuyện'}</span>
                  <span className="ag-conv-meta">{new Date(c.updatedAt).toLocaleString('vi-VN')} · {c.messageCount} tin</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="ag-body" aria-live="polite" ref={bodyRef}>
          {messages.length === 0 && (
            <div className="ag-empty">
              <p>Xin chào! Hỏi tôi về dữ liệu của bạn hoặc nội quy tòa nhà.</p>
              <div className="ag-suggest">
                {GOI_Y[vaiTro].map(g => <button key={g} type="button" className="ag-chip" onClick={() => void gui(g)}>{g}</button>)}
              </div>
            </div>
          )}
          {messages.map(m => (
            <div key={m.key} className={`ag-msg ${m.from === 'user' ? 'ag-user' : m.from === 'system' ? 'ag-system' : 'ag-bot'}`} role={m.from === 'system' ? 'alert' : undefined}>
              {m.streaming && !m.text ? (
                <div className="ag-bubble text-muted ag-status" role="status">
                  <Loader2 className="w-4 h-4 spin" aria-hidden /> {m.status ?? 'Trợ lý đang soạn…'}
                </div>
              ) : (
                <>
                  {m.streaming && m.status && <div className="ag-status text-muted" role="status"><Loader2 className="w-4 h-4 spin" aria-hidden /> {m.status}</div>}
                  <div className="ag-bubble"><RenderText text={m.text} /></div>
                </>
              )}
              {m.cards?.map(c => <ActionCardView key={c.actionId} card={c} docLai={m.docLai} />)}
              {!!m.citations?.length && (
                <div className="ag-cites">{m.citations.map((c, i) => <span key={i} className="ag-cite">Theo: {c.headingPath}</span>)}</div>
              )}
              {!!m.tools?.length && <div className="ag-tools">Đã tra: {m.tools.join(', ')}</div>}
              {m.model && !m.streaming && <div className="ag-tools">Model: {m.model}</div>}
              {m.messageId && !m.streaming && <FeedbackButtons messageId={m.messageId} rating={m.feedback ?? null} comment={m.feedbackComment ?? null} />}
            </div>
          ))}
        </div>
      )}

      <form className="ag-form" onSubmit={e => { e.preventDefault(); void gui(input); }}>
        <textarea
          aria-label="Tin nhắn cho trợ lý"
          className="form-input ag-input"
          rows={2}
          maxLength={MAX_CHAR}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={onKey}
          placeholder="Nhập câu hỏi… (Enter gửi, Shift+Enter xuống dòng)"
        />
        <div className="ag-form-foot">
          <span className="ag-count">{input.length}/{MAX_CHAR}</span>
          <button type="submit" className="btn btn-primary btn-sm" disabled={sending || !input.trim()} aria-label="Gửi tin nhắn"><Send className="w-4 h-4" /> Gửi</button>
        </div>
        {usage && <div className="ag-count">Hôm nay: {usage.messagesToday}/{usage.messageLimit} lượt</div>}
      </form>
    </section>
  );
}
