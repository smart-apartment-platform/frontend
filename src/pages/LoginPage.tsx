import { quyenCua } from '../auth/quyen';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Shield, LogIn, RefreshCw } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { canSee, landingPath } from '../auth/permissions';
import { Alert, Field } from '../components/ui';
import { AuthShell } from '../components/AuthShell';
import '../styles/quan-tri.css';
import '../styles/ho-so.css';

/** Backend trả câu không dấu ("sai tai khoan hoac mat khau") — giao diện tự ghi câu tiếng Việt. */
const SAI_DANG_NHAP = 'Sai tên đăng nhập hoặc mật khẩu.';

/** Câu báo lỗi đăng nhập: sai thông tin (401), giới hạn tần suất (429), hoặc lỗi máy chủ. */
function moTaLoi(err: unknown): React.ReactNode {
  if (err instanceof ApiError) {
    if (err.status === 401) return SAI_DANG_NHAP;
    return err.status === 429 ? 'Bạn thử quá nhiều lần. Đợi một lát rồi đăng nhập lại.' : err.detail;
  }
  return 'Không kết nối được máy chủ. Kiểm tra api-gateway đã chạy chưa.';
}

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState<React.ReactNode>('');
  // Thông báo mang từ trang khác sang (vd đặt lại mật khẩu xong).
  const thongBao = (location.state as { thongBao?: string } | null)?.thongBao;
  const [submitting, setSubmitting] = useState(false);

  // Đã đăng nhập rồi mà vào /login thì đưa thẳng vào trong.
  if (!loading && user) return <Navigate to={landingPath(user.roles)} replace />;

  // [PL2 T02 - Trần Đoàn Khỏe] Đăng nhập và chọn trang đích theo quyền.
  const handleSubmit = async (e: React.FormEvent) => {
    // Giữ nguyên trang để React xử lý kết quả đăng nhập và hiển thị lỗi ngay dưới biểu mẫu.
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      // login trả về hồ sơ vừa tải. Dùng ngay me để xét quyền, vì giao diện có thể chưa cập nhật user.
      const me = await login(form.username, form.password);
      // Quay lại trang định vào trước khi bị chặn — nhưng chỉ khi vai trò được phép,
      // nếu không thì về trang đầu tiên vai trò đó vào được.
      const from = (location.state as { from?: string } | null)?.from;
      // Bỏ phần sau dấu ? hoặc # khi kiểm tra quyền, nhưng giữ nguyên địa chỉ lúc chuyển trang.
      const dich = from && canSee(from.split(/[?#]/)[0], quyenCua(me)) ? from : landingPath(quyenCua(me));
      // Thay trang đăng nhập trong lịch sử để nút Quay lại không mở lại biểu mẫu vừa gửi.
      navigate(dich, { replace: true });
    } catch (err) {
      setError(moTaLoi(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>

        <div className="login-brand">
          <span className="login-logo"><Shield className="w-6 h-6" /></span>
          <div>
            <h1>SmartRes</h1>
            <div className="text-sm text-muted">Đăng nhập để vào hệ thống quản trị chung cư</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" aria-busy={submitting}>
          <Field label="Tên đăng nhập" htmlFor="username">
            <input
              id="username"
              name="srp-tendangnhap"
              className="form-input"
              placeholder="VD: admin"
              /* Tắt tự động điền. Máy dev thường đã lưu mật khẩu localhost của dự án
                 khác, Chrome điền đè vào đây và người dùng phải xóa đi mới gõ được.
                 Tên trường cũng đặt lạ để Chrome không đoán ra đây là ô tài khoản. */
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              value={form.username}
              onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
              required
            />
          </Field>

          <Field label="Mật khẩu" htmlFor="password">
            <input
              id="password"
              name="srp-matkhau"
              type="password"
              className="form-input"
              placeholder="Nhập mật khẩu"
              /* new-password chan Chrome dien mat khau da luu manh hon autoComplete="off" */
              autoComplete="new-password"
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              required
            />
          </Field>

          <div className="login-forgot"><Link to="/quen-mat-khau">Quên mật khẩu?</Link></div>

          {thongBao && !error && <Alert tone="success">{thongBao}</Alert>}
          {error && <Alert tone="danger">{error}</Alert>}

          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
            {submitting
              ? <><RefreshCw className="w-4 h-4 spin" /> Đang đăng nhập…</>
              : <><LogIn className="w-4 h-4" /> Đăng nhập</>}
          </button>
        </form>

        <p className="auth-foot">
          Có mã mời từ chủ hộ? <Link to="/dang-ky">Tạo tài khoản</Link>
        </p>
    </AuthShell>
  );
}
