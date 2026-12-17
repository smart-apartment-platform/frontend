import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { invoicesApi } from '../api/invoices';
import { hoaDonVuaTra, quenHoaDonDangTra, xoaKhoaIdempotency } from '../api/phiCuaToi';
import { useAuth } from '../auth/useAuth';
import { Panel } from '../components/ui';
import '../styles/cu-dan.css';

type KetQua = 'dang' | 'ok' | 'loi';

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
  const [ketQua, setKetQua] = useState<KetQua>('dang');
  const { user } = useAuth();
  const veTrang = (user?.roles ?? []).includes('RESIDENT') ? '/phi-cua-toi' : '/billing';

  useEffect(() => {
    // Dùng orderId trên đường dẫn để tra giao dịch. Việc quay lại từ MoMo chưa đủ để kết luận đã trả tiền.
    const orderId = params.get('orderId');
    if (!orderId) { setMsg('Thiếu orderId.'); setKetQua('loi'); return; }
    // [PL2 T11 - Trần Đoàn Khỏe] Xác nhận kết quả thanh toán với máy chủ.
    invoicesApi.confirm(orderId)
      .then(p => {
        // Mọi trạng thái ngoài SUCCEEDED đều hiện là chưa hoàn tất, kể cả giao dịch đang xử lý.
        setMsg(p.status === 'SUCCEEDED' ? 'Thanh toán thành công.' : 'Thanh toán chưa hoàn tất.');
        setKetQua(p.status === 'SUCCEEDED' ? 'ok' : 'loi');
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
      // Nếu không tra được kết quả, báo lỗi xác nhận vì giao diện chưa biết tiền đã được ghi nhận hay chưa.
      .catch(() => { setMsg('Không xác nhận được giao dịch.'); setKetQua('loi'); });
  }, [params]);

  const Icon = ketQua === 'ok' ? CheckCircle2 : ketQua === 'loi' ? XCircle : Loader2;
  const mau = ketQua === 'ok' ? 'success' : ketQua === 'loi' ? 'danger' : '';

  return (
    <div className="fade-in cd-narrow">
      <Panel>
        <div className="stack items-center text-center" role="status" aria-live="polite">
          <span className={`cd-dot-icon ${mau}`}><Icon className={`w-6 h-6 ${ketQua === 'dang' ? 'spin' : ''}`} /></span>
          <h1 className="m-0 text-lg">Kết quả thanh toán</h1>
          <p className="text-secondary m-0">{msg}</p>
          <Link to={veTrang} className="btn btn-primary btn-block"><ArrowLeft className="w-4 h-4" /> Quay lại</Link>
        </div>
      </Panel>
    </div>
  );
}
