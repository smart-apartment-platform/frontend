import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { invoicesApi } from '../api/invoices';
import { hoaDonVuaTra, quenHoaDonDangTra, xoaKhoaIdempotency } from '../api/phiCuaToi';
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
        // Dọn ĐÚNG khóa của hóa đơn vừa trả, không phải mọi khóa `srp.idem.*`: trong cùng
        // một tab có thể còn một hóa đơn KHÁC đang dở dang, và xóa khóa của nó sẽ khiến lần
        // bấm lại ở đó sinh khóa mới trong khi backend còn đang xử lý yêu cầu cũ — đúng cái
        // bẫy double-submit mà khóa này tồn tại để chặn. `PaymentResponse` của confirm()
        // không mang invoiceId, nên id được `phiCuaToiApi.traMoMo` ghi nhớ ngay trước lúc
        // chuyển sang MoMo.
        const id = hoaDonVuaTra();
        if (id) xoaKhoaIdempotency(id);
        quenHoaDonDangTra();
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
