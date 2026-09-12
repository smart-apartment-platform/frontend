import { useState, type FormEvent } from 'react';
import { Bot, Send } from 'lucide-react';
import { residentPortalApi } from '../api/residentPortal';
import { phiCuaToiApi, TEN_LOAI_PHI, type HoaDonCuaToi } from '../api/phiCuaToi';

type Message = { from: 'bot' | 'me'; text: string };

const INITIAL_MESSAGE: Message = {
  from: 'bot',
  text: 'Xin chào! Tôi có thể tra cứu dữ liệu cư dân, khoản phí, quy định và tạo yêu cầu dịch vụ cho bạn.',
};

function isFeeQuestion(question: string) {
  return /(phí|phi|hóa đơn|hoa don|thanh toán|thanh toan|còn nợ|con no)/i.test(question);
}

function formatFeeAnswer(data: HoaDonCuaToi) {
  const debt = data.tongConNo.toLocaleString('vi-VN');
  const invoices = data.trang.items.slice(0, 3).map((invoice) => {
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
    <section className="glass-panel" style={{ padding: '1.25rem' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.5rem' }}>
        <Bot className="w-4 h-4" /> Trợ lý cư dân
      </h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', marginBottom: '1rem' }}>
        Thử: “còn nợ phí bao nhiêu?”, “quy định đăng ký khách”, hoặc “tạo yêu cầu sửa chữa vòi nước bị rò rỉ”.
      </p>
      <div style={{ minHeight: 340, maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '.75rem', padding: '.5rem 0' }}>
        {messages.map((message, index) => (
          <div
            key={`${message.from}-${index}`}
            style={{ alignSelf: message.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '75%', padding: '.75rem 1rem', borderRadius: 'var(--radius-lg)', background: message.from === 'me' ? 'var(--primary-color)' : 'var(--surface-solid)', color: message.from === 'me' ? 'white' : 'var(--text-primary)' }}
          >
            {message.text}
          </div>
        ))}
      </div>
      <form onSubmit={send} style={{ display: 'flex', gap: '.6rem', borderTop: '1px solid var(--surface-border)', paddingTop: '1rem' }}>
        <input className="form-input" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Hỏi về phí, khách, yêu cầu, quy định…" disabled={sending} />
        <button className="btn btn-primary" disabled={sending || !input.trim()} aria-label="Gửi câu hỏi">
          <Send className="w-4 h-4" />
        </button>
      </form>
    </section>
  );
}
