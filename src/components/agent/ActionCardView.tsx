import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { agentApi, loiAgent, type ActionCard } from '../../api/agent';

/** `docLai`: thẻ nạp từ lịch sử — không còn nút, backend mới biết thẻ còn hiệu lực hay không. */
export function ActionCardView({ card, docLai = false }: { card: ActionCard; docLai?: boolean }) {
  const hetHan = new Date(card.hetHanLuc) < new Date();
  // Thẻ đã hết hạn hoặc được mở từ lịch sử chỉ hiển thị kết quả, tránh gửi lại thao tác cũ.
  const [trangThai, setTrangThai] = useState<'cho' | 'dang' | 'xong'>(hetHan || docLai ? 'xong' : 'cho');
  const [ketQua, setKetQua] = useState<string | null>(
    docLai ? 'Thẻ từ cuộc trò chuyện cũ — nhắn lại nếu cần thực hiện' : hetHan ? 'Hết hạn, hãy nhắn lại.' : null);
  const [thatBai, setThatBai] = useState(false);

  // [PL2 T12 - Trần Đoàn Khỏe] Xác nhận hoặc hủy thao tác do trợ lý đề xuất.
  const lam = async (xacNhan: boolean) => {
    // Hai nút chỉ bật khi trạng thái là 'cho'. Chuyển sang 'dang' để tránh bấm lặp lúc chờ máy chủ.
    setTrangThai('dang');
    try {
      if (xacNhan) {
        // Dùng actionId để xác nhận đúng thao tác đã đề xuất trên thẻ, kể cả khi có nhiều thẻ trong hội thoại.
        const r = await agentApi.confirm(card.actionId);
        setKetQua(r.message);
        // API có thể trả về kết quả xử lý thất bại. Đọc r.ok để biết có cần hiển thị thông báo lỗi hay không.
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
