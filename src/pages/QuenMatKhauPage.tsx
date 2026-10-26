import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Mail, RefreshCw, Save } from 'lucide-react';
import { ApiError } from '../api/client';
import { authApi } from '../api/auth';
import { Alert, Field } from '../components/ui';
import { PasswordPolicyHint } from '../components/PasswordPolicyHint';
import { loiMatKhau } from '../components/passwordPolicy';
import '../styles/quan-tri.css';
import '../styles/ho-so.css';

const DA_GUI = 'Nếu tài khoản tồn tại và có email, chúng tôi đã gửi liên kết đặt lại mật khẩu.';

/** Nhập tên đăng nhập hoặc email để nhận liên kết đặt lại mật khẩu (trang công khai). */
export function QuenMatKhauPage() {
  const [login, setLogin] = useState('');
  const [daGui, setDaGui] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function gui(e: FormEvent) {
    e.preventDefault(); setError(''); setSubmitting(true);
    try {
      await authApi.forgotPassword(login.trim());
      setDaGui(true);
    } catch (err) {
      // Backend luôn trả 202; lỗi ở đây chỉ có thể là quá tải hoặc mất kết nối.
      setError(err instanceof ApiError
        ? err.status === 429 ? 'Bạn gửi quá nhiều yêu cầu. Đợi một lát rồi thử lại.' : err.detail
        : 'Không kết nối được máy chủ.');
    } finally { setSubmitting(false); }
  }

  return (
    <main className="login-page">
      <div className="fade-in solid-panel login-card">
        <div className="login-brand">
          <span className="login-logo"><KeyRound className="w-6 h-6" /></span>
          <div>
            <h1>Quên mật khẩu</h1>
            <div className="text-sm text-muted">Nhập tên đăng nhập hoặc email của tài khoản</div>
          </div>
        </div>

        {daGui ? (
          <Alert tone="success" title="Đã ghi nhận yêu cầu">
            {DA_GUI} Liên kết có hiệu lực trong 30 phút — hãy kiểm tra cả hộp thư rác.
          </Alert>
        ) : (
          <form onSubmit={gui} autoComplete="off" aria-busy={submitting}>
            <Field label="Tên đăng nhập hoặc email" htmlFor="qmk-login" required>
              <input id="qmk-login" className="form-input" required autoFocus maxLength={150}
                autoCapitalize="none" spellCheck={false} value={login} onChange={e => setLogin(e.target.value)} />
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting || !login.trim()}>
              {submitting ? <><RefreshCw className="w-4 h-4 spin" /> Đang gửi…</> : <><Mail className="w-4 h-4" /> Gửi liên kết đặt lại</>}
            </button>
          </form>
        )}

        <p className="auth-foot">Nhớ ra mật khẩu? <Link to="/login">Đăng nhập</Link></p>
      </div>
    </main>
  );
}

/** Đặt mật khẩu mới từ liên kết trong email: /dat-lai-mat-khau?token=… */
export function DatLaiMatKhauPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [mk, setMk] = useState({ moi: '', nhapLai: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function gui(e: FormEvent) {
    e.preventDefault(); setError('');
    const loi = loiMatKhau(mk.moi);
    if (loi) { setError(loi); return; }
    if (mk.moi !== mk.nhapLai) { setError('Hai lần nhập mật khẩu mới không khớp.'); return; }
    setSubmitting(true);
    try {
      await authApi.resetPassword(token, mk.moi);
      navigate('/login', { replace: true, state: { thongBao: 'Đã đặt lại mật khẩu. Hãy đăng nhập bằng mật khẩu mới.' } });
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.');
    } finally { setSubmitting(false); }
  }

  return (
    <main className="login-page">
      <div className="fade-in solid-panel login-card">
        <div className="login-brand">
          <span className="login-logo"><KeyRound className="w-6 h-6" /></span>
          <div>
            <h1>Đặt lại mật khẩu</h1>
            <div className="text-sm text-muted">Chọn mật khẩu mới cho tài khoản của bạn</div>
          </div>
        </div>

        {!token ? (
          <Alert tone="danger" title="Thiếu liên kết">
            Liên kết đặt lại mật khẩu không hợp lệ. Hãy mở đúng liên kết trong email hoặc <Link to="/quen-mat-khau">gửi yêu cầu mới</Link>.
          </Alert>
        ) : (
          <form onSubmit={gui} autoComplete="off" aria-busy={submitting}>
            <Field label="Mật khẩu mới" htmlFor="dlmk-moi" required>
              <input id="dlmk-moi" type="password" className="form-input" required autoFocus autoComplete="new-password"
                value={mk.moi} onChange={e => setMk(m => ({ ...m, moi: e.target.value }))} />
              <PasswordPolicyHint password={mk.moi} />
            </Field>
            <Field label="Nhập lại mật khẩu mới" htmlFor="dlmk-nhap-lai" required>
              <input id="dlmk-nhap-lai" type="password" className="form-input" required autoComplete="new-password"
                value={mk.nhapLai} onChange={e => setMk(m => ({ ...m, nhapLai: e.target.value }))} />
            </Field>
            {error && (
              <Alert tone="danger">
                {error}
                {error.includes('hết hạn') && <> <Link to="/quen-mat-khau">Gửi yêu cầu mới</Link>.</>}
              </Alert>
            )}
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
              {submitting ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu…</> : <><Save className="w-4 h-4" /> Đặt mật khẩu mới</>}
            </button>
          </form>
        )}

        <p className="auth-foot"><Link to="/login">Quay lại đăng nhập</Link></p>
      </div>
    </main>
  );
}
