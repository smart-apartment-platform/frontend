import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RefreshCw, UserPlus } from 'lucide-react';
import { ApiError } from '../api/client';
import { authApi } from '../api/auth';
import { Alert, Field } from '../components/ui';
import { PasswordPolicyHint } from '../components/PasswordPolicyHint';
import { loiMatKhau } from '../components/passwordPolicy';
import '../styles/quan-tri.css';
import '../styles/ho-so.css';

/** Tạo tài khoản bằng mã mời của chủ hộ: tài khoản gắn vào hồ sơ đã có trong sổ hộ. */
export function DangKyPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ inviteCode: '', ngaySinh: '', username: '', password: '', fullName: '', email: '' });
  const [error, setError] = useState('');
  const [xong, setXong] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const doi = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  async function gui(e: FormEvent) {
    e.preventDefault(); setError('');
    const loiMk = loiMatKhau(form.password, form.username);
    if (loiMk) { setError(loiMk); return; }
    setSubmitting(true);
    try {
      await authApi.register({
        username: form.username, password: form.password, fullName: form.fullName, email: form.email.trim() || undefined,
        inviteCode: form.inviteCode.trim().toUpperCase(), ngaySinh: form.ngaySinh,
      });
      setXong(true);
      // Liên kết hồ sơ chạy bất đồng bộ — cho vài giây trước khi về trang đăng nhập.
      setTimeout(() => navigate('/login', { replace: true }), 4000);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.');
    } finally { setSubmitting(false); }
  }

  return (
    <main className="login-page">
      <div className="fade-in solid-panel login-card wide">
        <div className="login-brand">
          <span className="login-logo"><UserPlus className="w-6 h-6" /></span>
          <div>
            <h1>Tạo tài khoản</h1>
            <div className="text-sm text-muted">Dùng mã mời chủ hộ gửi cho bạn. Ngày sinh phải khớp với sổ hộ.</div>
          </div>
        </div>
        {xong ? (
          <Alert tone="success" title="Đăng ký xong">
            Tài khoản sẽ được liên kết sau vài giây. Đang chuyển về trang đăng nhập…
          </Alert>
        ) : (
        <form onSubmit={gui} autoComplete="off" aria-busy={submitting}>
          <div className="form-grid">
            <Field label="Mã mời" htmlFor="inviteCode" required>
              <input id="inviteCode" className="form-input mono" required maxLength={12} autoCapitalize="characters" spellCheck={false} value={form.inviteCode} onChange={doi('inviteCode')} placeholder="VD: ABCD2345EF" />
            </Field>
            <Field label="Ngày sinh" htmlFor="reg-dob" required>
              <input id="reg-dob" type="date" className="form-input" required max={new Date().toISOString().slice(0, 10)} value={form.ngaySinh} onChange={doi('ngaySinh')} />
            </Field>
            <Field label="Họ tên" htmlFor="reg-fullName" required className="span-2">
              <input id="reg-fullName" className="form-input" required maxLength={100} autoComplete="name" value={form.fullName} onChange={doi('fullName')} />
            </Field>
            <Field label="Tên đăng nhập" htmlFor="reg-username" required hint="3–50 ký tự" className="span-2">
              <input id="reg-username" className="form-input" required minLength={3} maxLength={50} autoComplete="off" autoCapitalize="none" spellCheck={false} value={form.username} onChange={doi('username')} />
            </Field>
            <Field label="Mật khẩu" htmlFor="reg-password" required className="span-2">
              <input id="reg-password" type="password" className="form-input" required minLength={8} autoComplete="new-password" value={form.password} onChange={doi('password')} />
              <PasswordPolicyHint password={form.password} username={form.username} />
            </Field>
            <Field label="Email (nếu có)" htmlFor="reg-email" className="span-2">
              <input id="reg-email" type="email" inputMode="email" className="form-input" maxLength={150} value={form.email} onChange={doi('email')} />
            </Field>
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>{submitting ? <><RefreshCw className="w-4 h-4 spin" /> Đang tạo…</> : <><UserPlus className="w-4 h-4" /> Tạo tài khoản</>}</button>
        </form>
        )}
        <p className="auth-foot">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
      </div>
    </main>
  );
}
