import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { invoicesApi } from '../api/invoices';

export default function BillingReturnPage() {
  const [params] = useSearchParams();
  const [msg, setMsg] = useState('Đang xác nhận với MoMo…');
  useEffect(() => {
    const orderId = params.get('orderId');
    if (!orderId) { setMsg('Thiếu orderId.'); return; }
    invoicesApi.confirm(orderId)
      .then(p => setMsg(p.status === 'SUCCEEDED' ? 'Thanh toán thành công.' : 'Thanh toán chưa hoàn tất.'))
      .catch(() => setMsg('Không xác nhận được giao dịch.'));
  }, [params]);
  return (
    <div style={{ padding: '2rem' }}>
      <h2>Kết quả thanh toán</h2>
      <p>{msg}</p>
      <Link to="/billing">← Về danh sách hóa đơn</Link>
    </div>
  );
}
