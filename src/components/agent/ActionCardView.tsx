import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { agentApi, loiAgent, type ActionCard } from '../../api/agent';

/** `docLai`: thẻ nạp từ lịch sử — không còn nút, backend mới biết thẻ còn hiệu lực hay không. */
export function ActionCardView({ card, docLai = false }: { card: ActionCard; docLai?: boolean }) {
  const hetHan = new Date(card.hetHanLuc) < new Date();
  const [trangThai, setTrangThai] = useState<'cho' | 'dang' | 'xong'>(hetHan || docLai ? 'xong' : 'cho');
  const [ketQua, setKetQua] = useState<string | null>(
    docLai ? 'Thẻ từ cuộc trò chuyện cũ — nhắn lại nếu cần thực hiện' : hetHan ? 'Hết hạn, hãy nhắn lại.' : null);
  const [thatBai, setThatBai] = useState(false);

  const lam = async (xacNhan: boolean) => {
    setTrangThai('dang');
    try {
      if (xacNhan) {
        const r = await agentApi.confirm(card.actionId);
        setKetQua(r.message);
        setThatBai(!r.ok);
      } else { await agentApi.cancel(card.actionId); setKetQua('Đã hủy.'); }
    } catch (e) {
      setKetQua(loiAgent(e));
      setThatBai(true);
    } finally { setTrangThai('xong'); }
  };

  return (
    <div className={`ag-card ${trangThai === 'xong' ? 'is-done' : ''}`}>
      <div className="ag-card-title">{card.tieuDe}</div>
      <ul className="ag-card-lines">{card.dongMoTa.map((d, i) => <li key={i}>{d}</li>)}</ul>
      {ketQua ? <div className={`ag-card-result ${thatBai ? 'is-error' : ''}`} role={thatBai ? 'alert' : 'status'}>{ketQua}</div> : (
        <div className="row">
          <button type="button" className="btn btn-primary btn-sm" disabled={trangThai !== 'cho'} onClick={() => void lam(true)}><CheckCircle2 className="w-4 h-4" /> Xác nhận</button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={trangThai !== 'cho'} onClick={() => void lam(false)}><XCircle className="w-4 h-4" /> Hủy</button>
        </div>
      )}
    </div>
  );
}
