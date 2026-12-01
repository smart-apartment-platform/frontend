import { forwardRef } from 'react';
import { Ban, Banknote, Edit, FileDown, Loader2, Receipt, RefreshCw, Smartphone } from 'lucide-react';
import type { Invoice } from '../api/invoices';
import { Alert, EmptyState } from '../components/ui';
import { STATUS_CFG, displayStatus, formatPeriod } from './billingShared';
import { ngayGioDiaPhuong } from '../utils/ngay';

type Props = {
  inv: Invoice | null;
  acting: 'momo' | 'manual' | 'cancel' | null;
  actionErr: string;
  canPay: boolean;
  canCancel: boolean;
  onEdit: () => void;
  onRecordManual: () => void;
  onPayMoMo: () => void;
  onCancel: () => void;
  downloadingPdf: boolean;
  onDownloadPdf: () => void;
};

/** Khung bên phải trang hóa đơn: nút thao tác + "tờ hóa đơn" của hóa đơn đang chọn. */
export const BillingInvoiceDetail = forwardRef<HTMLElement, Props>(function BillingInvoiceDetail(
  { inv, acting, actionErr, canPay, canCancel, onEdit, onRecordManual, onPayMoMo, onCancel, downloadingPdf, onDownloadPdf }, ref,
) {
  if (!inv) {
    return (
      <section ref={ref} className="panel invoice-detail">
        <EmptyState icon={<Receipt className="w-6 h-6" />} title="Chọn một hóa đơn để xem chi tiết"
          description="Thông tin chi tiết hóa đơn sẽ hiển thị tại đây." />
      </section>
    );
  }

  const st = STATUS_CFG[displayStatus(inv)];
  const StatusIcon = st.icon;

  return (
    <section ref={ref} className="panel invoice-detail fade-in" aria-label={`Chi tiết hóa đơn ${inv.code}`}>
      <div className="invoice-detail-actions">
        {inv.status === 'PROCESSING' && (
          <span className="processing-note">
            <Loader2 className="w-3.5 h-3.5 spin" /> Đang có một đơn MoMo còn hiệu lực cho hóa đơn này.
          </span>
        )}
        <button className="btn btn-secondary btn-sm" onClick={onDownloadPdf} disabled={downloadingPdf}>
          {downloadingPdf ? <Loader2 className="w-3.5 h-3.5 spin" /> : <FileDown className="w-3.5 h-3.5" />} Tải PDF
        </button>
        {inv.status === 'UNPAID' && (
          <button className="btn btn-secondary btn-sm" onClick={onEdit}><Edit className="w-3.5 h-3.5" /> Sửa hóa đơn</button>
        )}
        {canPay && (
          <>
            <button className="btn btn-secondary btn-sm" onClick={onRecordManual} disabled={acting !== null}>
              {acting === 'manual' ? <RefreshCw className="w-3.5 h-3.5 spin" /> : <Banknote className="w-3.5 h-3.5" />} Ghi nhận đã thu
            </button>
            <button className="btn btn-primary btn-sm" onClick={onPayMoMo} disabled={acting !== null}>
              {acting === 'momo' ? <RefreshCw className="w-3.5 h-3.5 spin" /> : <Smartphone className="w-3.5 h-3.5" />} Thanh toán MoMo
            </button>
          </>
        )}
        {canCancel && (
          <button className="btn btn-outline-danger btn-sm" onClick={onCancel} disabled={acting !== null}>
            {acting === 'cancel' ? <RefreshCw className="w-3.5 h-3.5 spin" /> : <Ban className="w-3.5 h-3.5" />} Hủy hóa đơn
          </button>
        )}
      </div>

      {actionErr && <div className="panel-body"><Alert tone="danger">{actionErr}</Alert></div>}

      <div className="receipt">
        <div className="receipt-head">
          <div className="receipt-icon"><Receipt className="w-6 h-6" /></div>
          <h2 className="receipt-title">Hóa đơn dịch vụ</h2>
          <div className="text-sm text-muted">Tháng {formatPeriod(inv.period)}</div>
        </div>

        <dl className="receipt-meta m-0">
          <div>
            <dt>Căn hộ</dt>
            <dd>{inv.apartment}</dd>
          </div>
          <div className="end">
            <dt>Mã hóa đơn</dt>
            <dd className="mono">{inv.code}</dd>
            <dt>Hạn thanh toán</dt>
            <dd className="text-danger tabular">{inv.dueDate}</dd>
          </div>
        </dl>

        <div className="receipt-lines">
          <div className="receipt-line head"><span>Khoản mục</span><span>Thành tiền</span></div>
          {inv.items.map((item, idx) => (
            <div key={idx} className="receipt-line">
              <span>
                {item.name}
                {item.chiSoCu != null && item.chiSoMoi != null && (
                  <span className="receipt-sub tabular">
                    Chỉ số {item.chiSoCu.toLocaleString('vi-VN')} → {item.chiSoMoi.toLocaleString('vi-VN')}{item.donGia != null && ` × ${item.donGia.toLocaleString('vi-VN')} đ`}
                  </span>
                )}
              </span>
              <span className="font-semibold tabular">{Number(item.amount).toLocaleString()}k</span>
            </div>
          ))}
        </div>

        <div className="receipt-total">
          <span className="font-bold">TỔNG CỘNG</span>
          <span className="amount tabular">{Number(inv.total).toLocaleString()}k</span>
        </div>

        {inv.note && <div className="receipt-note"><strong>Ghi chú:</strong> {inv.note}</div>}

        <div className={`receipt-status ${st.tone}`} role="status">
          <StatusIcon className="w-5 h-5" />
          <span>{st.label}</span>
          {inv.status === 'PAID' && inv.paidDate && <span className="text-sm font-medium">({ngayGioDiaPhuong(inv.paidDate)})</span>}
          {inv.status !== 'PAID' && inv.daThu > 0 && (
            <span className="text-sm font-medium">· đã thu {(inv.daThu / 1000).toLocaleString()}k, còn nợ {(inv.conNo / 1000).toLocaleString()}k</span>
          )}
        </div>
      </div>
    </section>
  );
});
