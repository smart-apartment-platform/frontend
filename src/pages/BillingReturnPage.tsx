import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { invoicesApi } from '../api/invoices';
import { landingPath } from '../auth/permissions';
import { useAuth } from '../auth/useAuth';

/**
 * Trang cả ADMIN/MANAGER (thanh toán thay) lẫn RESIDENT (tự thanh toán) đều có thể tới sau
 * khi MoMo redirect về — `confirm()` nay mở cho cả hai vai (Task 10, lỗi 4). Vì vậy đường
 * "quay lại" không thể cố định về `/billing`: RESIDENT không còn thấy màn đó nữa (Task 11
 * tách hẳn `/phi-cua-toi`), bấm vào sẽ chỉ nhận màn "Không đủ quyền".
 */
export default function BillingReturnPage() {
  const [params] = useSearchParams();
  const [msg, setMsg] = useState('Đang xác nhận với MoMo…');
  const { user } = useAuth();
  const veTrang = landingPath(user?.roles ?? []);

  useEffect(() => {
    const orderId = params.get('orderId');
    if (!orderId) { setMsg('Thiếu orderId.'); return; }
    invoicesApi.confirm(orderId)
      .then(p => {
        setMsg(p.status === 'SUCCEEDED' ? 'Thanh toán thành công.' : 'Thanh toán chưa hoàn tất.');
        // PaymentResponse của confirm() không có invoiceId để xóa đúng một khóa, nên dọn
        // hết mọi khóa Idempotency-Key còn sót (tiền tố `srp.idem.`) — thanh toán đã có
        // kết quả cuối cùng, không còn gì để giữ khóa lại chờ nữa.
        Object.keys(sessionStorage)
          .filter(k => k.startsWith('srp.idem.'))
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
