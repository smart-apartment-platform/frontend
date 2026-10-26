import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { agentApi, type ActionCard } from '../../api/agent';
import { ApiError } from '../../api/client';

export function ActionCardView({ card, onDone }: { card: ActionCard; onDone: (message: string) => void }) {
  const hetHan = new Date(card.hetHanLuc) < new Date();
  const [trangThai, setTrangThai] = useState<'cho' | 'dang' | 'xong'>(hetHan ? 'xong' : 'cho');
  const [ketQua, setKetQua] = useState<string | null>(hetHan ? 'Hết hạn, hãy nhắn lại.' : null);

  const lam = async (xacNhan: boolean) => {
    setTrangThai('dang');
    try {
      if (xacNhan) { const r = await agentApi.confirm(card.actionId); setKetQua(r.message); onDone(r.message); }
      else { await agentApi.cancel(card.actionId); setKetQua('Đã hủy.'); onDone(`Đã hủy: ${card.tieuDe}.`); }
    } catch (e) {
      setKetQua(e instanceof ApiError ? e.detail : 'Không thực hiện được, thử lại sau.');
    } finally { setTrangThai('xong'); }
  };

  return (
    <div className={`ag-card ${trangThai === 'xong' ? 'is-done' : ''}`}>
      <div className="ag-card-title">{card.tieuDe}</div>
      <ul className="ag-card-lines">{card.dongMoTa.map((d, i) => <li key={i}>{d}</li>)}</ul>
      {ketQua ? <div className="ag-card-result" role="status">{ketQua}</div> : (
        <div className="row">
          <button type="button" className="btn btn-primary btn-sm" disabled={trangThai !== 'cho'} onClick={() => void lam(true)}><CheckCircle2 className="w-4 h-4" /> Xác nhận</button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={trangThai !== 'cho'} onClick={() => void lam(false)}><XCircle className="w-4 h-4" /> Hủy</button>
        </div>
      )}
    </div>
  );
}
