import { useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import {
  invoicesApi, coChiSo, tienTheoChiSo, LOAI_PHI_CHI_SO,
  type Invoice, type InvoiceItemInput, type FeeType,
} from '../api/invoices';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { TEN_LOAI_PHI } from '../api/phiCuaToi';
import { Alert, Field, Modal, SearchBox } from '../components/ui';
import { currentMonth, doiLoi, formatPeriod, monthToPeriod } from './billingShared';
import { ngayDiaPhuong } from '../utils/ngay';

/** Sáu loại phí của `billing.fee_type` (V4__fee_type.sql). Mã là thứ backend nhận. */
const MA_LOAI_PHI = Object.keys(TEN_LOAI_PHI);

const FORM_ID = 'invoice-form';

export function InvoiceFormModal({ inv, onClose, onSave }: { inv?: Invoice; onClose: () => void; onSave: (i: Invoice) => void }) {
  const isEdit = !!inv;
  // Backend chỉ cho sửa dueDate/items khi hóa đơn còn UNPAID (chặn 409 nếu không) —
  // tạo mới thì luôn sửa được đầy đủ.
  const canEditFull = !isEdit || inv!.status === 'UNPAID';

  const [form, setForm] = useState({
    apartment: inv?.apartment ?? '',
    month: inv ? formatPeriod(inv.period) : currentMonth(),
    dueDate: inv?.dueDate ?? ngayDiaPhuong(new Date(Date.now() + 15 * 86400000)),
    note: inv?.note ?? '',
  });
  /**
   * Từng dòng khoản phí mang theo `feeTypeCode` — bắt buộc ở backend, và trước đây giao diện
   * KHÔNG gửi nên mọi lần "Tạo hóa đơn" và mọi lần sửa dòng mục đều trả 400. Danh sách động
   * thay cho bốn ô cố định cũ: hóa đơn có thể có nhiều dòng cùng loại (hai chỗ gửi xe), và
   * hai loại phí ELECTRIC/SERVICE trước đây không có cách nào nhập.
   */
  const [dongPhi, setDongPhi] = useState<InvoiceItemInput[]>(
    inv?.items.length
      ? inv.items.map(i => ({
          feeTypeCode: i.feeTypeCode, amount: i.amount,
          chiSoCu: i.chiSoCu, chiSoMoi: i.chiSoMoi, donGia: i.donGia,
        }))
      : [{ feeTypeCode: 'MANAGEMENT', amount: 0 }],
  );
  // Đơn giá gợi ý cho dòng điện/nước (bảng `fee_type`). Không nạp được thì vẫn nhập tay được.
  const [loaiPhi, setLoaiPhi] = useState<FeeType[]>([]);
  useEffect(() => {
    let huy = false;
    invoicesApi.feeTypes().then(ds => { if (!huy) setLoaiPhi(ds); }).catch(() => {});
    return () => { huy = true; };
  }, []);
  const giaMacDinh = (ma: string) => loaiPhi.find(f => f.code === ma)?.unitPrice ?? 0;
  const donVi = (ma: string) => loaiPhi.find(f => f.code === ma)?.unit ?? (ma === 'ELECTRIC' ? 'kWh' : 'm3');
  /** Ô số để trống -> undefined (khác 0). */
  const soHoacTrong = (v: string) => (v.trim() === '' ? undefined : Number(v));
  const [saving, setSaving] = useState(false);
  const [loi, setLoi] = useState('');

  /**
   * Danh muc can ho de chon thay vi go tay: ma can ho phai khop CHINH XAC ban ghi o
   * residence (backend tra 400 "can ho khong ton tai"), va dinh dang that la `A1-101`
   * chu khong phai `A-101` nhu placeholder cu goi y.
   *
   * `canHoLoi` giu giao dien dung duoc khi khong nap duoc danh muc: quay ve o go tay
   * thay vi khoa han viec tao hoa don.
   */
  const [danhSachCanHo, setDanhSachCanHo] = useState<Apartment[]>([]);
  const [canHoLoi, setCanHoLoi] = useState(false);
  const [tuKhoaCanHo, setTuKhoaCanHo] = useState(inv?.apartment ?? '');
  const [moCanHo, setMoCanHo] = useState(false);
  const [viTriCanHo, setViTriCanHo] = useState(0);
  const oCanHo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let huy = false;
    apartmentsApi.list()
      .then(ds => { if (!huy) setDanhSachCanHo([...ds].sort((a, b) => a.number.localeCompare(b.number))); })
      .catch(() => { if (!huy) setCanHoLoi(true); });
    return () => { huy = true; };
  }, []);

  /**
   * Loc theo ca ma can VA ten cu dan: nguoi lap hoa don thuong nho "hoa don cua chi Ha"
   * chu khong nho "A1-102". Bo dau tieng Viet khi so khop de go "ha" van ra "Phạm Thu Hà".
   */
  const boDau = (v: string) =>
    v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  // Go dung bang ma dang chon thi coi nhu chua loc — mo lai o van thay ca danh sach,
  // thay vi chi thay moi can vua chon.
  const tuKhoa = tuKhoaCanHo.trim() === form.apartment ? '' : boDau(tuKhoaCanHo.trim());
  const canHoLoc = tuKhoa
    ? danhSachCanHo.filter(a => boDau(`${a.number} ${a.residentName ?? ''}`).includes(tuKhoa))
    : danhSachCanHo;
  const canHoDangChon = danhSachCanHo.find(a => a.number === form.apartment);

  const set = (k: keyof typeof form, v: string) => setForm(f => ({ ...f, [k]: v }));

  const chonCanHo = (a: Apartment) => {
    set('apartment', a.number);
    setTuKhoaCanHo(a.number);
    setMoCanHo(false);
  };

  // Dong panel khi bam ra ngoai. Dung 'mousedown' de chay truoc blur cua o input.
  useEffect(() => {
    if (!moCanHo) return;
    const ngoai = (e: MouseEvent) => {
      if (oCanHo.current && !oCanHo.current.contains(e.target as Node)) setMoCanHo(false);
    };
    document.addEventListener('mousedown', ngoai);
    return () => document.removeEventListener('mousedown', ngoai);
  }, [moCanHo]);

  const suaDong = (idx: number, thayDoi: Partial<InvoiceItemInput>) =>
    setDongPhi(ds => ds.map((d, i) => (i === idx ? { ...d, ...thayDoi } : d)));
  const themDong = () => setDongPhi(ds => [...ds, { feeTypeCode: 'OTHER', amount: 0 }]);
  const xoaDong = (idx: number) => setDongPhi(ds => ds.filter((_, i) => i !== idx));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoi('');
    try {
      // Backend đánh @NotEmpty trên items: gửi danh sách rỗng là 400 với thông điệp khó hiểu,
      // nên chặn ngay ở đây bằng câu nói được việc hơn.
      const dongChiSo = dongPhi.filter(coChiSo);
      if (dongChiSo.some(d => d.chiSoCu == null || d.chiSoMoi == null)) {
        setLoi('Dòng điện/nước cần nhập đủ chỉ số cũ và chỉ số mới (hoặc để trống cả hai để nhập số tiền).');
        setSaving(false);
        return;
      }
      if (dongChiSo.some(d => d.chiSoMoi! < d.chiSoCu!)) {
        setLoi('Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ.');
        setSaving(false);
        return;
      }
      const items: InvoiceItemInput[] = dongPhi
        .map(d => (coChiSo(d) ? d : { feeTypeCode: d.feeTypeCode, amount: Number(d.amount) || 0 }))
        .filter(d => coChiSo(d) || d.amount > 0);
      if (items.length === 0) {
        setLoi('Hóa đơn phải có ít nhất một khoản phí lớn hơn 0.');
        setSaving(false);
        return;
      }
      // O can ho la combobox: chi `form.apartment` moi la lua chon that, con chu trong
      // o tim kiem co the la mot tu khoa go do dang. Chan o day thay vi de backend tra 400.
      if (!isEdit && !form.apartment) {
        setLoi('Chưa chọn căn hộ — gõ để tìm rồi chọn một căn trong danh sách.');
        setSaving(false);
        return;
      }

      const result = isEdit
        ? await invoicesApi.update(inv!.id, canEditFull
            ? { dueDate: form.dueDate, note: form.note, items }
            : { note: form.note })
        : await invoicesApi.create(form.apartment, monthToPeriod(form.month), form.dueDate, items, form.note);

      onSave(result);
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));   // căn hộ không tồn tại, trùng kỳ, hóa đơn không còn UNPAID...
    } finally { setSaving(false); }
  };

  const onKeyCanHo = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!moCanHo) { setMoCanHo(true); return; }
      setViTriCanHo(v => {
        const n = canHoLoc.length;
        return n ? (e.key === 'ArrowDown' ? (v + 1) % n : (v - 1 + n) % n) : 0;
      });
    } else if (e.key === 'Enter' && moCanHo && canHoLoc[viTriCanHo]) {
      e.preventDefault();   // khong de Enter submit ca form khi dang chon
      chonCanHo(canHoLoc[viTriCanHo]);
    } else if (e.key === 'Escape' && moCanHo) {
      e.stopPropagation();  // Esc chỉ đóng danh sách gợi ý, chưa đóng cả hộp thoại
      setMoCanHo(false);
    }
  };

  const footer = <>
    <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
    <button type="submit" form={FORM_ID} className="btn btn-primary" disabled={saving}>
      {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Tạo hóa đơn'}</>}
    </button>
  </>;

  return (
    <Modal title={isEdit ? 'Chỉnh sửa hóa đơn' : 'Tạo hóa đơn mới'} onClose={onClose} width={640} footer={footer}>
      <form id={FORM_ID} onSubmit={handleSubmit} className="form-grid">
        <div className="form-section-title eyebrow">Thông tin chung</div>

        <Field label="Căn hộ" htmlFor="inv-apartment" required
          hint={canHoDangChon && !moCanHo ? (canHoDangChon.residentName ?? 'Chưa có cư dân') : undefined}>
          {canHoLoi || isEdit ? (
            <input id="inv-apartment" className="form-input" type="text" placeholder="A1-101" value={form.apartment}
              onChange={e => set('apartment', e.target.value)} required disabled={isEdit} />
          ) : (
            <div ref={oCanHo} className="combo" onKeyDown={onKeyCanHo} onFocus={() => setMoCanHo(true)}>
              <SearchBox value={tuKhoaCanHo} label="Căn hộ"
                placeholder={danhSachCanHo.length ? 'Gõ mã căn hoặc tên cư dân…' : 'Đang tải danh mục…'}
                onChange={v => { setTuKhoaCanHo(v); set('apartment', ''); setMoCanHo(true); setViTriCanHo(0); }} />
              {moCanHo && !!danhSachCanHo.length && (
                <div className="combo-list" role="listbox" aria-label="Danh sách căn hộ">
                  {canHoLoc.length ? canHoLoc.map((a, idx) => (
                    <div key={a.id} role="option" aria-selected={a.number === form.apartment}
                      className={`combo-option${idx === viTriCanHo ? ' active' : ''}${a.number === form.apartment ? ' selected' : ''}`}
                      onMouseDown={e => { e.preventDefault(); chonCanHo(a); }}
                      onMouseEnter={() => setViTriCanHo(idx)}>
                      <span className="font-semibold">{a.number}</span>
                      <span className="text-muted truncate">{a.residentName ?? 'chưa có cư dân'}</span>
                    </div>
                  )) : (
                    <div className="combo-empty">Không có căn nào khớp “{tuKhoaCanHo.trim()}”</div>
                  )}
                </div>
              )}
            </div>
          )}
        </Field>

        <Field label="Tháng (MM/YYYY)" htmlFor="inv-month" required>
          <input id="inv-month" className="form-input" type="text" placeholder="10/2023" value={form.month}
            onChange={e => set('month', e.target.value)} required disabled={isEdit} />
        </Field>
        <Field label="Hạn thanh toán" htmlFor="inv-due" required>
          <input id="inv-due" className="form-input" type="date" value={form.dueDate}
            onChange={e => set('dueDate', e.target.value)} required disabled={!canEditFull} />
        </Field>

        <div className="form-section-title eyebrow">
          Chi tiết các khoản phí (nghìn VNĐ){!canEditFull && ' — chỉ sửa được khi hóa đơn còn "Chưa thanh toán"'}
        </div>

        <div className="fee-list span-2">
          {dongPhi.map((d, idx) => {
            // Chỉ dòng đầu hiện nhãn cột; các dòng sau dùng aria-label để không lệch hàng.
            const loai = (
              <select id={`fee-type-${idx}`} className="form-input" value={d.feeTypeCode} required disabled={!canEditFull}
                aria-label={idx ? `Loại phí dòng ${idx + 1}` : undefined}
                onChange={e => suaDong(idx, { feeTypeCode: e.target.value })}>
                {MA_LOAI_PHI.map(ma => <option key={ma} value={ma}>{TEN_LOAI_PHI[ma]}</option>)}
              </select>
            );
            const tuTinh = coChiSo(d);
            const tien = tuTinh ? tienTheoChiSo(d, giaMacDinh(d.feeTypeCode)) : null;
            const soTien = tuTinh ? (
              <input id={`fee-amount-${idx}`} className="form-input text-right tabular" type="text" readOnly tabIndex={-1}
                title="Tự tính từ chỉ số × đơn giá" aria-label={idx ? `Số tiền dòng ${idx + 1} (tự tính)` : undefined}
                value={tien == null ? '—' : (tien / 1000).toLocaleString('vi-VN')} />
            ) : (
              <input id={`fee-amount-${idx}`} className="form-input text-right tabular" type="number" min="0" placeholder="0" value={d.amount}
                aria-label={idx ? `Số tiền dòng ${idx + 1}` : undefined}
                onChange={e => suaDong(idx, { amount: Number(e.target.value) })} disabled={!canEditFull} />
            );
            const am = d.chiSoCu != null && d.chiSoMoi != null && d.chiSoMoi < d.chiSoCu;
            return (
            <div key={idx} className="fee-row">
              {idx === 0 ? <Field label="Loại phí" htmlFor="fee-type-0" required>{loai}</Field> : <div className="form-group">{loai}</div>}
              {idx === 0 ? <Field label="Số tiền" htmlFor="fee-amount-0">{soTien}</Field> : <div className="form-group">{soTien}</div>}
              <button type="button" className="btn-icon danger" aria-label={`Xóa khoản phí dòng ${idx + 1}`}
                onClick={() => xoaDong(idx)} disabled={!canEditFull || dongPhi.length === 1}>
                <Trash2 className="w-4 h-4" />
              </button>
              {LOAI_PHI_CHI_SO.includes(d.feeTypeCode) && (
                <div className="fee-meter grid-3">
                  <Field label="Chỉ số cũ" htmlFor={`fee-old-${idx}`} className="m-0">
                    <input id={`fee-old-${idx}`} className="form-input tabular" type="number" min="0" max="99999999" step="0.01" value={d.chiSoCu ?? ''}
                      onChange={e => suaDong(idx, { chiSoCu: soHoacTrong(e.target.value) })} disabled={!canEditFull} />
                  </Field>
                  <Field label="Chỉ số mới" htmlFor={`fee-new-${idx}`} className="m-0">
                    <input id={`fee-new-${idx}`} className="form-input tabular" type="number" min="0" max="99999999" step="0.01" value={d.chiSoMoi ?? ''}
                      onChange={e => suaDong(idx, { chiSoMoi: soHoacTrong(e.target.value) })} disabled={!canEditFull} />
                  </Field>
                  <Field label={`Đơn giá (đ/${donVi(d.feeTypeCode)})`} htmlFor={`fee-price-${idx}`} className="m-0">
                    <input id={`fee-price-${idx}`} className="form-input tabular" type="number" min="1" max="10000000" step="1" value={d.donGia ?? ''}
                      placeholder={giaMacDinh(d.feeTypeCode) > 0 ? String(giaMacDinh(d.feeTypeCode)) : 'Nhập đơn giá'}
                      onChange={e => suaDong(idx, { donGia: soHoacTrong(e.target.value) })} disabled={!canEditFull} />
                  </Field>
                  {tuTinh && d.chiSoCu != null && d.chiSoMoi != null && (
                    <div className={`fee-meter-note text-xs ${am ? 'text-danger' : 'text-muted'}`}>
                      {am
                        ? 'Chỉ số mới nhỏ hơn chỉ số cũ'
                        : `${(d.chiSoMoi - d.chiSoCu).toLocaleString('vi-VN')} ${donVi(d.feeTypeCode)} × ${(d.donGia ?? giaMacDinh(d.feeTypeCode)).toLocaleString('vi-VN')} đ — số tiền do hệ thống tính khi lưu`}
                    </div>
                  )}
                </div>
              )}
            </div>
            );
          })}
          <div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={themDong} disabled={!canEditFull}>
              <Plus className="w-3.5 h-3.5" /> Thêm khoản phí
            </button>
          </div>
        </div>

        <Field label="Ghi chú thêm" htmlFor="inv-note" className="span-2">
          <input id="inv-note" className="form-input" type="text" placeholder="Nhập ghi chú cho hóa đơn này..." value={form.note} onChange={e => set('note', e.target.value)} />
        </Field>

        {loi && <div className="span-2"><Alert tone="danger">{loi}</Alert></div>}
      </form>
    </Modal>
  );
}
