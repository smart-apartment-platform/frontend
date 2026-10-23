import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  invoicesApi, coChiSo, tienTheoChiSo, LOAI_PHI_CHI_SO,
  type Invoice, type InvoiceItemInput, type GenerateResult, type FeeType,
} from '../api/invoices';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { TEN_LOAI_PHI } from '../api/phiCuaToi';
import { ApiError } from '../api/client';
import { useToast } from '../hooks/useToast';
import {
  Receipt, Search, Plus, Edit, Ban, X, Save, RefreshCw, AlertTriangle,
  CheckCircle2, Wallet, CreditCard, CheckSquare, XSquare, Clock, Smartphone, Banknote,
  Loader2, Trash2, Layers
} from 'lucide-react';

/* ─── Config ─── */
/**
 * NĂM trạng thái, đúng bằng những gì backend lưu: UNPAID, PROCESSING, PAID, OVERDUE,
 * CANCELLED. Comment cũ ở đây ghi "backend chỉ lưu UNPAID/PAID/CANCELLED — không có OVERDUE";
 * cả hai vế đều sai từ khi Task 5 thêm `QuaHanJob` (ghi OVERDUE thật vào cột status) và Task 6
 * thêm PROCESSING (`PaymentService.datChoDon`).
 *
 * Thiếu PROCESSING trong bảng này thì một hóa đơn đang thanh toán dở hiện thành "Chưa thanh
 * toán" — và màn hình mời ghi nhận tiền mặt / trả MoMo lên trên nó (cái sau nay là 409).
 */
const STATUS_CFG = {
  PAID: { label: 'Đã thanh toán', color: '#10b981', bg: 'rgba(16,185,129,0.1)', icon: CheckSquare },
  UNPAID: { label: 'Chưa thanh toán', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', icon: Clock },
  PROCESSING: { label: 'Đang xử lý', color: '#6366f1', bg: 'rgba(99,102,241,0.1)', icon: Loader2 },
  OVERDUE: { label: 'Quá hạn', color: '#f43f5e', bg: 'rgba(244,63,94,0.1)', icon: XSquare },
  CANCELLED: { label: 'Đã hủy', color: '#94a3b8', bg: 'rgba(148,163,184,0.1)', icon: Ban },
} as const;

type DisplayStatus = keyof typeof STATUS_CFG;

/** Hóa đơn còn nợ: dùng chung cho ô "Chưa thu" của bảng điều khiển. PROCESSING và OVERDUE
 *  cũng là tiền chưa về — đếm mỗi UNPAID là báo thiếu đúng những hóa đơn đang có vấn đề. */
const CON_NO: DisplayStatus[] = ['UNPAID', 'PROCESSING', 'OVERDUE'];

const todayISO = () => new Date().toISOString().slice(0, 10);

/** Suy ra "Quá hạn" cho hóa đơn còn UNPAID mà đã quá hạn thanh toán — `QuaHanJob` chạy theo
 *  lịch nên có một khoảng backend chưa kịp ghi OVERDUE. Các trạng thái khác giữ nguyên. */
function displayStatus(inv: Invoice): DisplayStatus {
  if (inv.status === 'UNPAID' && inv.dueDate < todayISO()) return 'OVERDUE';
  return (inv.status in STATUS_CFG ? inv.status : 'UNPAID') as DisplayStatus;
}

/** "2026-08" -> "08/2026". */
function formatPeriod(period: string): string {
  const [y, m] = period.split('-');
  return `${m}/${y}`;
}

/** "08/2026" -> "2026-08" — ngược lại với `formatPeriod`, dùng khi gửi lên backend. */
function monthToPeriod(mmYyyy: string): string {
  const [m, y] = mmYyyy.split('/');
  return `${y}-${m}`;
}

/** Lấy câu giải thích của backend (RFC 7807), kèm chi tiết từng trường nếu có. */
function doiLoi(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Không kết nối được máy chủ.';
  const theoTruong = (err as ApiError & { errors?: Record<string, string> }).errors;
  if (theoTruong) return Object.entries(theoTruong).map(([k, v]) => `${k}: ${v}`).join(' · ');
  return err.detail;
}

function BangLoi({ loi }: { loi: string }) {
  if (!loi) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.625rem 0.75rem', fontSize: '0.8rem' }}>
      <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0, marginTop: 1 }} />
      <span>{loi}</span>
    </div>
  );
}

/* ─── Modal portal ─── */
function Modal({ title, onClose, children, width = 520 }: { title?: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', h);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', h); };
  }, [onClose]);
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fade-in" style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', boxShadow: '0 32px 64px rgba(0,0,0,0.35)', width: '100%', maxWidth: width, maxHeight: '90vh', overflowY: 'auto' }}>
        {title && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.125rem 1.5rem', borderBottom: '1px solid var(--surface-border)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{title}</h3>
            <button className="btn-icon" onClick={onClose}><X className="w-5 h-5" /></button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
}

/* ─── Form Modal ─── */
/**
 * Tháng hiện tại dạng "08/2026" — khớp với label "Tháng (MM/YYYY)", placeholder và dữ
 * liệu mẫu. Không dùng toLocaleDateString('vi-VN') vì nó trả "tháng 08, 2026", khiến
 * chỗ hiển thị "Tháng {formatPeriod(inv.period)}" đọc thành "Tháng tháng 08, 2026".
 */
const currentMonth = () => {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

/** Sáu loại phí của `billing.fee_type` (V4__fee_type.sql). Mã là thứ backend nhận. */
const MA_LOAI_PHI = Object.keys(TEN_LOAI_PHI);

function InvoiceFormModal({ inv, onClose, onSave }: { inv?: Invoice; onClose: () => void; onSave: (i: Invoice) => void }) {
  const isEdit = !!inv;
  // Backend chỉ cho sửa dueDate/items khi hóa đơn còn UNPAID (chặn 409 nếu không) —
  // tạo mới thì luôn sửa được đầy đủ.
  const canEditFull = !isEdit || inv!.status === 'UNPAID';

  const [form, setForm] = useState({
    apartment: inv?.apartment ?? '',
    month: inv ? formatPeriod(inv.period) : currentMonth(),
    dueDate: inv?.dueDate ?? new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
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

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));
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

  return (
    <Modal title={isEdit ? 'Chỉnh sửa hóa đơn' : 'Tạo hóa đơn mới'} onClose={onClose} width={640}>
      <form onSubmit={handleSubmit}>
        <div style={{ padding: '1.25rem 1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>

          {/* Thông tin chung */}
          <div style={{ gridColumn: '1 / -1', fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--surface-border)', paddingBottom: '0.5rem' }}>
            Thông tin chung
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Căn hộ <span style={{ color: 'var(--danger-color)' }}>*</span></label>
            {canHoLoi || isEdit ? (
              <input className="form-input" type="text" placeholder="A1-101" value={form.apartment}
                onChange={e => set('apartment', e.target.value)} required disabled={isEdit}
                style={isEdit ? { opacity: 0.5 } : undefined} />
            ) : (
              <div ref={oCanHo} style={{ position: 'relative' }}>
                <Search className="w-4 h-4" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                <input className="form-input" type="text" value={tuKhoaCanHo}
                  placeholder={danhSachCanHo.length ? 'Gõ mã căn hoặc tên cư dân…' : 'Đang tải danh mục…'}
                  autoComplete="off"
                  onChange={e => { setTuKhoaCanHo(e.target.value); set('apartment', ''); setMoCanHo(true); setViTriCanHo(0); }}
                  onFocus={() => setMoCanHo(true)}
                  onKeyDown={e => {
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
                    } else if (e.key === 'Escape') {
                      setMoCanHo(false);
                    }
                  }}
                  style={{ paddingLeft: '2.25rem' }} />

                {moCanHo && !!danhSachCanHo.length && (
                  <div style={{
                    position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 20,
                    background: 'var(--surface-solid)', border: '1px solid var(--surface-border)',
                    borderRadius: 8, boxShadow: 'var(--shadow-lg)', maxHeight: 240, overflowY: 'auto',
                  }}>
                    {canHoLoc.length ? canHoLoc.map((a, idx) => (
                      <div key={a.id} role="option" aria-selected={a.number === form.apartment}
                        onMouseDown={e => { e.preventDefault(); chonCanHo(a); }}
                        onMouseEnter={() => setViTriCanHo(idx)}
                        style={{
                          padding: '0.5rem 0.75rem', cursor: 'pointer', fontSize: '0.8rem',
                          display: 'flex', justifyContent: 'space-between', gap: '0.75rem',
                          background: idx === viTriCanHo ? 'var(--surface-hover)' : 'transparent',
                          borderLeft: `3px solid ${a.number === form.apartment ? 'var(--primary-color)' : 'transparent'}`,
                        }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', flexShrink: 0 }}>{a.number}</span>
                        <span style={{ color: 'var(--text-muted)', textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                          {a.residentName ?? 'chưa có cư dân'}
                        </span>
                      </div>
                    )) : (
                      <div style={{ padding: '0.625rem 0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Không có căn nào khớp “{tuKhoaCanHo.trim()}”
                      </div>
                    )}
                  </div>
                )}

                {canHoDangChon && !moCanHo && (
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    {canHoDangChon.residentName ?? 'Chưa có cư dân'}
                  </div>
                )}
              </div>
            )}
          </div>

          {[
            { k: 'month', l: 'Tháng (MM/YYYY)', p: '10/2023', r: true, disabled: isEdit },
            { k: 'dueDate', l: 'Hạn thanh toán', type: 'date', r: true, disabled: !canEditFull },
          ].map(f => (
            <div key={f.k} className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">{f.l} {f.r && <span style={{ color: 'var(--danger-color)' }}>*</span>}</label>
              <input className="form-input" type={f.type || 'text'} placeholder={f.p} value={(form as any)[f.k]} onChange={e => set(f.k, e.target.value)}
                required={!!f.r} disabled={f.disabled} style={f.disabled ? { opacity: 0.5 } : undefined} />
            </div>
          ))}

          {/* Chi tiết khoản phí */}
          <div style={{ gridColumn: '1 / -1', fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--surface-border)', paddingBottom: '0.5rem', marginTop: '0.5rem' }}>
            Chi tiết các khoản phí (nghìn VNĐ){!canEditFull && ' — chỉ sửa được khi hóa đơn còn "Chưa thanh toán"'}
          </div>

          <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
            {dongPhi.map((d, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 160px 36px', gap: '0.625rem', alignItems: 'end' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  {idx === 0 && <label className="form-label">Loại phí <span style={{ color: 'var(--danger-color)' }}>*</span></label>}
                  <select className="form-input" value={d.feeTypeCode} required disabled={!canEditFull}
                    onChange={e => suaDong(idx, { feeTypeCode: e.target.value })}
                    style={!canEditFull ? { opacity: 0.5 } : undefined}>
                    {MA_LOAI_PHI.map(ma => <option key={ma} value={ma}>{TEN_LOAI_PHI[ma]}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  {idx === 0 && <label className="form-label">Số tiền</label>}
                  {coChiSo(d) ? (
                    <input className="form-input" type="text" readOnly tabIndex={-1}
                      title="Tự tính từ chỉ số × đơn giá"
                      value={(() => {
                        const t = tienTheoChiSo(d, giaMacDinh(d.feeTypeCode));
                        return t == null ? '—' : (t / 1000).toLocaleString('vi-VN');
                      })()}
                      style={{ opacity: 0.7 }} />
                  ) : (
                    <input className="form-input" type="number" min="0" placeholder="0" value={d.amount}
                      onChange={e => suaDong(idx, { amount: Number(e.target.value) })}
                      disabled={!canEditFull} style={!canEditFull ? { opacity: 0.5 } : undefined} />
                  )}
                </div>
                <button type="button" className="btn-icon" aria-label="Xóa khoản phí"
                  onClick={() => xoaDong(idx)} disabled={!canEditFull || dongPhi.length === 1}
                  style={{ height: 38, opacity: !canEditFull || dongPhi.length === 1 ? 0.4 : 1 }}>
                  <Trash2 className="w-4 h-4" />
                </button>
                {LOAI_PHI_CHI_SO.includes(d.feeTypeCode) && (
                  <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.625rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.75rem' }}>Chỉ số cũ</label>
                      <input className="form-input" type="number" min="0" max="99999999" step="0.01" value={d.chiSoCu ?? ''}
                        onChange={e => suaDong(idx, { chiSoCu: soHoacTrong(e.target.value) })}
                        disabled={!canEditFull} style={!canEditFull ? { opacity: 0.5 } : undefined} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.75rem' }}>Chỉ số mới</label>
                      <input className="form-input" type="number" min="0" max="99999999" step="0.01" value={d.chiSoMoi ?? ''}
                        onChange={e => suaDong(idx, { chiSoMoi: soHoacTrong(e.target.value) })}
                        disabled={!canEditFull} style={!canEditFull ? { opacity: 0.5 } : undefined} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.75rem' }}>Đơn giá (đ/{donVi(d.feeTypeCode)})</label>
                      <input className="form-input" type="number" min="1" max="10000000" step="1" value={d.donGia ?? ''}
                        placeholder={giaMacDinh(d.feeTypeCode) > 0 ? String(giaMacDinh(d.feeTypeCode)) : 'Nhập đơn giá'}
                        onChange={e => suaDong(idx, { donGia: soHoacTrong(e.target.value) })}
                        disabled={!canEditFull} style={!canEditFull ? { opacity: 0.5 } : undefined} />
                    </div>
                    {coChiSo(d) && d.chiSoCu != null && d.chiSoMoi != null && (
                      <div style={{ gridColumn: '1 / -1', fontSize: '0.75rem', color: d.chiSoMoi < d.chiSoCu ? 'var(--danger-color)' : 'var(--text-muted)' }}>
                        {d.chiSoMoi < d.chiSoCu
                          ? 'Chỉ số mới nhỏ hơn chỉ số cũ'
                          : `${(d.chiSoMoi - d.chiSoCu).toLocaleString('vi-VN')} ${donVi(d.feeTypeCode)} × ${(d.donGia ?? giaMacDinh(d.feeTypeCode)).toLocaleString('vi-VN')} đ — số tiền do hệ thống tính khi lưu`}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            <button type="button" className="btn btn-secondary" onClick={themDong} disabled={!canEditFull}
              style={{ alignSelf: 'flex-start', padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
              <Plus className="w-3.5 h-3.5" /> Thêm khoản phí
            </button>
          </div>

          {/* Ghi chú */}
          <div className="form-group" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
            <label className="form-label">Ghi chú thêm</label>
            <input className="form-input" type="text" placeholder="Nhập ghi chú cho hóa đơn này..." value={form.note} onChange={e => set('note', e.target.value)} />
          </div>

        </div>

        {loi && <div style={{ padding: '0 1.5rem 1rem' }}><BangLoi loi={loi} /></div>}

        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--surface-border)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Tạo hóa đơn'}</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ─── Cancel Confirm ─── */
/** Backend không có endpoint xóa hóa đơn — "hủy" (PATCH status=CANCELLED) là hành động
 *  thay thế duy nhất. */
/**
 * Tạo hàng loạt. Bộ lọc tòa/tầng/trạng thái được áp ở ĐÂY chứ không gửi xuống backend:
 * bản đọc cục bộ `apartment_read` ở billing không có cột `floor`, còn ở đây ta đã có
 * danh mục căn hộ đầy đủ từ residence. Khung xem trước vì thế chính là danh sách mã căn
 * được gửi đi — không thể lệch giữa cái nhìn thấy và cái xảy ra.
 */
function BulkGenerateModal({ daCo, onClose, onDone }: {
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
    if (!m) return new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];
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

  const oLoc = (nhan: string, gt: string, dat: (v: string) => void, muc: { v: string; t: string }[]) => (
    <div className="form-group" style={{ marginBottom: 0 }}>
      <label className="form-label">{nhan}</label>
      <select className="form-input" value={gt} onChange={e => dat(e.target.value)}>{muc.map(m => <option key={m.v} value={m.v}>{m.t}</option>)}</select>
    </div>
  );

  return (
    <Modal title="Tạo hóa đơn hàng loạt" onClose={onClose} width={640}>
      <div style={{ display: 'grid', gap: '0.875rem' }}>
        {napLoi ? <BangLoi loi={napLoi} /> : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Kỳ (MM/YYYY) <span style={{ color: 'var(--danger-color)' }}>*</span></label>
                <input className="form-input" value={month} placeholder="10/2026"
                  onChange={e => { setMonth(e.target.value); if (!hanTuSua) setDueDate(hanTheoKy(e.target.value)); }} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Hạn thanh toán <span style={{ color: 'var(--danger-color)' }}>*</span></label>
                <input className="form-input" type="date" value={dueDate}
                  onChange={e => { setDueDate(e.target.value); setHanTuSua(true); }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.875rem' }}>
              {oLoc('Tòa', toa, setToa, [{ v: '', t: 'Tất cả' }, ...dsToa.map(b => ({ v: b, t: b }))])}
              {oLoc('Tầng', tang, setTang, [{ v: '', t: 'Tất cả' }, ...dsTang.map(f => ({ v: String(f), t: `Tầng ${f}` }))])}
              {oLoc('Trạng thái', trangThai, setTrangThai, [
                { v: 'OCCUPIED', t: 'Đang ở' }, { v: 'VACANT', t: 'Trống' },
                { v: 'MAINTENANCE', t: 'Bảo trì' }, { v: '', t: 'Tất cả' }])}
            </div>

            <div style={{ border: '1px solid var(--surface-border)', borderRadius: 8, overflow: 'hidden' }}>
              <div style={{ padding: '0.5rem 0.75rem', background: 'var(--surface-hover)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                <span>{canHo.length ? `Sẽ tạo ${seTao.length} hóa đơn` : 'Đang tải danh mục…'}</span>
                {!!seTao.length && <span style={{ color: 'var(--text-secondary)' }}>{tong.toLocaleString('vi-VN')} đ</span>}
              </div>
              <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                {seTao.map(a => (
                  <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', padding: '0.375rem 0.75rem', fontSize: '0.78rem', borderTop: '1px solid var(--surface-border)' }}>
                    <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{a.number}</span>
                    <span style={{ color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, textAlign: 'left', paddingLeft: '0.75rem' }}>{a.residentName ?? 'chưa có cư dân'}</span>
                    <span style={{ whiteSpace: 'nowrap' }}>{(a.monthlyFee * 1000).toLocaleString('vi-VN')} đ</span>
                  </div>
                ))}
                {canHo.length > 0 && seTao.length === 0 && (
                  <div style={{ padding: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>Không có căn nào để tạo với bộ lọc này.</div>
                )}
              </div>
              {(boQuaDaCo.length > 0 || boQuaKhongPhi.length > 0) && (
                <div style={{ padding: '0.5rem 0.75rem', borderTop: '1px solid var(--surface-border)', fontSize: '0.73rem', color: 'var(--text-muted)', display: 'grid', gap: '0.2rem' }}>
                  {boQuaDaCo.length > 0 && <span>Bỏ qua {boQuaDaCo.length} căn đã có hóa đơn kỳ {month}: {boQuaDaCo.map(a => a.number).join(', ')}</span>}
                  {boQuaKhongPhi.length > 0 && <span>Bỏ qua {boQuaKhongPhi.length} căn chưa đặt phí quản lý: {boQuaKhongPhi.map(a => a.number).join(', ')}</span>}
                </div>
              )}
            </div>

            {loi && <BangLoi loi={loi} />}
          </>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.625rem', marginTop: '1.25rem' }}>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
        <button type="button" className="btn btn-primary" onClick={chay} disabled={dangChay || !seTao.length}>
          {dangChay ? <><Loader2 className="w-4 h-4 spin" /> Đang tạo…</> : <><Save className="w-4 h-4" /> Tạo {seTao.length} hóa đơn</>}
        </button>
      </div>
    </Modal>
  );
}

function CancelModal({ inv, onClose, onConfirm }: { inv: Invoice; onClose: () => void; onConfirm: (i: Invoice) => void }) {
  const [canceling, setCanceling] = useState(false);
  const [loi, setLoi] = useState('');
  const handle = async () => {
    setCanceling(true);
    setLoi('');
    try {
      const updated = await invoicesApi.cancel(inv.id);
      onConfirm(updated);
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));
    } finally { setCanceling(false); }
  };
  return (
    <Modal title="Xác nhận hủy hóa đơn" onClose={onClose} width={420}>
      <div style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 44, height: 44, borderRadius: 'var(--radius-md)', background: 'var(--danger-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--danger-color)', flexShrink: 0 }}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p style={{ fontWeight: 500, marginBottom: '0.375rem' }}>Hủy hóa đơn căn hộ <b style={{ color: 'var(--danger-color)' }}>"{inv.apartment}"</b>?</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Kỳ {formatPeriod(inv.period)}. Hành động này không thể hoàn tác.</p>
          </div>
        </div>
        {loi && <div style={{ marginBottom: '1.25rem' }}><BangLoi loi={loi} /></div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={onClose}>Đóng</button>
          <button className="btn" style={{ background: 'var(--danger-color)', color: 'white' }} onClick={handle} disabled={canceling}>
            {canceling ? <><RefreshCw className="w-4 h-4 spin" /> Đang hủy...</> : <><Ban className="w-4 h-4" /> Xác nhận hủy</>}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ─── Main Page ─── */
export function BillingManagementPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'cancel' | 'bulk' | null>(null);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const { toast, showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const [loiTrang, setLoiTrang] = useState('');
  const [acting, setActing] = useState<'momo' | 'manual' | null>(null);
  const [actionErr, setActionErr] = useState('');

  // Dùng dạng hàm của setSelected để `load` không phụ thuộc `selected`. Nếu để
  // [selected] thì mỗi lần bấm chọn hóa đơn sẽ tạo `load` mới, kéo theo useEffect chạy
  // lại và fetch lại toàn bộ danh sách (nháy skeleton, và fetch 2 lần lúc mount).
  // Sau khi tải lại, đồng bộ `selected` theo id để phản ánh trạng thái mới nhất (vd
  // sau khi ghi nhận thanh toán) thay vì giữ bản cũ.
  const load = useCallback(async () => {
    setLoading(true);
    setLoiTrang('');
    try {
      const data = await invoicesApi.list();
      setInvoices(data);
      setSelected(prev => (prev ? data.find(x => x.id === prev.id) ?? null : data[0] ?? null));
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = invoices.filter(i =>
    (i.apartment.toLowerCase().includes(search.toLowerCase()) || i.code.toLowerCase().includes(search.toLowerCase())) &&
    (statusFilter ? displayStatus(i) === statusFilter : true)
  );

  /** Cập nhật một hóa đơn tại chỗ (từ create/edit/cancel) mà không cần tải lại cả danh sách. */
  const applyUpdated = (i: Invoice) => {
    setInvoices(prev => {
      const idx = prev.findIndex(x => x.id === i.id);
      return idx >= 0 ? prev.map(x => x.id === i.id ? i : x) : [i, ...prev];
    });
    setSelected(prev => (prev?.id === i.id || !prev) ? i : prev);
  };

  const handleSave = (i: Invoice) => {
    applyUpdated(i);
    showToast(modal === 'edit' ? 'Đã cập nhật hóa đơn.' : 'Đã tạo hóa đơn mới.');
  };

  const handleBulkDone = async (r: GenerateResult) => {
    // Bao ro tung ly do bo qua thay vi mot con so gop — nguoi dung can biet vi sao
    // chon 20 can ma chi ra 12 hoa don.
    const bo: string[] = [];
    if (r.alreadyInvoiced) bo.push(`${r.alreadyInvoiced} căn đã có hóa đơn kỳ này`);
    if (r.noFee) bo.push(`${r.noFee} căn chưa đặt phí quản lý`);
    if (r.notFound) bo.push(`${r.notFound} mã căn không có trong danh mục`);
    showToast(`Đã tạo ${r.created} hóa đơn${bo.length ? ` — bỏ qua ${bo.join(', ')}` : ''}.`);
    await load();
  };

  const handleCancelled = (i: Invoice) => {
    applyUpdated(i);
    showToast('Đã hủy hóa đơn.');
  };

  /**
   * PROCESSING nghĩa là ĐANG có một đơn MoMo còn sống cho hóa đơn này. Mời "Thanh toán MoMo"
   * lên trên nó nay là 409 (`PaymentService.datChoDon` nhường lại đơn cũ thay vì mở đơn thứ
   * hai), còn "Ghi nhận đã thu" thì chạy được nhưng vô hiệu hóa đơn MoMo mà cư dân đang mở
   * dở — chỉ nên làm khi đã biết chắc, không phải bằng một nút bày sẵn.
   *
   * PAID/CANCELLED thì backend chặn hẳn (`PaymentService.khongConThuDuoc`).
   */
  const coTheThanhToan = (i: Invoice) =>
    i.status !== 'PAID' && i.status !== 'CANCELLED' && i.status !== 'PROCESSING';

  /**
   * Hủy thì KHÁC: backend cho hủy cả hóa đơn đang PROCESSING (`InvoiceService.update` chỉ chặn
   * PAID/CANCELLED), và chính đó là việc cần làm khi một đơn MoMo treo — lệnh hủy vô hiệu luôn
   * đơn đang chờ trong cùng transaction. Gộp nút này vào `coTheThanhToan` là lấy mất đường
   * thoát duy nhất của một hóa đơn kẹt ở PROCESSING.
   */
  const coTheHuy = (i: Invoice) => i.status !== 'PAID' && i.status !== 'CANCELLED';

  const payMoMo = async () => {
    if (!selected) return;
    setActing('momo'); setActionErr('');
    try {
      const { payUrl } = await invoicesApi.payMoMo(selected.id);
      window.location.href = payUrl;
    } catch (err) {
      setActionErr(doiLoi(err));
      setActing(null);
    }
  };

  const recordManual = async () => {
    if (!selected) return;
    setActing('manual'); setActionErr('');
    try {
      await invoicesApi.recordManual(selected.id, selected.total);
      showToast('Đã ghi nhận thanh toán.');
      await load();
    } catch (err) {
      setActionErr(doiLoi(err));
    } finally {
      setActing(null);
    }
  };

  const totalRevenue = invoices.filter(i => i.status === 'PAID').reduce((sum, i) => sum + i.total, 0);
  const totalPending = invoices
    .filter(i => CON_NO.includes(displayStatus(i)))
    .reduce((sum, i) => sum + i.total, 0);

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', height: 'calc(100vh - 4rem)', minHeight: 600 }}>
      {toast && (
        <div className="fade-in" style={{ position: 'fixed', bottom: '2rem', right: '2rem', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {modal === 'create' && <InvoiceFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <InvoiceFormModal inv={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'cancel' && selected && <CancelModal inv={selected} onClose={() => setModal(null)} onConfirm={handleCancelled} />}
      {modal === 'bulk' && <BulkGenerateModal daCo={invoices} onClose={() => setModal(null)} onDone={handleBulkDone} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', flexShrink: 0 }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Quản lý phí & hóa đơn</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Theo dõi các khoản thu phí dịch vụ chung cư hàng tháng</p>
        </div>
        <div style={{ display: 'flex', gap: '0.625rem' }}>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={handleRefresh}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới
          </button>
          <button className="btn btn-secondary" style={{ padding: '0.5rem 0.875rem', fontSize: '0.825rem' }} onClick={() => setModal('bulk')}>
            <Layers className="w-4 h-4" /> Tạo hàng loạt
          </button>
          <button className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.825rem' }} onClick={() => setModal('create')}>
            <Plus className="w-4 h-4" /> Tạo hóa đơn
          </button>
        </div>
      </div>

      {loiTrang && (
        <div className="fade-in" style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', fontSize: '0.85rem', flexShrink: 0 }}>
          <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{loiTrang}</span>
          <button className="btn-icon" onClick={() => setLoiTrang('')} aria-label="Đóng"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', flexShrink: 0 }}>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(16,185,129,0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.25rem' }}>Đã thu (PAID)</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981' }}>{totalRevenue.toLocaleString()}k</div>
          </div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(245,158,11,0.1)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.25rem' }}>Chưa thu</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f59e0b' }}>{totalPending.toLocaleString()}k</div>
          </div>
        </div>
        <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--primary-light)', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Receipt className="w-6 h-6" />
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.25rem' }}>Tổng hóa đơn</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary-color)' }}>{invoices.length}</div>
          </div>
        </div>
      </div>

      {/* Split View */}
      <div style={{ display: 'flex', gap: '1.25rem', flex: 1, minHeight: 0 }}>

        {/* Left: Invoice List */}
        <div style={{ width: 400, flexShrink: 0, background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* List Header/Filters */}
          <div style={{ padding: '1rem', borderBottom: '1px solid var(--surface-border)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ position: 'relative' }}>
              <Search className="w-4 h-4" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
              <input type="text" className="form-input" placeholder="Tìm căn hộ, mã HĐ..." value={search} onChange={e => setSearch(e.target.value)}
                style={{ paddingLeft: '2.25rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', fontSize: '0.825rem' }} />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {[{ v: '', l: 'Tất cả' }, { v: 'PAID', l: 'Đã thu' }, { v: 'UNPAID', l: 'Chưa thu' }, { v: 'PROCESSING', l: 'Đang xử lý' }, { v: 'OVERDUE', l: 'Quá hạn' }, { v: 'CANCELLED', l: 'Đã hủy' }].map(s => (
                <button key={s.v} onClick={() => setStatusFilter(s.v)} style={{ flex: '1 1 auto', padding: '0.375rem 0', borderRadius: 'var(--radius-sm)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', border: `1px solid ${statusFilter === s.v ? 'var(--primary-color)' : 'var(--surface-border)'}`, background: statusFilter === s.v ? 'var(--primary-light)' : 'transparent', color: statusFilter === s.v ? 'var(--primary-color)' : 'var(--text-secondary)', transition: 'all 0.15s' }}>
                  {s.l}
                </button>
              ))}
            </div>
          </div>

          {/* List Items */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {loading ? (
              <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div className="skeleton skeleton-text" style={{ width: '100%', height: 60 }} />
                <div className="skeleton skeleton-text" style={{ width: '100%', height: 60 }} />
                <div className="skeleton skeleton-text" style={{ width: '100%', height: 60 }} />
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>Không có hóa đơn nào phù hợp.</div>
            ) : (
              filtered.map(inv => {
                const isSelected = selected?.id === inv.id;
                const stat = STATUS_CFG[displayStatus(inv)];
                return (
                  <div key={inv.id} onClick={() => setSelected(inv)} style={{
                    padding: '1rem', borderBottom: '1px solid var(--surface-border)', cursor: 'pointer',
                    background: isSelected ? 'var(--primary-light)' : 'transparent',
                    borderLeft: `3px solid ${isSelected ? 'var(--primary-color)' : 'transparent'}`,
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { if(!isSelected) (e.currentTarget as HTMLElement).style.background = 'var(--surface-border)'; }}
                  onMouseLeave={e => { if(!isSelected) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <div style={{ fontWeight: 700, color: isSelected ? 'var(--primary-color)' : 'var(--text-primary)' }}>Căn hộ {inv.apartment}</div>
                      <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{inv.total.toLocaleString()}k</div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Tháng {formatPeriod(inv.period)}</div>
                        <div style={{ fontSize: '0.7rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>{inv.code}</div>
                      </div>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: stat.color, background: stat.bg, padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                        {stat.label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Receipt Detail View */}
        <div style={{ flex: 1, background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {selected ? (
            <div className="fade-in" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              {/* Receipt Header Actions */}
              <div style={{ padding: '1rem 1.5rem', borderBottom: '1px dashed var(--surface-border)', display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '0.5rem', background: 'var(--surface-color)' }}>
                {selected.status === 'UNPAID' && (
                  <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={() => setModal('edit')}><Edit className="w-3.5 h-3.5" /> Sửa hóa đơn</button>
                )}
                {selected.status === 'PROCESSING' && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginRight: 'auto', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    <Loader2 className="w-3.5 h-3.5 spin" /> Đang có một đơn MoMo còn hiệu lực cho hóa đơn này.
                  </span>
                )}
                {coTheThanhToan(selected) && (
                  <>
                    <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={recordManual} disabled={acting !== null}>
                      {acting === 'manual' ? <RefreshCw className="w-3.5 h-3.5 spin" /> : <Banknote className="w-3.5 h-3.5" />} Ghi nhận đã thu
                    </button>
                    <button className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }} onClick={payMoMo} disabled={acting !== null}>
                      {acting === 'momo' ? <RefreshCw className="w-3.5 h-3.5 spin" /> : <Smartphone className="w-3.5 h-3.5" />} Thanh toán MoMo
                    </button>
                  </>
                )}
                {coTheHuy(selected) && (
                  <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', color: 'var(--danger-color)', borderColor: 'var(--danger-light)', background: 'var(--danger-light)' }} onClick={() => setModal('cancel')}><Ban className="w-3.5 h-3.5" /> Hủy hóa đơn</button>
                )}
              </div>

              {actionErr && <div style={{ padding: '0.75rem 1.5rem 0' }}><BangLoi loi={actionErr} /></div>}

              {/* Receipt Content - Styled like a real paper receipt */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '2rem', display: 'flex', justifyContent: 'center' }}>
                <div style={{ width: '100%', maxWidth: 480, boxSizing: 'border-box', background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', boxShadow: '0 8px 32px rgba(0,0,0,0.05)', borderRadius: '8px', padding: '2rem', position: 'relative' }}>

                  {/* Decorative zig-zag bottom could be done with CSS, but keep simple here */}
                  <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                    <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--primary-color)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                      <Receipt className="w-6 h-6" />
                    </div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '2px', margin: '0 0 0.5rem 0' }}>Hóa đơn dịch vụ</h2>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Tháng {formatPeriod(selected.period)}</div>
                  </div>

                  <div style={{ borderTop: '1px dashed var(--surface-border)', borderBottom: '1px dashed var(--surface-border)', padding: '1.5rem 0', marginBottom: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Căn hộ</div>
                      <div style={{ fontWeight: 700 }}>{selected.apartment}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>Mã hóa đơn</div>
                      <div style={{ fontWeight: 700, fontFamily: 'monospace', wordBreak: 'break-all' }}>{selected.code}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem', marginBottom: '0.2rem' }}>Hạn thanh toán</div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--danger-color)' }}>{selected.dueDate}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--surface-border)', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      <span>Khoản mục</span>
                      <span>Thành tiền</span>
                    </div>
                    {selected.items.map((item, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px dashed var(--surface-border)', fontSize: '0.875rem' }}>
                        <span>{item.name}</span>
                        <span style={{ fontWeight: 600 }}>{Number(item.amount).toLocaleString()}k</span>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                    <div style={{ fontSize: '1rem', fontWeight: 700, textTransform: 'uppercase' }}>Tổng cộng</div>
                    <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--primary-color)', lineHeight: 1 }}>{Number(selected.total).toLocaleString()}k</div>
                  </div>

                  {selected.note && (
                    <div style={{ marginBottom: '2rem', padding: '0.75rem', background: 'var(--surface-color)', borderRadius: '4px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      <strong>Ghi chú:</strong> {selected.note}
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: STATUS_CFG[displayStatus(selected)].bg, color: STATUS_CFG[displayStatus(selected)].color, borderRadius: '8px', border: `1px solid ${STATUS_CFG[displayStatus(selected)].color}44`, gap: '0.5rem', marginBottom: selected.note ? 0 : '0.5rem' }}>
                    {(() => { const Icon = STATUS_CFG[displayStatus(selected)].icon; return <Icon className="w-5 h-5" />; })()}
                    <span style={{ fontWeight: 700, fontSize: '1rem' }}>{STATUS_CFG[displayStatus(selected)].label}</span>
                    {selected.paidDate && <span style={{ fontSize: '0.875rem', opacity: 0.8, marginLeft: '0.5rem' }}>({selected.paidDate})</span>}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', background: 'var(--surface-color)' }}>
              <Receipt className="w-16 h-16" style={{ opacity: 0.2, marginBottom: '1rem' }} />
              <div style={{ fontSize: '1.125rem', fontWeight: 600 }}>Chọn một hóa đơn để xem chi tiết</div>
              <div style={{ fontSize: '0.875rem', opacity: 0.8 }}>Thông tin chi tiết hóa đơn sẽ hiển thị tại đây</div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
