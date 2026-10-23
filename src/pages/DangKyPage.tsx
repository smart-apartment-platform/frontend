import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, RefreshCw, Shield, UserPlus } from 'lucide-react';
import { ApiError } from '../api/client';
import { authApi, type RegisterInput } from '../api/auth';

/** Tự tạo tài khoản cư dân. Có mã mời của chủ hộ thì tài khoản gắn vào hồ sơ đã có trong sổ hộ. */
export function DangKyPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ inviteCode: '', username: '', password: '', fullName: '', email: '', idCard: '', block: '', apartmentCode: '', gender: 'MALE' as 'MALE' | 'FEMALE' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const coMa = form.inviteCode.trim().length > 0;
  const doi = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  async function gui(e: FormEvent) {
    e.preventDefault(); setError(''); setSubmitting(true);
    const input: RegisterInput = { username: form.username, password: form.password, fullName: form.fullName, email: form.email.trim() || undefined };
    if (coMa) input.inviteCode = form.inviteCode.trim().toUpperCase();
    else Object.assign(input, { idCard: form.idCard, block: form.block, apartmentCode: form.apartmentCode, gender: form.gender });
    try {
      await authApi.register(input);
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.');
    } finally { setSubmitting(false); }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1.5rem', background: 'var(--bg-color)' }}>
      <div className="fade-in solid-panel" style={{ width: '100%', maxWidth: 440, padding: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.375rem' }}>
          <Shield className="w-6 h-6" style={{ color: 'var(--primary-color)' }} />
          <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>Đăng ký tài khoản</span>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem', marginBottom: '1.5rem' }}>Có mã mời từ chủ hộ thì tài khoản được gắn vào hồ sơ của bạn trong sổ hộ.</p>
        <form onSubmit={gui} autoComplete="off">
          <div className="form-group"><label className="form-label" htmlFor="inviteCode">Mã mời (nếu có)</label><input id="inviteCode" className="form-input" maxLength={12} value={form.inviteCode} onChange={doi('inviteCode')} placeholder="VD: ABCD2345EF" /></div>
          <div className="form-group"><label className="form-label" htmlFor="reg-username">Tên đăng nhập</label><input id="reg-username" className="form-input" required minLength={3} maxLength={50} autoComplete="off" value={form.username} onChange={doi('username')} /></div>
          <div className="form-group"><label className="form-label" htmlFor="reg-password">Mật khẩu</label><input id="reg-password" type="password" className="form-input" required minLength={8} autoComplete="new-password" value={form.password} onChange={doi('password')} /></div>
          <div className="form-group"><label className="form-label" htmlFor="reg-fullName">Họ tên</label><input id="reg-fullName" className="form-input" required maxLength={100} value={form.fullName} onChange={doi('fullName')} /></div>
          <div className="form-group"><label className="form-label" htmlFor="reg-email">Email (nếu có)</label><input id="reg-email" type="email" className="form-input" maxLength={150} value={form.email} onChange={doi('email')} /></div>
          {!coMa && <>
            <div className="form-group"><label className="form-label" htmlFor="reg-idCard">CCCD</label><input id="reg-idCard" className="form-input" required pattern="[0-9]{9}|[0-9]{12}" value={form.idCard} onChange={doi('idCard')} /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem' }}>
              <div className="form-group"><label className="form-label" htmlFor="reg-block">Tòa</label><input id="reg-block" className="form-input" required maxLength={10} value={form.block} onChange={doi('block')} placeholder="A1" /></div>
              <div className="form-group"><label className="form-label" htmlFor="reg-apt">Mã căn hộ</label><input id="reg-apt" className="form-input" required maxLength={20} value={form.apartmentCode} onChange={doi('apartmentCode')} placeholder="A1-101" /></div>
            </div>
            <div className="form-group"><label className="form-label" htmlFor="reg-gender">Giới tính</label><select id="reg-gender" className="form-input" value={form.gender} onChange={doi('gender')}><option value="MALE">Nam</option><option value="FEMALE">Nữ</option></select></div>
          </>}
          {error && <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.625rem 0.75rem', fontSize: '0.825rem', marginBottom: '1rem' }}><AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} /><span>{error}</span></div>}
          <button type="submit" className="btn btn-primary w-full" disabled={submitting}>{submitting ? <><RefreshCw className="w-4 h-4 spin" /> Đang tạo…</> : <><UserPlus className="w-4 h-4" /> Tạo tài khoản</>}</button>
        </form>
        <p style={{ fontSize: '0.8rem', marginTop: '1rem' }}><Link to="/login">Đã có tài khoản? Đăng nhập</Link></p>
      </div>
    </div>
  );
}
