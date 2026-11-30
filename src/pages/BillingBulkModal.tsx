import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { invoicesApi, type GenerateResult, type Invoice } from '../api/invoices';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { Alert, Field, Modal } from '../components/ui';
import { currentMonth, doiLoi, monthToPeriod } from './billingShared';
import { ngayDiaPhuong } from '../utils/ngay';

/**
 * Tạo hàng loạt. Bộ lọc tòa/tầng/trạng thái được áp ở ĐÂY chứ không gửi xuống backend:
 * bản đọc cục bộ `apartment_read` ở billing không có cột `floor`, còn ở đây ta đã có
 * danh mục căn hộ đầy đủ từ residence. Khung xem trước vì thế chính là danh sách mã căn
 * được gửi đi — không thể lệch giữa cái nhìn thấy và cái xảy ra.
 */
export function BulkGenerateModal({ daCo, onClose, onDone }: {
  daCo: Invoice[];
  onClose: () => void;
  onDone: (r: GenerateResult) => void;
}) {
  const [canHo, setCanHo] = useState<Apartment[]>([]);
  const [napLoi, setNapLoi] = useState('');
  const [month, setMonth] = useState(currentMonth());
  /**
   * Hạn mặc định bám theo KỲ chứ không theo hôm nay: chọn kỳ 03/2027 mà hạn vẫn là
   * ngày 25 tháng này thì hóa đơn sinh ra đã quá hạn ngay lúc tạo, và job quét sẽ
   * đánh OVERDUE ngay đêm đó. `hanTuSua` để một lần bạn tự chỉnh thì không bị ghi đè.
   */
  const hanTheoKy = (mmYyyy: string) => {
    const m = /^(\d{2})\/(\d{4})$/.exec(mmYyyy.trim());
    if (!m) return ngayDiaPhuong(new Date(Date.now() + 15 * 86400000));
    return `${m[2]}-${m[1]}-25`;
  };
  const [dueDate, setDueDate] = useState(() => hanTheoKy(currentMonth()));
  const [hanTuSua, setHanTuSua] = useState(false);
  const [toa, setToa] = useState('');
  const [tang, setTang] = useState('');
  const [trangThai, setTrangThai] = useState('OCCUPIED');
  const [dangChay, setDangChay] = useState(false);
  const [loi, setLoi] = useState('');

  useEffect(() => {
    let huy = false;
    apartmentsApi.list()
      .then(ds => { if (!huy) setCanHo([...ds].sort((a, b) => a.number.localeCompare(b.number))); })
      .catch(e => { if (!huy) setNapLoi(doiLoi(e)); });
    return () => { huy = true; };
  }, []);

  const dsToa = [...new Set(canHo.map(a => a.block))].sort();
  const dsTang = [...new Set(canHo.map(a => a.floor))].sort((a, b) => a - b);
  const period = monthToPeriod(month);

  const khop = canHo.filter(a =>
    (!toa || a.block === toa) && (!tang || String(a.floor) === tang) && (!trangThai || a.status === trangThai));
  const daCoKy = new Set(daCo.filter(i => i.period === period).map(i => i.apartment));
  const seTao = khop.filter(a => a.monthlyFee > 0 && !daCoKy.has(a.number));
  const boQuaDaCo = khop.filter(a => daCoKy.has(a.number));
  const boQuaKhongPhi = khop.filter(a => a.monthlyFee <= 0 && !daCoKy.has(a.number));
  const tong = seTao.reduce((s, a) => s + a.monthlyFee * 1000, 0);

  const chay = async () => {
    setDangChay(true); setLoi('');
    try {
      onDone(await invoicesApi.generate(period, dueDate, seTao.map(a => a.number)));
      onClose();
    } catch (e) { setLoi(doiLoi(e)); } finally { setDangChay(false); }
  };

  const oLoc = (id: string, nhan: string, gt: string, dat: (v: string) => void, muc: { v: string; t: string }[]) => (
    <Field label={nhan} htmlFor={id}>
      <select id={id} className="form-input" value={gt} onChange={e => dat(e.target.value)}>{muc.map(m => <option key={m.v} value={m.v}>{m.t}</option>)}</select>
    </Field>
  );

  const footer = <>
    <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
    <button type="button" className="btn btn-primary" onClick={chay} disabled={dangChay || !seTao.length}>
      {dangChay ? <><Loader2 className="w-4 h-4 spin" /> Đang tạo…</> : <><Save className="w-4 h-4" /> Tạo {seTao.length} hóa đơn</>}
    </button>
  </>;

  return (
    <Modal title="Tạo hóa đơn hàng loạt" onClose={onClose} width={640} footer={footer}>
      {napLoi ? <Alert tone="danger">{napLoi}</Alert> : (
        <div className="stack-sm">
          <div className="form-grid">
            <Field label="Kỳ (MM/YYYY)" htmlFor="bulk-month" required>
              <input id="bulk-month" className="form-input" value={month} placeholder="10/2026"
                onChange={e => { setMonth(e.target.value); if (!hanTuSua) setDueDate(hanTheoKy(e.target.value)); }} />
            </Field>
            <Field label="Hạn thanh toán" htmlFor="bulk-due" required>
              <input id="bulk-due" className="form-input" type="date" value={dueDate}
                onChange={e => { setDueDate(e.target.value); setHanTuSua(true); }} />
            </Field>
          </div>

          <div className="grid-3">
            {oLoc('bulk-block', 'Tòa', toa, setToa, [{ v: '', t: 'Tất cả' }, ...dsToa.map(b => ({ v: b, t: b }))])}
            {oLoc('bulk-floor', 'Tầng', tang, setTang, [{ v: '', t: 'Tất cả' }, ...dsTang.map(f => ({ v: String(f), t: `Tầng ${f}` }))])}
            {oLoc('bulk-status', 'Trạng thái', trangThai, setTrangThai, [
              { v: 'OCCUPIED', t: 'Đang ở' }, { v: 'VACANT', t: 'Trống' },
              { v: 'MAINTENANCE', t: 'Bảo trì' }, { v: '', t: 'Tất cả' }])}
          </div>

          <div className="preview-box">
            <div className="preview-head">
              <span>{canHo.length ? `Sẽ tạo ${seTao.length} hóa đơn` : 'Đang tải danh mục…'}</span>
              {!!seTao.length && <span className="text-secondary tabular">{tong.toLocaleString('vi-VN')} đ</span>}
            </div>
            <div className="preview-list">
              {seTao.map(a => (
                <div key={a.id} className="preview-row">
                  <span className="font-semibold">{a.number}</span>
                  <span className="text-muted truncate flex-1">{a.residentName ?? 'chưa có cư dân'}</span>
                  <span className="tabular">{(a.monthlyFee * 1000).toLocaleString('vi-VN')} đ</span>
                </div>
              ))}
              {canHo.length > 0 && seTao.length === 0 && (
                <div className="combo-empty">Không có căn nào để tạo với bộ lọc này.</div>
              )}
            </div>
            {(boQuaDaCo.length > 0 || boQuaKhongPhi.length > 0) && (
              <div className="preview-foot">
                {boQuaDaCo.length > 0 && <span>Bỏ qua {boQuaDaCo.length} căn đã có hóa đơn kỳ {month}: {boQuaDaCo.map(a => a.number).join(', ')}</span>}
                {boQuaKhongPhi.length > 0 && <span>Bỏ qua {boQuaKhongPhi.length} căn chưa đặt phí quản lý: {boQuaKhongPhi.map(a => a.number).join(', ')}</span>}
              </div>
            )}
          </div>

          {loi && <Alert tone="danger">{loi}</Alert>}
        </div>
      )}
    </Modal>
  );
}
