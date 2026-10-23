import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Shield, LogIn, RefreshCw, AlertTriangle } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { canSee, landingPath } from '../auth/permissions';

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Đã đăng nhập rồi mà vào /login thì đưa thẳng vào trong.
  if (!loading && user) return <Navigate to={landingPath(user.roles)} replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const me = await login(form.username, form.password);
      // Quay lại trang định vào trước khi bị chặn — nhưng chỉ khi vai trò được phép,
      // nếu không thì về trang đầu tiên vai trò đó vào được.
      const from = (location.state as { from?: string } | null)?.from;
      const dich = from && canSee(from.split(/[?#]/)[0], me.roles) ? from : landingPath(me.roles);
      navigate(dich, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 429
            ? 'Bạn thử quá nhiều lần. Đợi một lát rồi đăng nhập lại.'
            : err.detail
          : 'Không kết nối được máy chủ. Kiểm tra api-gateway đã chạy chưa.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.5rem', background: 'var(--bg-color)' }}>
      <div className="fade-in solid-panel" style={{ width: '100%', maxWidth: 400, padding: '2rem' }}>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.375rem' }}>
          <Shield className="w-6 h-6" style={{ color: 'var(--primary-color)' }} />
          <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>SmartRes</span>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem', marginBottom: '1.5rem' }}>
          Đăng nhập để vào hệ thống quản trị chung cư
        </p>

        <form onSubmit={handleSubmit} autoComplete="off">
          <div className="form-group">
            <label className="form-label" htmlFor="username">Tên đăng nhập</label>
            <input
              id="username"
              name="srp-tendangnhap"
              className="form-input"
              placeholder="VD: admin"
              /* Tắt tự động điền. Máy dev thường đã lưu mật khẩu localhost của dự án
                 khác, Chrome điền đè vào đây và người dùng phải xóa đi mới gõ được.
                 Tên trường cũng đặt lạ để Chrome không đoán ra đây là ô tài khoản. */
              autoComplete="off"
              autoFocus
              value={form.username}
              onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Mật khẩu</label>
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
          </div>

          {error && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.625rem 0.75rem', fontSize: '0.825rem', marginBottom: '1rem' }}>
              <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
            {submitting
              ? <><RefreshCw className="w-4 h-4 spin" /> Đang đăng nhập…</>
              : <><LogIn className="w-4 h-4" /> Đăng nhập</>}
          </button>
        </form>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '1.25rem', lineHeight: 1.6 }}>
          Chưa có tài khoản thì nhờ quản trị viên tạo giúp, hoặc <Link to="/dang-ky">đăng ký bằng mã mời của chủ hộ</Link>.
        </p>
      </div>
    </div>
  );
}

