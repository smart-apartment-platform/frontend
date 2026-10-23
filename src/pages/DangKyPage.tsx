import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, RefreshCw, Shield, UserPlus } from 'lucide-react';
import { ApiError } from '../api/client';
import { authApi } from '../api/auth';

/** Tạo tài khoản bằng mã mời của chủ hộ: tài khoản gắn vào hồ sơ đã có trong sổ hộ. */
export function DangKyPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ inviteCode: '', ngaySinh: '', username: '', password: '', fullName: '', email: '' });
  const [error, setError] = useState('');
  const [xong, setXong] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const doi = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  async function gui(e: FormEvent) {
    e.preventDefault(); setError(''); setSubmitting(true);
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
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.5rem', background: 'var(--bg-color)' }}>
      <div className="fade-in solid-panel" style={{ width: '100%', maxWidth: 440, padding: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.375rem' }}>
          <Shield className="w-6 h-6" style={{ color: 'var(--primary-color)' }} />
          <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>Tạo tài khoản</span>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem', marginBottom: '1.5rem' }}>Dùng mã mời chủ hộ gửi cho bạn. Ngày sinh phải khớp với sổ hộ.</p>
        {xong ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--success-color)', fontSize: '0.9rem' }}>
            <CheckCircle2 className="w-5 h-5" style={{ flexShrink: 0 }} />
            <span>Đăng ký xong, tài khoản sẽ được liên kết sau vài giây. Đang chuyển về trang đăng nhập…</span>
          </div>
        ) : (
        <form onSubmit={gui} autoComplete="off">
          <div className="form-group"><label className="form-label" htmlFor="inviteCode">Mã mời</label><input id="inviteCode" className="form-input" required maxLength={12} value={form.inviteCode} onChange={doi('inviteCode')} placeholder="VD: ABCD2345EF" /></div>
          <div className="form-group"><label className="form-label" htmlFor="reg-dob">Ngày sinh</label><input id="reg-dob" type="date" className="form-input" required max={new Date().toISOString().slice(0, 10)} value={form.ngaySinh} onChange={doi('ngaySinh')} /></div>
          <div className="form-group"><label className="form-label" htmlFor="reg-username">Tên đăng nhập</label><input id="reg-username" className="form-input" required minLength={3} maxLength={50} autoComplete="off" value={form.username} onChange={doi('username')} /></div>
          <div className="form-group"><label className="form-label" htmlFor="reg-password">Mật khẩu</label><input id="reg-password" type="password" className="form-input" required minLength={8} autoComplete="new-password" value={form.password} onChange={doi('password')} /></div>
          <div className="form-group"><label className="form-label" htmlFor="reg-fullName">Họ tên</label><input id="reg-fullName" className="form-input" required maxLength={100} value={form.fullName} onChange={doi('fullName')} /></div>
          <div className="form-group"><label className="form-label" htmlFor="reg-email">Email (nếu có)</label><input id="reg-email" type="email" className="form-input" maxLength={150} value={form.email} onChange={doi('email')} /></div>
          {error && <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.625rem 0.75rem', fontSize: '0.825rem', marginBottom: '1rem' }}><AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} /><span>{error}</span></div>}
          <button type="submit" className="btn btn-primary w-full" disabled={submitting}>{submitting ? <><RefreshCw className="w-4 h-4 spin" /> Đang tạo…</> : <><UserPlus className="w-4 h-4" /> Tạo tài khoản</>}</button>
        </form>
        )}
        <p style={{ fontSize: '0.8rem', marginTop: '1rem' }}><Link to="/login">Đã có tài khoản? Đăng nhập</Link></p>
      </div>
    </div>
  );
}
