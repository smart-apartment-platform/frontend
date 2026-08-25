import { useState } from 'react';
import { Save, Mail, ShieldCheck, Edit3, Shield, Key, User, AlertTriangle, RefreshCw } from 'lucide-react';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';

/**
 * Hồ sơ của người đang đăng nhập — đọc và ghi thẳng vào identity-service.
 *
 * Trang này trước đây chạy trên một tài khoản giả ("Nguyễn Văn A") trong `mocks/api.ts`,
 * nên header hiện một người còn trang này hiện một người khác. Nay cả hai cùng lấy từ
 * `/auth/me`.
 *
 * Đã bỏ ba thứ so với bản cũ, vì không có nguồn dữ liệu nào tạo ra chúng:
 * - Số điện thoại, căn hộ, ảnh đại diện: thuộc BẢN GHI CƯ DÂN bên residence-service
 *   (mục 6.2), không thuộc tài khoản đăng nhập. Đưa lại khi dịch vụ đó có endpoint.
 * - Tab "Hoạt động" với ba dòng lịch sử đăng nhập: dữ liệu viết cứng, identity-service
 *   chưa ghi lại phiên đăng nhập nào.
 * - Khối "Xác thực 2 bước (2FA)": hệ thống chưa có 2FA.
 */
export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [tab, setTab] = useState<'info' | 'security'>('info');

  const [dangSua, setDangSua] = useState(false);
  const [form, setForm] = useState({ fullName: user?.fullName ?? '', email: user?.email ?? '' });
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState('');
  const [thanhCong, setThanhCong] = useState('');

  const [mk, setMk] = useState({ hienTai: '', moi: '', nhapLai: '' });
  const [dangDoiMk, setDangDoiMk] = useState(false);
  const [loiMk, setLoiMk] = useState('');

  if (!user) return null;   // RequireAuth đã chặn, nhánh này chỉ để thu hẹp kiểu

  const doiLoi = (err: unknown) =>
    err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.';

  const luuHoSo = async (e: React.FormEvent) => {
    e.preventDefault();
    setDangLuu(true);
    setLoi('');
    try {
      updateUser(await authApi.updateMe({ fullName: form.fullName, email: form.email }));
      setDangSua(false);
      setThanhCong('Đã cập nhật hồ sơ.');
      setTimeout(() => setThanhCong(''), 3000);
    } catch (err) {
      setLoi(doiLoi(err));
    } finally {
      setDangLuu(false);
    }
  };

  const doiMatKhau = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoiMk('');
    if (mk.moi !== mk.nhapLai) {
      setLoiMk('Hai lần nhập mật khẩu mới không khớp.');
      return;
    }
    setDangDoiMk(true);
    try {
      await authApi.updateMe({ currentPassword: mk.hienTai, newPassword: mk.moi });
      setMk({ hienTai: '', moi: '', nhapLai: '' });
      setThanhCong('Đã đổi mật khẩu.');
      setTimeout(() => setThanhCong(''), 3000);
    } catch (err) {
      setLoiMk(doiLoi(err));
    } finally {
      setDangDoiMk(false);
    }
  };

  const chuCaiDau = user.username.slice(0, 1).toUpperCase();

  return (
    <div className="fade-in">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>Hồ sơ của tôi</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Thông tin tài khoản đăng nhập</p>
        </div>
        {!dangSua && tab === 'info' && (
          <button className="btn btn-primary" onClick={() => { setForm({ fullName: user.fullName, email: user.email ?? '' }); setDangSua(true); }}>
            <Edit3 className="w-4 h-4" /> Chỉnh sửa hồ sơ
          </button>
        )}
      </div>

      {thanhCong && (
        <div className="glass-panel fade-in" style={{ padding: '1rem 1.5rem', marginBottom: '1.5rem', background: 'var(--success-light)', borderColor: 'var(--success-color)', color: 'var(--success-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck className="w-5 h-5" /> {thanhCong}
        </div>
      )}

      <div className="glass-panel" style={{ overflow: 'hidden' }}>
        <div style={{ height: '160px', background: 'linear-gradient(135deg, var(--primary-color) 0%, #312e81 100%)', position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, opacity: 0.1, backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
        </div>

        <div style={{ padding: '0 2.5rem 0', position: 'relative' }}>
          <div className="flex justify-between items-end" style={{ marginTop: '-60px', marginBottom: '1.5rem' }}>
            <div className="flex items-end gap-6">
              {/* Chữ cái đầu thay cho ảnh: hệ thống chưa có chỗ lưu ảnh đại diện. */}
              <div style={{ width: '120px', height: '120px', borderRadius: 'var(--radius-xl)', border: '4px solid var(--surface-color)', background: 'var(--primary-color)', boxShadow: 'var(--shadow-md)', display: 'grid', placeItems: 'center', color: '#fff', fontSize: '3rem', fontWeight: 700 }}>
                {chuCaiDau}
              </div>
              <div style={{ paddingBottom: '0.5rem' }}>
                <h2 style={{ fontSize: '1.875rem', marginBottom: '0.25rem', color: '#ffffff', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>{user.fullName}</h2>
                <div className="flex items-center gap-3">
                  {user.roles.map(r => (
                    <span key={r} className="badge badge-primary" style={{ background: '#4f46e5', color: '#ffffff', border: 'none' }}>{r}</span>
                  ))}
                  <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.875rem', textShadow: '0 1px 2px rgba(0,0,0,0.5)' }}>@{user.username}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="tabs">
            <div className={`tab ${tab === 'info' ? 'active' : ''}`} onClick={() => setTab('info')}>
              <User className="w-4 h-4" style={{ marginRight: 8 }} /> Thông tin chung
            </div>
            <div className={`tab ${tab === 'security' ? 'active' : ''}`} onClick={() => setTab('security')}>
              <Shield className="w-4 h-4" style={{ marginRight: 8 }} /> Bảo mật
            </div>
          </div>
        </div>

        <div style={{ padding: '0 2.5rem 2.5rem' }}>
          {tab === 'info' && (
            <form onSubmit={luuHoSo} className="fade-in">
              <div className="profile-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
                <div className="solid-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <User className="w-4 h-4" /> Danh tính
                  </h3>
                  <div className="form-group">
                    <label className="form-label">Tên đăng nhập</label>
                    {/* Không sửa được: mọi dịch vụ khác tham chiếu tài khoản qua id. */}
                    <input className="form-input" value={user.username} disabled style={{ opacity: 0.6 }} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Họ và tên</label>
                    <input
                      className="form-input"
                      value={dangSua ? form.fullName : user.fullName}
                      onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))}
                      disabled={!dangSua}
                      required
                    />
                  </div>
                </div>

                <div className="solid-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Mail className="w-4 h-4" /> Liên hệ
                  </h3>
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input
                      type="email"
                      className="form-input"
                      placeholder="chưa có"
                      value={dangSua ? form.email : (user.email ?? '')}
                      onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                      disabled={!dangSua}
                    />
                  </div>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
                    Số điện thoại và căn hộ thuộc hồ sơ cư dân, chưa có trong hệ thống —
                    sẽ bổ sung khi dịch vụ quản lý cư dân hoàn thành.
                  </p>
                </div>
              </div>

              {loi && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', fontSize: '0.85rem' }}>
                  <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} /> {loi}
                </div>
              )}

              {dangSua && (
                <div className="mt-8 flex fade-in" style={{ justifyContent: 'flex-end', gap: '1rem', paddingTop: '1.5rem', borderTop: '1px solid var(--surface-border)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => { setDangSua(false); setLoi(''); }}>Hủy bỏ</button>
                  <button type="submit" className="btn btn-primary" disabled={dangLuu}>
                    {dangLuu ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu…</> : <><Save className="w-4 h-4" /> Lưu thay đổi</>}
                  </button>
                </div>
              )}
            </form>
          )}

          {tab === 'security' && (
            <form onSubmit={doiMatKhau} className="fade-in solid-panel" style={{ padding: '1.5rem', maxWidth: 460 }}>
              <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Key className="w-4 h-4" /> Đổi mật khẩu
              </h3>
              <div className="form-group">
                <label className="form-label">Mật khẩu hiện tại</label>
                <input type="password" className="form-input" autoComplete="off" required
                  value={mk.hienTai} onChange={e => setMk(m => ({ ...m, hienTai: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Mật khẩu mới</label>
                <input type="password" className="form-input" autoComplete="new-password" minLength={8} required
                  placeholder="Ít nhất 8 ký tự"
                  value={mk.moi} onChange={e => setMk(m => ({ ...m, moi: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Nhập lại mật khẩu mới</label>
                <input type="password" className="form-input" autoComplete="new-password" minLength={8} required
                  value={mk.nhapLai} onChange={e => setMk(m => ({ ...m, nhapLai: e.target.value }))} />
              </div>

              {loiMk && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.625rem 0.75rem', fontSize: '0.825rem' }}>
                  <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} /> {loiMk}
                </div>
              )}

              <button type="submit" className="btn btn-primary w-full" disabled={dangDoiMk}>
                {dangDoiMk ? <><RefreshCw className="w-4 h-4 spin" /> Đang cập nhật…</> : 'Cập nhật mật khẩu'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
