import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Send } from 'lucide-react';
import { residentPortalApi } from '../api/residentPortal';
import { phiCuaToiApi, TEN_LOAI_PHI, type HoaDonCuaToi } from '../api/phiCuaToi';
import { PageHeader, Panel } from '../components/ui';
import '../styles/cu-dan.css';

type Message = { from: 'bot' | 'me'; text: string };

const INITIAL_MESSAGE: Message = {
  from: 'bot',
  text: 'Xin chào! Tôi có thể tra cứu dữ liệu cư dân, khoản phí, quy định và tạo yêu cầu dịch vụ cho bạn.',
};

function isFeeQuestion(question: string) {
  return /(phí|phi|hóa đơn|hoa don|thanh toán|thanh toan|còn nợ|con no)/i.test(question);
}

function formatFeeAnswer(data: HoaDonCuaToi) {
  const debt = data.totalDue.toLocaleString('vi-VN');
  const invoices = data.page.items.slice(0, 3).map((invoice) => {
    const items = invoice.items.map((item) => TEN_LOAI_PHI[item.feeTypeCode] ?? item.name).join(', ');
    return `${invoice.code}: ${invoice.totalAmount.toLocaleString('vi-VN')} đ (${items || invoice.period})`;
  });
  const invoiceText = invoices.length ? ` Các khoản gần đây: ${invoices.join('; ')}.` : ' Hiện chưa có hóa đơn trong hệ thống.';
  return `Căn hộ ${data.apartmentCode} đang còn nợ ${debt} đ.${invoiceText}`;
}

export function ResidentAssistantPage() {
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
  // Tin mới luôn nằm cuối khung: cuộn theo để người dùng không phải tự kéo xuống.
  useEffect(() => { chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight }); }, [messages, sending]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || sending) return;

    setSending(true);
    setInput('');
    try {
      const answer = isFeeQuestion(question)
        ? formatFeeAnswer(await phiCuaToiApi.danhSach())
        : (await residentPortalApi.assistant(question)).answer;
      setMessages((current) => [...current, { from: 'me', text: question }, { from: 'bot', text: answer }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Không thể kết nối trợ lý.';
      setMessages((current) => [...current, { from: 'me', text: question }, { from: 'bot', text: message }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fade-in stack-lg">
      <PageHeader title="Trợ lý cư dân" icon={<Bot className="w-5 h-5" />}
        subtitle="Thử: “còn nợ phí bao nhiêu?”, “quy định đăng ký khách”, hoặc “tạo yêu cầu sửa chữa vòi nước bị rò rỉ”." />
      <Panel>
        <div ref={chatRef} className="cd-chat" aria-live="polite">
          {messages.map((message, index) => (
            <div key={`${message.from}-${index}`} className={`cd-bubble ${message.from === 'me' ? 'me' : ''}`}>
              {message.text}
            </div>
          ))}
          {sending && <div className="cd-bubble text-muted">Đang trả lời…</div>}
        </div>
        <form onSubmit={send} className="cd-chat-form">
          <input aria-label="Câu hỏi cho trợ lý" className="form-input" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Hỏi về phí, khách, yêu cầu, quy định…" disabled={sending} />
          <button className="btn btn-primary" disabled={sending || !input.trim()} aria-label="Gửi câu hỏi">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </Panel>
    </div>
  );
}
