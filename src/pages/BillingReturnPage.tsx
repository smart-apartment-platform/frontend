import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { invoicesApi } from '../api/invoices';
import { useAuth } from '../auth/useAuth';

/**
 * Trang cả ADMIN/MANAGER (thanh toán thay) lẫn RESIDENT (tự thanh toán) đều có thể tới sau
 * khi MoMo redirect về — `confirm()` nay mở cho cả hai vai (Task 10, lỗi 4). Vì vậy đường
 * "quay lại" không thể cố định về `/billing`: RESIDENT không còn thấy màn đó nữa (Task 11
 * tách hẳn `/phi-cua-toi`), bấm vào sẽ chỉ nhận màn "Không đủ quyền".
 *
 * KHÔNG dùng `landingPath` ở đây: hàm đó trả trang đầu tiên vai trò vào được theo một thứ tự
 * cố định (`/accounts`, `/residents`, ... trước `/billing`), đúng cho điều hướng sau đăng
 * nhập nhưng sai ở đây — ADMIN/MANAGER dùng trang này để xác nhận thanh toán THAY cư dân nên
 * phải quay đúng về `/billing`, không phải trang đầu danh sách của họ (`/accounts`/`/residents`).
 */
export default function BillingReturnPage() {
  const [params] = useSearchParams();
  const [msg, setMsg] = useState('Đang xác nhận với MoMo…');
  const { user } = useAuth();
  const veTrang = (user?.roles ?? []).includes('RESIDENT') ? '/phi-cua-toi' : '/billing';

  useEffect(() => {
    const orderId = params.get('orderId');
    if (!orderId) { setMsg('Thiếu orderId.'); return; }
    invoicesApi.confirm(orderId)
      .then(p => {
        setMsg(p.status === 'SUCCEEDED' ? 'Thanh toán thành công.' : 'Thanh toán chưa hoàn tất.');
        // PaymentResponse của confirm() không có invoiceId để xóa đúng một khóa, nên dọn
        // hết mọi khóa Idempotency-Key còn sót của luồng CƯ DÂN (`srp.idem.<id>`) — thanh
        // toán đã có kết quả cuối cùng, không còn gì để giữ khóa lại chờ nữa. KHÔNG được
        // đụng tới `srp.idem.manual.*` của luồng admin "ghi nhận đã thu" (api/invoices.ts):
        // tiền tố đó cũng khớp `startsWith('srp.idem.')`, và nếu cả hai luồng cùng chạy
        // trong một phiên trình duyệt, xóa nhầm sẽ phá khóa admin đang dùng dở cho một
        // hóa đơn KHÁC.
        Object.keys(sessionStorage)
          .filter(k => k.startsWith('srp.idem.') && !k.startsWith('srp.idem.manual.'))
          .forEach(k => sessionStorage.removeItem(k));
      })
      .catch(() => setMsg('Không xác nhận được giao dịch.'));
  }, [params]);

  return (
    <div style={{ padding: '2rem' }}>
      <h2>Kết quả thanh toán</h2>
      <p>{msg}</p>
      <Link to={veTrang}>← Quay lại</Link>
    </div>
  );
}
