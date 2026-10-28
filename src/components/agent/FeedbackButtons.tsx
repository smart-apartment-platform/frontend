import { useState, type FormEvent } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { agentApi, loiAgent, type Rating } from '../../api/agent';
import { useToast } from '../ui';

const MAX_LY_DO = 500;

/** 👍/👎 dưới câu trả lời: bấm lại để bỏ; 👎 hỏi lý do (tùy chọn) rồi mới gửi. Cập nhật lạc quan, lỗi thì hoàn lại + toast. */
export function FeedbackButtons({ messageId, rating, comment }: { messageId: string; rating: Rating | null; comment: string | null }) {
  const toast = useToast();
  const [cur, setCur] = useState<Rating | null>(rating);
  const [hoiLyDo, setHoiLyDo] = useState(false);
  const [lyDo, setLyDo] = useState(comment ?? '');
  const [busy, setBusy] = useState(false);

  const gui = async (next: Rating | null, ghiChu?: string) => {
    const truoc = cur;
    setCur(next);
    setHoiLyDo(false);
    setBusy(true);
    try { await agentApi.feedback(messageId, next, ghiChu); }
    catch (e) { setCur(truoc); toast.error(loiAgent(e)); }
    finally { setBusy(false); }
  };

  const bamUp = () => { if (!busy) void gui(cur === 'UP' ? null : 'UP'); };
  const bamDown = () => {
    if (busy) return;
    if (cur === 'DOWN') { setHoiLyDo(false); void gui(null); } else setHoiLyDo(v => !v);
  };
  const nop = (e: FormEvent) => { e.preventDefault(); void gui('DOWN', lyDo.trim()); };

  return (
    <div className="ag-fb">
      <button type="button" className={`btn-icon ${cur === 'UP' ? 'is-on' : ''}`} aria-pressed={cur === 'UP'} aria-label="Câu trả lời hữu ích" title="Hữu ích" onClick={bamUp}><ThumbsUp className="w-4 h-4" /></button>
      <button type="button" className={`btn-icon ${cur === 'DOWN' ? 'is-on' : ''}`} aria-pressed={cur === 'DOWN'} aria-label="Câu trả lời chưa tốt" title="Chưa tốt" onClick={bamDown}><ThumbsDown className="w-4 h-4" /></button>
      {hoiLyDo && (
        <form className="ag-fb-form" onSubmit={nop}>
          <input className="form-input compact" maxLength={MAX_LY_DO} value={lyDo} onChange={e => setLyDo(e.target.value)} placeholder="Lý do (không bắt buộc)" aria-label="Lý do chưa hài lòng" autoFocus />
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Gửi</button>
        </form>
      )}
    </div>
  );
}
