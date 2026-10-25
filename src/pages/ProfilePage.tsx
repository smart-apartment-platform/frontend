import { useState, useEffect, useRef } from 'react';
import {
  Save, Mail, ShieldCheck, Edit3, Shield, Key, User,
  AlertTriangle, RefreshCw, Upload, CheckCircle2, XCircle,
  Clock, CreditCard, ChevronRight, Eye, ScanFace,
} from 'lucide-react';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';
import {
  residentsApi,
  type ResidentProfile,
  type CccdOcrResult,
  type VerificationStatus,
} from '../api/residents';
import { DangKyKhuonMat } from '../components/DangKyKhuonMat';

/**
 * Hồ sơ của người đang đăng nhập — đọc và ghi thẳng vào identity-service.
 * Với cư dân (role RESIDENT), hiển thị thêm tab "Xác thực CCCD" kết nối với
 * residence-service thông qua dịch vụ OCR nội bộ.
 */
export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [tab, setTab] = useState<'info' | 'security' | 'cccd' | 'face'>('info');

  // --- Tab thông tin chung ---
  const [dangSua, setDangSua] = useState(false);
  const [form, setForm] = useState({ fullName: user?.fullName ?? '', email: user?.email ?? '', phone: '' });
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState('');
  const [thanhCong, setThanhCong] = useState('');

  // --- Tab bảo mật ---
  const [mk, setMk] = useState({ hienTai: '', moi: '', nhapLai: '' });
  const [dangDoiMk, setDangDoiMk] = useState(false);
  const [loiMk, setLoiMk] = useState('');

  // --- Tab xác thực CCCD ---
  const [hoSoCuDan, setHoSoCuDan] = useState<ResidentProfile | null>(null);
  const [dangTaiHoSo, setDangTaiHoSo] = useState(false);
  const [loiHoSo, setLoiHoSo] = useState('');
  const [ketQuaOcr, setKetQuaOcr] = useState<CccdOcrResult | null>(null);
  const [dangOcr, setDangOcr] = useState(false);
  const [loiOcr, setLoiOcr] = useState('');
  const [dangXacNhan, setDangXacNhan] = useState(false);
  const [loiXacNhan, setLoiXacNhan] = useState('');
  const [anhMatTruoc, setAnhMatTruoc] = useState<string | null>(null);
  const [anhMatSau, setAnhMatSau] = useState<string | null>(null);
  const fileMatTruocRef = useRef<HTMLInputElement>(null);
  const fileMatSauRef = useRef<HTMLInputElement>(null);
  const [fileMatTruoc, setFileMatTruoc] = useState<File | null>(null);
  const [fileMatSau, setFileMatSau] = useState<File | null>(null);

  const isResident = user?.roles.includes('RESIDENT') ?? false;

  // Tải hồ sơ cư dân ngay khi mở trang để có thể cập nhật số điện thoại ở tab thông tin chung.
  useEffect(() => {
    if (!isResident || hoSoCuDan) return;
    setDangTaiHoSo(true);
    setLoiHoSo('');
    residentsApi.getMe()
      .then(setHoSoCuDan)
      .catch((err: unknown) => {
        const msg = err instanceof ApiError ? err.detail : 'Không tải được hồ sơ cư dân.';
        setLoiHoSo(msg);
      })
      .finally(() => setDangTaiHoSo(false));
  }, [isResident, hoSoCuDan]);

  useEffect(() => {
    if (hoSoCuDan && !dangSua) {
      setForm(current => ({ ...current, phone: hoSoCuDan.phone ?? '' }));
    }
  }, [hoSoCuDan, dangSua]);

  if (!user) return null;

  const doiLoi = (err: unknown) =>
    err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.';

  const luuHoSo = async (e: React.FormEvent) => {
    e.preventDefault();
    setDangLuu(true);
    setLoi('');
    try {
      const account = await authApi.updateMe({ fullName: form.fullName, email: form.email });
      if (isResident) {
        const residentProfile = await residentsApi.updateMe({ name: form.fullName, phone: form.phone, email: form.email });
        setHoSoCuDan(residentProfile);
      }
      updateUser(account);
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

  // --- CCCD handlers ---
  const chonFile = (e: React.ChangeEvent<HTMLInputElement>, mat: 'front' | 'back') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLoiOcr('Chỉ chấp nhận file hình ảnh JPG, PNG hoặc WebP.');
      e.currentTarget.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLoiOcr('Mỗi ảnh CCCD không được lớn hơn 5 MB.');
      e.currentTarget.value = '';
      return;
    }

    setKetQuaOcr(null);
    setLoiOcr('');
    const url = URL.createObjectURL(file);
    if (mat === 'front') {
      if (anhMatTruoc) URL.revokeObjectURL(anhMatTruoc);
      setFileMatTruoc(file);
      setAnhMatTruoc(url);
    } else {
      if (anhMatSau) URL.revokeObjectURL(anhMatSau);
      setFileMatSau(file);
      setAnhMatSau(url);
    }
  };

  const lamLaiCccd = () => {
    if (anhMatTruoc) URL.revokeObjectURL(anhMatTruoc);
    if (anhMatSau) URL.revokeObjectURL(anhMatSau);
    setKetQuaOcr(null);
    setFileMatTruoc(null);
    setFileMatSau(null);
    setAnhMatTruoc(null);
    setAnhMatSau(null);
    setLoiOcr('');
    setLoiXacNhan('');
    if (fileMatTruocRef.current) fileMatTruocRef.current.value = '';
    if (fileMatSauRef.current) fileMatSauRef.current.value = '';
  };

  const guiOcrCccd = async () => {
    if (!fileMatTruoc || !fileMatSau) {
      setLoiOcr('Vui lòng chọn đủ ảnh mặt trước và mặt sau CCCD.');
      return;
    }
    setDangOcr(true);
    setLoiOcr('');
    setKetQuaOcr(null);
    try {
      const result = await residentsApi.verifyCccd(fileMatTruoc, fileMatSau);
      // Chỉ chuẩn hóa lỗi trình bày do OCR (khoảng trắng/dấu câu), không tự
      // đoán lại tên địa danh để tránh ghi sai dữ liệu CCCD.
      setKetQuaOcr(chuanHoaKetQuaOcr(result));
      // Cập nhật trạng thái local sang PENDING
      if (hoSoCuDan) setHoSoCuDan({ ...hoSoCuDan, verificationStatus: 'PENDING_VERIFICATION' });
    } catch (err) {
      setLoiOcr(doiLoi(err));
      if (hoSoCuDan) setHoSoCuDan({ ...hoSoCuDan, verificationStatus: 'VERIFICATION_FAILED' });
    } finally {
      setDangOcr(false);
    }
  };

  const suaVanBanOcr = (field: 'hometown' | 'address', value: string) => {
    setKetQuaOcr(prev => prev ? { ...prev, [field]: value } : prev);
  };

  const boSungMatSauCccd = () => {
    lamLaiCccd();
    setHoSoCuDan(prev => prev ? { ...prev, verificationStatus: 'NOT_VERIFIED' } : prev);
  };

  const xacNhanThongTin = async () => {
    if (!ketQuaOcr) return;
    setDangXacNhan(true);
    setLoiXacNhan('');
    try {
      const capNhat = await residentsApi.confirmCccd({
        citizenId: ketQuaOcr.citizenId ?? '',
        fullName: ketQuaOcr.fullName ?? '',
        dateOfBirth: ketQuaOcr.dateOfBirth ?? null,
        gender: ketQuaOcr.gender ?? null,
        nationality: ketQuaOcr.nationality ?? null,
        hometown: ketQuaOcr.hometown ?? null,
        address: ketQuaOcr.address ?? null,
        issueDate: ketQuaOcr.issueDate ?? null,
        expiryDate: ketQuaOcr.expiryDate ?? null,
      });
      setHoSoCuDan(capNhat);
      setKetQuaOcr(null);
      lamLaiCccd();
      setThanhCong('Xác thực CCCD thành công!');
      setTimeout(() => setThanhCong(''), 4000);
    } catch (err) {
      setLoiXacNhan(doiLoi(err));
    } finally {
      setDangXacNhan(false);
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
          <button className="btn btn-primary" onClick={() => { setForm({ fullName: user.fullName, email: user.email ?? '', phone: hoSoCuDan?.phone ?? '' }); setDangSua(true); }}>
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
              <div style={{ width: '120px', height: '120px', borderRadius: 'var(--radius-xl)', border: '4px solid var(--surface-color)', background: 'var(--primary-color)', boxShadow: 'var(--shadow-md)', display: 'grid', placeItems: 'center', color: '#fff', fontSize: '3rem', fontWeight: 700 }}>
                {chuCaiDau}
              </div>
              <div style={{ paddingBottom: '0.5rem' }}>
                <h2 style={{ fontSize: '1.875rem', marginBottom: '0.25rem', color: '#ffffff', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>{user.fullName}</h2>
                <div className="flex items-center gap-3">
                  {(user.roles.includes('ADMIN') ? ['ADMIN'] : user.roles).map(r => (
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
            {isResident && (
              <div className={`tab ${tab === 'cccd' ? 'active' : ''}`} onClick={() => setTab('cccd')}
                style={{ position: 'relative' }}>
                <CreditCard className="w-4 h-4" style={{ marginRight: 8 }} /> Xác thực CCCD
                {/* Hiển thị chấm đỏ nếu chưa xác thực */}
                {hoSoCuDan && hoSoCuDan.verificationStatus !== 'VERIFIED' && (
                  <span style={{
                    position: 'absolute', top: 6, right: 6,
                    width: 8, height: 8, borderRadius: '50%',
                    background: hoSoCuDan.verificationStatus === 'VERIFICATION_FAILED' ? 'var(--danger-color)' : '#f97316',
                  }} />
                )}
              </div>
            )}
            {isResident && (
              <div className={`tab ${tab === 'face' ? 'active' : ''}`} onClick={() => setTab('face')}>
                <ScanFace className="w-4 h-4" style={{ marginRight: 8 }} /> Khuôn mặt của tôi
              </div>
            )}
          </div>
        </div>

        <div style={{ padding: '0 2.5rem 2.5rem' }}>
          {/* ---------------------------------------------------------------- */}
          {/* Tab: Thông tin chung                                              */}
          {/* ---------------------------------------------------------------- */}
          {tab === 'info' && (
            <form onSubmit={luuHoSo} className="fade-in">
              <div className="profile-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
                <div className="solid-panel" style={{ padding: '1.5rem' }}>
                  <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <User className="w-4 h-4" /> Danh tính
                  </h3>
                  <div className="form-group">
                    <label className="form-label">Tên đăng nhập</label>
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
                  {isResident && (
                    <div className="form-group">
                      <label className="form-label">Số điện thoại <span style={{ color: 'var(--danger-color)' }}>*</span></label>
                      <input
                        type="tel"
                        className="form-input"
                        placeholder="09xxxxxxxx"
                        pattern="0[0-9]{9}"
                        maxLength={10}
                        value={dangSua ? form.phone : (hoSoCuDan?.phone ?? '')}
                        onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                        disabled={!dangSua}
                        required
                      />
                    </div>
                  )}
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
                    {isResident
                      ? 'Số điện thoại được lưu vào hồ sơ cư dân và dùng để hoàn thiện đăng ký tạm trú.'
                      : 'Thông tin liên hệ của tài khoản được dùng để nhận các thông báo từ hệ thống.'}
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

          {/* ---------------------------------------------------------------- */}
          {/* Tab: Bảo mật                                                      */}
          {/* ---------------------------------------------------------------- */}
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

          {/* ---------------------------------------------------------------- */}
          {/* Tab: Xác thực CCCD                                                */}
          {/* ---------------------------------------------------------------- */}
          {tab === 'cccd' && isResident && (
            <div className="fade-in">
              {/* Đang tải hồ sơ */}
              {dangTaiHoSo && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '2rem', color: 'var(--text-muted)' }}>
                  <RefreshCw className="w-5 h-5 spin" /> Đang tải hồ sơ cư dân…
                </div>
              )}

              {loiHoSo && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '1rem', marginBottom: '1.5rem' }}>
                  <AlertTriangle className="w-5 h-5" style={{ flexShrink: 0 }} />
                  <div>
                    <strong>Không tải được hồ sơ cư dân</strong>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem' }}>{loiHoSo}</p>
                  </div>
                </div>
              )}

              {hoSoCuDan && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
                  {/* Thẻ trạng thái xác thực */}
                  <div className="solid-panel" style={{ padding: '1.5rem' }}>
                    <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <ShieldCheck className="w-4 h-4" /> Trạng thái xác thực
                    </h3>
                    <TrangThaiXacThuc status={hoSoCuDan.verificationStatus} />

                    {/* Hiển thị căn hộ và CCCD đã đăng ký */}
                    <div style={{ marginTop: '1.25rem', display: 'grid', gap: '0.75rem' }}>
                      <ThongTinDong label="Căn hộ" value={`${hoSoCuDan.block} - ${hoSoCuDan.apartmentCode}`} />
                      <ThongTinDong label="Số CCCD đăng ký" value={hoSoCuDan.idCard} />
                      {hoSoCuDan.verifiedAt && (
                        <ThongTinDong label="Xác thực lúc" value={new Date(hoSoCuDan.verifiedAt).toLocaleString('vi-VN')} />
                      )}
                    </div>
                  </div>

                  {/* Thông tin CCCD đã xác thực hoặc form upload */}
                  {hoSoCuDan.verificationStatus === 'VERIFIED' ? (
                    <ThongTinCccdDaXacThuc profile={hoSoCuDan} onReverify={!hoSoCuDan.issueDate ? boSungMatSauCccd : undefined} />
                  ) : (
                    <div className="solid-panel" style={{ padding: '1.5rem' }}>
                      <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CreditCard className="w-4 h-4" /> Xác thực bằng CCCD
                      </h3>

                      {/* Khu vực upload ảnh */}
                      {!ketQuaOcr && (
                        <>
                          <div
                            id="cccd-upload-zone"
                            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem', marginBottom: '1rem' }}
                          >
                            <CccdImagePicker
                              id="cccd-front-upload-zone"
                              label="Mặt trước CCCD"
                              hint="Thông tin cá nhân, quê quán, nơi thường trú"
                              preview={anhMatTruoc}
                              onClick={() => fileMatTruocRef.current?.click()}
                            />
                            <CccdImagePicker
                              id="cccd-back-upload-zone"
                              label="Mặt sau CCCD"
                              hint="Ngày cấp và ngày hết hạn"
                              preview={anhMatSau}
                              onClick={() => fileMatSauRef.current?.click()}
                            />
                          </div>
                          <input
                            ref={fileMatTruocRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            capture="environment"
                            style={{ display: 'none' }}
                            onChange={e => chonFile(e, 'front')}
                            id="cccd-front-file-input"
                          />
                          <input
                            ref={fileMatSauRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            capture="environment"
                            style={{ display: 'none' }}
                            onChange={e => chonFile(e, 'back')}
                            id="cccd-back-file-input"
                          />

                          {(fileMatTruoc || fileMatSau) && (
                            <div style={{ display: 'grid', gap: '0.35rem', marginBottom: '0.75rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              {fileMatTruoc && <div><Eye className="w-4 h-4" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />Mặt trước: {fileMatTruoc.name} ({(fileMatTruoc.size / 1024).toFixed(0)} KB)</div>}
                              {fileMatSau && <div><Eye className="w-4 h-4" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />Mặt sau: {fileMatSau.name} ({(fileMatSau.size / 1024).toFixed(0)} KB)</div>}
                            </div>
                          )}

                          {loiOcr && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
                              <XCircle className="w-4 h-4" style={{ flexShrink: 0 }} /> {loiOcr}
                            </div>
                          )}

                          <button
                            id="btn-gui-ocr"
                            className="btn btn-primary w-full"
                            onClick={guiOcrCccd}
                            disabled={!fileMatTruoc || !fileMatSau || dangOcr}
                          >
                            {dangOcr ? (
                              <><RefreshCw className="w-4 h-4 spin" /> Đang nhận diện CCCD…</>
                            ) : (
                              <><ChevronRight className="w-4 h-4" /> Nhận diện CCCD</>
                            )}
                          </button>
                        </>
                      )}

                      {/* Kết quả OCR để cư dân kiểm tra */}
                      {ketQuaOcr && (
                        <div className="fade-in">
                          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Eye className="w-4 h-4" /> Kiểm tra thông tin trước khi xác nhận
                          </p>
                          <div style={{ background: 'var(--primary-light)', color: 'var(--text-secondary)', borderRadius: 'var(--radius-md)', padding: '0.75rem 0.9rem', marginBottom: '1rem', fontSize: '0.8rem', lineHeight: 1.45 }}>
                            OCR có thể nhận diện sai một vài ký tự. Bạn có thể sửa trực tiếp quê quán và nơi thường trú trước khi xác nhận.
                          </div>
                          <div style={{ display: 'grid', gap: '0.6rem', marginBottom: '1.25rem' }}>
                            <ThongTinDong label="Số CCCD" value={ketQuaOcr.citizenId} />
                            <ThongTinDong label="Họ và tên" value={ketQuaOcr.fullName} />
                            <ThongTinDong label="Ngày sinh" value={formatDate(ketQuaOcr.dateOfBirth)} />
                            <ThongTinDong label="Giới tính" value={mapGioiTinh(ketQuaOcr.gender)} />
                            <ThongTinDong label="Quốc tịch" value={ketQuaOcr.nationality} />
                            <TruongVanBanOcr label="Quê quán" value={ketQuaOcr.hometown} onChange={value => suaVanBanOcr('hometown', value)} />
                            <TruongVanBanOcr label="Nơi thường trú" value={ketQuaOcr.address} onChange={value => suaVanBanOcr('address', value)} />
                            <ThongTinDong label="Ngày cấp" value={formatDate(ketQuaOcr.issueDate)} />
                            <ThongTinDong label="Ngày hết hạn" value={formatDate(ketQuaOcr.expiryDate)} />
                          </div>

                          {loiXacNhan && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
                              <XCircle className="w-4 h-4" style={{ flexShrink: 0 }} /> {loiXacNhan}
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button
                              className="btn btn-secondary"
                              onClick={guiOcrCccd}
                              disabled={!fileMatTruoc || !fileMatSau || dangOcr || dangXacNhan}
                            >
                              <RefreshCw className="w-4 h-4" /> Quét lại
                            </button>
                            <button
                              className="btn btn-secondary"
                              style={{ flex: 1 }}
                              onClick={lamLaiCccd}
                              disabled={dangOcr || dangXacNhan}
                            >
                              Chụp lại
                            </button>
                            <button
                              id="btn-xac-nhan-cccd"
                              className="btn btn-primary"
                              style={{ flex: 1 }}
                              onClick={xacNhanThongTin}
                              disabled={dangXacNhan}
                            >
                              {dangXacNhan ? (
                                <><RefreshCw className="w-4 h-4 spin" /> Đang xác nhận…</>
                              ) : (
                                <><CheckCircle2 className="w-4 h-4" /> Xác nhận thông tin</>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* Tab: Khuôn mặt của tôi                                            */}
          {/* ---------------------------------------------------------------- */}
          {tab === 'face' && isResident && (
            <div className="fade-in">
              <DangKyKhuonMat />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------------
// Component phụ
// -------------------------------------------------------------------------

/** Badge trạng thái xác thực với màu và icon tương ứng. */
function TrangThaiXacThuc({ status }: { status: VerificationStatus }) {
  const map: Record<VerificationStatus, { icon: React.ReactNode; label: string; color: string; bg: string }> = {
    NOT_VERIFIED: {
      icon: <AlertTriangle className="w-5 h-5" />,
      label: 'Chưa xác thực thông tin',
      color: '#ea580c',
      bg: 'rgba(234, 88, 12, 0.1)',
    },
    PENDING_VERIFICATION: {
      icon: <Clock className="w-5 h-5" />,
      label: 'Đang xác thực',
      color: '#ca8a04',
      bg: 'rgba(202, 138, 4, 0.1)',
    },
    VERIFIED: {
      icon: <CheckCircle2 className="w-5 h-5" />,
      label: 'Đã xác thực',
      color: '#16a34a',
      bg: 'rgba(22, 163, 74, 0.1)',
    },
    VERIFICATION_FAILED: {
      icon: <XCircle className="w-5 h-5" />,
      label: 'Xác thực thất bại',
      color: '#dc2626',
      bg: 'rgba(220, 38, 38, 0.1)',
    },
  };

  const { icon, label, color, bg } = map[status] ?? map.NOT_VERIFIED;
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: '0.6rem',
      padding: '0.6rem 1rem', borderRadius: 'var(--radius-md)',
      background: bg, color, fontWeight: 600, fontSize: '0.9rem',
    }}>
      {icon} {label}
    </div>
  );
}

/** Dòng hiển thị label + value trong bảng thông tin. */
function ThongTinDong({ label, value }: { label: string; value?: string | null }) {
  return (
    <div style={{ display: 'flex', gap: '0.5rem', fontSize: '0.875rem' }}>
      <span style={{ color: 'var(--text-muted)', minWidth: 120, flexShrink: 0 }}>{label}:</span>
      <span style={{ color: 'var(--text-primary)', fontWeight: 500, wordBreak: 'break-word' }}>
        {value ?? <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>—</span>}
      </span>
    </div>
  );
}

/** Ô chọn và xem trước một mặt của CCCD. */
function CccdImagePicker({
  id,
  label,
  hint,
  preview,
  onClick,
}: {
  id: string;
  label: string;
  hint: string;
  preview: string | null;
  onClick: () => void;
}) {
  return (
    <div
      id={id}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onClick(); }}
      style={{
        border: `2px dashed ${preview ? 'var(--primary-color)' : 'var(--surface-border)'}`,
        borderRadius: 'var(--radius-lg)',
        minHeight: 190,
        padding: '1rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        cursor: 'pointer',
        transition: 'all 0.2s',
        background: preview ? 'transparent' : 'var(--surface-hover)',
      }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--primary-color)')}
      onMouseLeave={e => (e.currentTarget.style.borderColor = preview ? 'var(--primary-color)' : 'var(--surface-border)')}
    >
      {preview ? (
        <img src={preview} alt={`Ảnh ${label}`} style={{ maxHeight: 155, maxWidth: '100%', borderRadius: 'var(--radius-md)', objectFit: 'contain' }} />
      ) : (
        <Upload className="w-9 h-9" style={{ marginBottom: '0.65rem', color: 'var(--text-muted)' }} />
      )}
      <strong style={{ marginTop: preview ? '0.65rem' : 0, color: 'var(--text-primary)', fontSize: '0.875rem' }}>{label}</strong>
      <span style={{ marginTop: '0.25rem', color: 'var(--text-muted)', fontSize: '0.75rem', lineHeight: 1.4 }}>{hint}</span>
      <span style={{ marginTop: '0.35rem', color: 'var(--primary-color)', fontSize: '0.75rem', fontWeight: 600 }}>{preview ? 'Bấm để đổi ảnh' : 'Bấm để chọn ảnh'}</span>
    </div>
  );
}

/** Trường văn bản OCR có thể chỉnh sửa trước khi gửi xác nhận. */
function TruongVanBanOcr({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: string | null;
  onChange: (value: string) => void;
}) {
  return (
    <label style={{ display: 'grid', gridTemplateColumns: '120px minmax(0, 1fr)', alignItems: 'start', gap: '0.5rem', fontSize: '0.875rem' }}>
      <span style={{ color: 'var(--text-muted)', paddingTop: '0.65rem' }}>{label}:</span>
      <textarea
        className="form-input"
        rows={2}
        value={value ?? ''}
        onChange={e => onChange(e.target.value)}
        placeholder="Chưa nhận diện được"
        aria-label={label}
        style={{ minHeight: 42, resize: 'vertical', lineHeight: 1.45 }}
      />
    </label>
  );
}

/** Panel thông tin CCCD đã xác thực thành công. */
function ThongTinCccdDaXacThuc({ profile, onReverify }: { profile: ResidentProfile; onReverify?: () => void }) {
  return (
    <div className="solid-panel" style={{ padding: '1.5rem' }}>
      <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <ShieldCheck className="w-4 h-4" style={{ color: '#16a34a' }} /> Thông tin CCCD đã xác thực
      </h3>
      <div style={{ display: 'grid', gap: '0.75rem' }}>
        <ThongTinDong label="Họ và tên" value={profile.fullName} />
        <ThongTinDong label="Ngày sinh" value={formatDate(profile.dateOfBirth)} />
        <ThongTinDong label="Giới tính" value={mapGioiTinh(profile.gender)} />
        <ThongTinDong label="Quốc tịch" value={profile.nationality} />
        <ThongTinDong label="Quê quán" value={profile.hometown} />
        <ThongTinDong label="Nơi thường trú" value={profile.address} />
        <ThongTinDong label="Ngày cấp" value={formatDate(profile.issueDate)} />
        {profile.expiryDate && <ThongTinDong label="Ngày hết hạn" value={formatDate(profile.expiryDate)} />}
      </div>
      {onReverify && (
        <button className="btn btn-secondary" style={{ marginTop: '1.25rem', width: '100%' }} onClick={onReverify}>
          <RefreshCw className="w-4 h-4" /> Bổ sung ảnh hai mặt CCCD
        </button>
      )}
    </div>
  );
}

// -------------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------------

function formatDate(d: string | null | undefined): string | null {
  if (!d) return null;
  try {
    return new Date(d).toLocaleDateString('vi-VN');
  } catch {
    return d;
  }
}

/**
 * Sửa các lỗi trình bày thường gặp khi OCR trả về nhiều box chữ.
 * Không sửa chính tả/tên địa danh vì không có đủ dữ liệu để tự suy đoán.
 */
function chuanHoaVanBanOcr(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\.(?=[A-Za-zÀ-ỹ])/g, '. ')
    .replace(/([a-zà-ỹ])(\d)/g, '$1 $2')
    .trim();
  return cleaned || null;
}

function chuanHoaKetQuaOcr(result: CccdOcrResult): CccdOcrResult {
  return {
    ...result,
    hometown: chuanHoaVanBanOcr(result.hometown),
    address: chuanHoaVanBanOcr(result.address),
  };
}

function mapGioiTinh(g: string | null | undefined): string | null {
  if (!g) return null;
  if (g === 'MALE') return 'Nam';
  if (g === 'FEMALE') return 'Nữ';
  return g;
}
