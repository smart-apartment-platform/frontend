import { Ban, CheckSquare, Clock, Loader2, XSquare } from 'lucide-react';
import type { Invoice } from '../api/invoices';
import { ApiError } from '../api/client';
import type { Tone } from '../components/ui';
import { ngayDiaPhuong } from '../utils/ngay';

/* Phần dùng chung giữa BillingManagementPage và các modal/khối con của nó. */

/**
 * NĂM trạng thái, đúng bằng những gì backend lưu: UNPAID, PROCESSING, PAID, OVERDUE,
 * CANCELLED. Comment cũ ở đây ghi "backend chỉ lưu UNPAID/PAID/CANCELLED — không có OVERDUE";
 * cả hai vế đều sai từ khi Task 5 thêm `QuaHanJob` (ghi OVERDUE thật vào cột status) và Task 6
 * thêm PROCESSING (`PaymentService.datChoDon`).
 *
 * Thiếu PROCESSING trong bảng này thì một hóa đơn đang thanh toán dở hiện thành "Chưa thanh
 * toán" — và màn hình mời ghi nhận tiền mặt / trả MoMo lên trên nó (cái sau nay là 409).
 */
export const STATUS_CFG = {
  PAID: { label: 'Đã thanh toán', tone: 'success', icon: CheckSquare },
  UNPAID: { label: 'Chưa thanh toán', tone: 'warning', icon: Clock },
  PROCESSING: { label: 'Đang xử lý', tone: 'primary', icon: Loader2 },
  OVERDUE: { label: 'Quá hạn', tone: 'danger', icon: XSquare },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral', icon: Ban },
} as const satisfies Record<string, { label: string; tone: Tone; icon: unknown }>;

export type DisplayStatus = keyof typeof STATUS_CFG;

/** Hóa đơn còn nợ: dùng chung cho ô "Chưa thu" của bảng điều khiển. PROCESSING và OVERDUE
 *  cũng là tiền chưa về — đếm mỗi UNPAID là báo thiếu đúng những hóa đơn đang có vấn đề. */
export const CON_NO: DisplayStatus[] = ['UNPAID', 'PROCESSING', 'OVERDUE'];

const todayISO = () => ngayDiaPhuong();

/** Suy ra "Quá hạn" cho hóa đơn còn UNPAID mà đã quá hạn thanh toán — `QuaHanJob` chạy theo
 *  lịch nên có một khoảng backend chưa kịp ghi OVERDUE. Các trạng thái khác giữ nguyên. */
export function displayStatus(inv: Invoice): DisplayStatus {
  if (inv.status === 'UNPAID' && inv.dueDate < todayISO()) return 'OVERDUE';
  return (inv.status in STATUS_CFG ? inv.status : 'UNPAID') as DisplayStatus;
}

/** "2026-08" -> "08/2026". */
export function formatPeriod(period: string): string {
  const [y, m] = period.split('-');
  return `${m}/${y}`;
}

/** "08/2026" -> "2026-08" — ngược lại với `formatPeriod`, dùng khi gửi lên backend. */
export function monthToPeriod(mmYyyy: string): string {
  const [m, y] = mmYyyy.split('/');
  return `${y}-${m}`;
}

/**
 * Tháng hiện tại dạng "08/2026" — khớp với label "Tháng (MM/YYYY)", placeholder và dữ
 * liệu mẫu. Không dùng toLocaleDateString('vi-VN') vì nó trả "tháng 08, 2026", khiến
 * chỗ hiển thị "Tháng {formatPeriod(inv.period)}" đọc thành "Tháng tháng 08, 2026".
 */
export const currentMonth = () => {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

/** Lấy câu giải thích của backend (RFC 7807), kèm chi tiết từng trường nếu có. */
export function doiLoi(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Không kết nối được máy chủ.';
  const theoTruong = (err as ApiError & { errors?: Record<string, string> }).errors;
  if (theoTruong) return Object.entries(theoTruong).map(([k, v]) => `${k}: ${v}`).join(' · ');
  return err.detail;
}
