import { apiFetch } from './client';
import type { Trang } from './trang';

/**
 * API cư dân xem/trả khoản phí của CĂN HỘ CỦA CHÍNH MÌNH — khác hẳn `api/invoices.ts`
 * (màn quản trị cả tòa nhà). Backend: `CuDanBillingController` (tiền tố `/toi` cố ý nằm
 * trong đường dẫn, xem javadoc controller đó).
 */

export interface DongKhoanPhi {
  id: string;
  name: string;
  amount: number;
  feeTypeCode: string;
}

export type TrangThaiHoaDon = 'UNPAID' | 'PROCESSING' | 'PAID' | 'OVERDUE' | 'CANCELLED';

export interface HoaDon {
  id: string;
  code: string;
  apartmentCode: string;
  period: string;
  status: TrangThaiHoaDon;
  issueDate: string;
  dueDate: string;
  totalAmount: number; // VND đầy đủ — KHÔNG nhân/chia 1000 như invoices.ts của admin
  note: string | null;
  items: DongKhoanPhi[];
}

export interface HoaDonCuaToi {
  apartmentCode: string;
  tongConNo: number;
  trang: Trang<HoaDon>;
}

export interface GiaoDich {
  id: string;
  invoiceId: string;
  invoiceCode: string | null;
  amount: number;
  method: 'MANUAL' | 'MOMO';
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED';
  orderId: string | null;
  providerTxnId: string | null;
  paidAt: string | null;
  createdAt: string;
}

export const TEN_LOAI_PHI: Record<string, string> = {
  MANAGEMENT: 'Phí quản lý',
  PARKING: 'Phí gửi xe',
  ELECTRIC: 'Phí điện',
  WATER: 'Phí nước',
  SERVICE: 'Phí dịch vụ',
  OTHER: 'Phí khác',
};

/**
 * Idempotency-Key phải ổn định theo HÓA ĐƠN, không sinh mới mỗi lần bấm nút "Thanh toán
 * MoMo". Sinh mới mỗi lần bấm là một khóa lạ với backend — backend coi là một yêu cầu MỚI
 * — và cả lớp phòng thủ Idempotency-Key (spec §5 lớp 3) thành vô nghĩa: bấm nhầm hai lần
 * (hoặc double-click, hoặc F5 rồi bấm lại) sẽ tạo hai đơn MoMo cho cùng một hóa đơn.
 *
 * Giữ trong `sessionStorage` tới khi thanh toán xong — `BillingReturnPage` dọn sau khi
 * MoMo trả kết quả về `/billing/return`. `ResidentBillingPage` cũng dọn sớm hơn khi biết
 * chắc backend CHƯA commit gì (lỗi khác 409 — xem xử lý ở đó), để lần bấm lại không kẹt
 * vĩnh viễn ở một khóa đã "chết".
 */
function khoaIdempotency(invoiceId: string): string {
  const k = `srp.idem.${invoiceId}`;
  let v = sessionStorage.getItem(k);
  if (!v) {
    v = crypto.randomUUID();
    sessionStorage.setItem(k, v);
  }
  return v;
}

export function xoaKhoaIdempotency(invoiceId: string) {
  sessionStorage.removeItem(`srp.idem.${invoiceId}`);
}

export const phiCuaToiApi = {
  danhSach: (params: { period?: string; status?: string; page?: number; size?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.period) q.set('period', params.period);
    if (params.status) q.set('status', params.status);
    if (params.page != null) q.set('page', String(params.page));
    if (params.size != null) q.set('size', String(params.size));
    const qs = q.toString();
    return apiFetch<HoaDonCuaToi>(`/billing/invoices/toi${qs ? `?${qs}` : ''}`);
  },

  chiTiet: (id: string) => apiFetch<HoaDon>(`/billing/invoices/toi/${id}`),

  /** Idempotency-Key bắt buộc ở tầng backend — thiếu là 400. */
  traMoMo: (id: string) =>
    apiFetch<{ payUrl: string }>(`/billing/invoices/toi/${id}/pay/momo`, {
      method: 'POST',
      headers: { 'Idempotency-Key': khoaIdempotency(id) },
    }),

  lichSu: (page = 0, size = 50) =>
    apiFetch<Trang<GiaoDich>>(`/billing/payments/toi?page=${page}&size=${size}`),
};
