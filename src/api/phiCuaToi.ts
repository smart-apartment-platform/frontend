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
 * HẠN của khóa Idempotency-Key, và nó PHẢI ngắn hơn `PaymentService.HAN_DON` (25 phút) —
 * tuổi thọ của chính cái `payUrl` mà backend cache lại dưới khóa này.
 *
 * Đây là chỗ cư dân từng bị nhốt: backend cache `PayResponse` trong `billing.idempotency_key`
 * VĨNH VIỄN (job dọn khóa quá 24 giờ mà spec §5 hứa chưa bao giờ được viết — chỉ có mỗi index
 * `idx_idempotency_created` của nó). Cư dân bỏ dở màn MoMo rồi bấm lại trong cùng tab sau khi
 * đơn hết hạn sẽ short-circuit ở `IdempotencyService` và nhận lại đúng cái `payUrl` đã chết,
 * kèm mã 200 — đường hết hạn của Lớp 2 (`startMoMo` nhịp 0b) vĩnh viễn không với tới được.
 *
 * Sửa ở PHÍA NÀY chứ không phải TTL backend, vì thứ chết là `payUrl` chứ không phải bản ghi
 * khóa: chỉ client đang giữ khóa mới bị nhốt, và một TTL 24 giờ ở backend vẫn để nguyên cửa
 * sổ 25 phút → 24 giờ. Khóa hết hạn ở đây thì lần bấm sau là một khóa MỚI, backend chạy lại
 * `startMoMo`, và nhịp 0 của nó tự lo phần đúng đắn: đơn cũ còn sống thì trả lại payUrl cũ,
 * chết rồi thì đối chiếu với MoMo rồi mở đơn mới. Không có đường nào sinh ra đơn thứ hai.
 *
 * KHÔNG áp cùng cách này cho `srp.idem.manual.*` của luồng admin (`api/invoices.ts`): khóa đó
 * cache một lần GHI TIỀN đã hoàn tất, không phải một URL có hạn. Để nó hết hạn là mở đường
 * ghi nhận thu tiền lần hai.
 */
const HAN_KHOA_MS = 20 * 60 * 1000;

interface KhoaDaLuu { v: string; ts: number }

/**
 * Idempotency-Key phải ổn định theo HÓA ĐƠN, không sinh mới mỗi lần bấm nút "Thanh toán
 * MoMo". Sinh mới mỗi lần bấm là một khóa lạ với backend — backend coi là một yêu cầu MỚI
 * — và cả lớp phòng thủ Idempotency-Key (spec §5 lớp 3) thành vô nghĩa: bấm nhầm hai lần
 * (hoặc double-click, hoặc F5 rồi bấm lại) sẽ tạo hai đơn MoMo cho cùng một hóa đơn.
 *
 * Ổn định TRONG HẠN (xem `HAN_KHOA_MS`), không phải mãi mãi. `BillingReturnPage` dọn khóa
 * khi MoMo đã trả kết quả về; `ResidentBillingPage` dọn sớm hơn khi biết chắc backend CHƯA
 * commit gì (lỗi khác 409 — xem xử lý ở đó).
 */
function khoaIdempotency(invoiceId: string): string {
  const k = `srp.idem.${invoiceId}`;
  const daLuu = sessionStorage.getItem(k);
  if (daLuu) {
    try {
      const { v, ts } = JSON.parse(daLuu) as KhoaDaLuu;
      if (typeof v === 'string' && Date.now() - ts < HAN_KHOA_MS) return v;
    } catch {
      // Khóa của phiên trước lưu ở định dạng chuỗi trần: coi như hết hạn, cấp khóa mới.
    }
  }
  const v = crypto.randomUUID();
  sessionStorage.setItem(k, JSON.stringify({ v, ts: Date.now() } satisfies KhoaDaLuu));
  return v;
}

export function xoaKhoaIdempotency(invoiceId: string) {
  sessionStorage.removeItem(`srp.idem.${invoiceId}`);
}

/**
 * Hóa đơn vừa được đẩy sang MoMo. `/billing/return` chỉ nhận được `orderId` và
 * `PaymentResponse` của `confirm()` không mang `invoiceId`, nên không có cách nào khác để
 * biết PHẢI dọn khóa nào — trước đây trang đó dọn `srp.idem.*` của MỌI hóa đơn, phá cả khóa
 * đang dùng dở của một hóa đơn khác trong cùng tab.
 *
 * Tên KHÔNG mang tiền tố `srp.idem.` để không lọt vào bất kỳ vòng dọn nào theo tiền tố đó.
 */
const KHOA_DANG_TRA = 'srp.hoaDonDangTra';

export function hoaDonVuaTra(): string | null {
  return sessionStorage.getItem(KHOA_DANG_TRA);
}

export function quenHoaDonDangTra() {
  sessionStorage.removeItem(KHOA_DANG_TRA);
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
  traMoMo: async (id: string) => {
    const res = await apiFetch<{ payUrl: string }>(`/billing/invoices/toi/${id}/pay/momo`, {
      method: 'POST',
      headers: { 'Idempotency-Key': khoaIdempotency(id) },
    });
    // Ghi nhớ ngay trước khi trình duyệt rời trang: `/billing/return` cần biết dọn khóa NÀO.
    sessionStorage.setItem(KHOA_DANG_TRA, id);
    return res;
  },

  lichSu: (page = 0, size = 50) =>
    apiFetch<Trang<GiaoDich>>(`/billing/payments/toi?page=${page}&size=${size}`),
};
