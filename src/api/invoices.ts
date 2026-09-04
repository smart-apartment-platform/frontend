import { apiFetch } from './client';
import { tatCaTrang, type Trang } from './trang';

interface InvoiceItemResponse { id: string; name: string; amount: number }
interface PaymentResponse { id: string; amount: number; method: string; status: string; paidAt: string | null }
interface InvoiceResponse {
  id: string; code: string; apartmentCode: string; period: string; status: string;
  issueDate: string; dueDate: string; totalAmount: number; note: string | null;
  items: InvoiceItemResponse[]; payments: PaymentResponse[];
}

/**
 * Dạng hóa đơn màn hình đang dùng.
 *
 * Khác backend ở vài chỗ, gói gọn việc quy đổi trong file này:
 * - `apartmentCode`/`apartment`, `totalAmount`/`total`.
 * - Tiền: backend lưu VND đầy đủ, giao diện hiển thị theo nghìn đồng (nhãn "k") —
 *   chia ở đây, khớp cách `api/apartments.ts` đang làm.
 * - Không có `residentName`: đó là dữ liệu của residence-service, billing không biết.
 * - `paidDate` không phải cột trên hóa đơn — suy ra từ payment SUCCEEDED gần nhất
 *   trong `payments` (backend đã lọc sẵn SUCCEEDED, xem `InvoiceService.toResponse`).
 */
export interface Invoice {
  id: string; code: string; apartment: string; period: string; status: string;
  dueDate: string; total: number;                    // nghìn đồng
  note?: string;
  items: { name: string; amount: number }[];         // nghìn đồng
  paidDate?: string;
}

export type InvoiceItemInput = { name: string; amount: number }; // nghìn đồng

function toInvoice(r: InvoiceResponse): Invoice {
  const ganNhat = r.payments
    .filter((p): p is PaymentResponse & { paidAt: string } => p.status === 'SUCCEEDED' && p.paidAt !== null)
    .sort((a, b) => (a.paidAt < b.paidAt ? 1 : -1))[0];
  return {
    id: r.id, code: r.code, apartment: r.apartmentCode, period: r.period, status: r.status,
    dueDate: r.dueDate, total: Math.round(r.totalAmount / 1000),
    note: r.note ?? undefined,
    items: r.items.map(i => ({ name: i.name, amount: Math.round(i.amount / 1000) })),
    paidDate: ganNhat?.paidAt,
  };
}

export const invoicesApi = {
  list: async (): Promise<Invoice[]> =>
    tatCaTrang<InvoiceResponse>((page, size) =>
      apiFetch<Trang<InvoiceResponse>>(`/billing/invoices?page=${page}&size=${size}`),
    ).then(ds => ds.map(toInvoice)),

  create: async (apartment: string, period: string, dueDate: string,
                 items: InvoiceItemInput[], note?: string): Promise<Invoice> =>
    toInvoice(await apiFetch<InvoiceResponse>('/billing/invoices', {
      method: 'POST',
      body: {
        apartmentCode: apartment, period, dueDate,
        items: items.map(i => ({ name: i.name, amount: i.amount * 1000 })),
        note: note?.trim() || undefined,
      },
    })),

  /** PATCH — chỉ sửa được dueDate/items/note, và chỉ khi hóa đơn còn UNPAID (backend
   *  chặn 409 nếu không). Đổi trạng thái dùng riêng `cancel`. */
  update: async (id: string, input: { dueDate?: string; note?: string; items?: InvoiceItemInput[] }): Promise<Invoice> =>
    toInvoice(await apiFetch<InvoiceResponse>(`/billing/invoices/${id}`, {
      method: 'PATCH',
      body: {
        ...(input.dueDate !== undefined && { dueDate: input.dueDate }),
        ...(input.note !== undefined && { note: input.note.trim() || undefined }),
        ...(input.items !== undefined && { items: input.items.map(i => ({ name: i.name, amount: i.amount * 1000 })) }),
      },
    })),

  /** Không có endpoint xóa hóa đơn — hủy (PATCH status=CANCELLED) là hành động thay
   *  thế duy nhất backend hỗ trợ. */
  cancel: async (id: string): Promise<Invoice> =>
    toInvoice(await apiFetch<InvoiceResponse>(`/billing/invoices/${id}`, {
      method: 'PATCH',
      body: { status: 'CANCELLED' },
    })),

  generate: (period: string): Promise<{ daTao: number; boQua: number }> =>
    apiFetch(`/billing/invoices/generate?period=${period}`, { method: 'POST' }),

  recordManual: (invoiceId: string, amount: number): Promise<PaymentResponse> =>
    apiFetch(`/billing/invoices/${invoiceId}/payments`, { method: 'POST', body: { amount: amount * 1000 } }),

  payMoMo: (invoiceId: string): Promise<{ payUrl: string }> =>
    apiFetch(`/billing/invoices/${invoiceId}/pay/momo`, { method: 'POST' }),

  confirm: (orderId: string): Promise<PaymentResponse> =>
    apiFetch(`/billing/payments/${orderId}/confirm`),
};
