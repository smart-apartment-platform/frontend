import { useState, useEffect, useRef } from 'react';
import {
  Save, Mail, ShieldCheck, Edit3, Shield, Key, User,
  RefreshCw, CheckCircle2, CreditCard, ChevronRight, Eye, ScanFace,
} from 'lucide-react';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';
import {
  residentsApi,
  type ResidentProfile,
  type CccdOcrResult,
} from '../api/residents';
import { DangKyKhuonMat } from '../components/DangKyKhuonMat';
import { Alert, Field, LoadingState, PageHeader, Panel, Tabs, useToast } from '../components/ui';
import { CccdImagePicker, ThongTinCccdDaXacThuc, ThongTinDong, TrangThaiXacThuc, TruongVanBanOcr } from './ProfileCccd';
import { ProfileChangeRequest } from './ProfileChangeRequest';
import { ProfileEmailNotification } from './ProfileEmailNotification';
import { PasswordPolicyHint } from '../components/PasswordPolicyHint';
import { loiMatKhau } from '../components/passwordPolicy';
import { chuanHoaKetQuaOcr, formatDate } from './profileCccdHelpers';
import '../styles/ho-so.css';

/**
 * Hồ sơ của người đang đăng nhập — đọc và ghi thẳng vào identity-service.
 * Với cư dân (role RESIDENT), hiển thị thêm tab "Xác thực CCCD" kết nối với
 * residence-service thông qua dịch vụ OCR nội bộ.
 */
export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<'info' | 'security' | 'cccd' | 'face'>('info');

  // --- Tab thông tin chung ---
  const [dangSua, setDangSua] = useState(false);
  const [form, setForm] = useState({ fullName: user?.fullName ?? '', email: user?.email ?? '', phone: '' });
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState('');

  // --- Tab bảo mật ---
  const [mk, setMk] = useState({ hienTai: '', moi: '', nhapLai: '' });
  const [dangDoiMk, setDangDoiMk] = useState(false);
  const [loiMk, setLoiMk] = useState('');

  // --- Tab xác thực CCCD ---
  const [hoSoCuDan, setHoSoCuDan] = useState<ResidentProfile | null>(null);
  const [dangTaiHoSo, setDangTaiHoSo] = useState(false);
  const [loiHoSo, setLoiHoSo] = useState('');
  // Tăng lên để tải lại hồ sơ cư dân sau khi lỗi (nút "Thử lại").
  const [lanTaiHoSo, setLanTaiHoSo] = useState(0);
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
  }, [isResident, hoSoCuDan, lanTaiHoSo]);

  useEffect(() => {
    if (hoSoCuDan && !dangSua) {
      setForm(current => ({ ...current, phone: hoSoCuDan.phone ?? '' }));
    }
  }, [hoSoCuDan, dangSua]);

  if (!user) return null;

  /** Email hien thi/sua: cu dan dung email HO SO (noi nhan thong bao), con lai dung email tai khoan. */
  const emailHoSo = isResident ? (hoSoCuDan?.email ?? user?.email ?? '') : (user?.email ?? '');
  const emailLech = isResident && !!hoSoCuDan?.email && !!user?.email
    && hoSoCuDan.email.trim().toLowerCase() !== user.email.trim().toLowerCase();

  const batDauSua = (focusEmail = false) => {
    if (!user) return;
    setForm({ fullName: user.fullName, email: emailHoSo, phone: hoSoCuDan?.phone ?? '' });
    setTab('info');
    setDangSua(true);
    if (focusEmail) window.setTimeout(() => document.getElementById('hs-email')?.focus(), 0);
  };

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
      toast.success('Đã cập nhật hồ sơ.');
    } catch (err) {
      setLoi(doiLoi(err));
    } finally {
      setDangLuu(false);
    }
  };

  const doiMatKhau = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoiMk('');
    const loiChinhSach = loiMatKhau(mk.moi, user.username);
    if (loiChinhSach) {
      setLoiMk(loiChinhSach);
      return;
    }
    if (mk.moi !== mk.nhapLai) {
      setLoiMk('Hai lần nhập mật khẩu mới không khớp.');
      return;
    }
    setDangDoiMk(true);
    try {
      await authApi.updateMe({ currentPassword: mk.hienTai, newPassword: mk.moi });
      setMk({ hienTai: '', moi: '', nhapLai: '' });
      toast.success('Đã đổi mật khẩu.');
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

  // [PL2 T06 - Trần Đoàn Khỏe] Đọc hai mặt CCCD bằng OCR để cư dân đối chiếu.
  const guiOcrCccd = async () => {
    if (!fileMatTruoc || !fileMatSau) {
      setLoiOcr('Vui lòng chọn đủ ảnh mặt trước và mặt sau CCCD.');
      return;
    }
    setDangOcr(true);
    setLoiOcr('');
    // Xóa kết quả lần đọc trước để tránh xác nhận nhầm thông tin cũ khi gửi lại hai ảnh.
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
    setLoiXacNhan('');
    // Nếu OCR chưa đọc được giới tính, dừng ở bước đối chiếu để cư dân tự chọn.
    if (ketQuaOcr.gender !== 'MALE' && ketQuaOcr.gender !== 'FEMALE') {
      setLoiXacNhan('Chưa đọc được giới tính từ ảnh CCCD. Vui lòng chọn Nam hoặc Nữ trước khi xác nhận.');
      return;
    }
    setDangXacNhan(true);
    try {
      // Gửi các trường cư dân đã kiểm tra trên biểu mẫu, kể cả những giá trị vừa sửa sau khi đọc ảnh.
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
      // Lấy hồ sơ đã lưu từ máy chủ để cập nhật cả thông tin cá nhân và trạng thái xác minh trên trang.
      setHoSoCuDan(capNhat);
      setKetQuaOcr(null);
      lamLaiCccd();
      toast.success('Xác thực CCCD thành công!');
    } catch (err) {
      setLoiXacNhan(doiLoi(err));
    } finally {
      setDangXacNhan(false);
    }
  };

  const chuCaiDau = user.username.slice(0, 1).toUpperCase();

  const TABS: { key: typeof tab; label: string; icon: React.ReactNode; show: boolean }[] = [
    { key: 'info', label: 'Thông tin chung', icon: <User className="w-4 h-4" />, show: true },
    { key: 'security', label: 'Bảo mật', icon: <Shield className="w-4 h-4" />, show: true },
    { key: 'cccd', label: 'Xác thực CCCD', icon: <CreditCard className="w-4 h-4" />, show: isResident },
    { key: 'face', label: 'Khuôn mặt của tôi', icon: <ScanFace className="w-4 h-4" />, show: isResident },
  ];

  return (
    <div className="fade-in stack-lg">
      <PageHeader
        title="Hồ sơ của tôi"
        subtitle="Thông tin tài khoản đăng nhập"
        actions={!dangSua && tab === 'info' && (
          <button className="btn btn-primary" onClick={() => batDauSua()}>
            <Edit3 className="w-4 h-4" /> Chỉnh sửa hồ sơ
          </button>
        )}
      />

      <section className="panel hs-card">
        <div className="hs-cover" />
        <div className="hs-head">
          <div className="hs-avatar" aria-hidden="true">{chuCaiDau}</div>
          <div className="hs-name">
            <h2>{user.fullName}</h2>
            <div className="row gap-1">
              {(user.roles.includes('ADMIN') ? ['ADMIN'] : user.roles).map(r => <span key={r} className="badge badge-primary">{r}</span>)}
              <span className="text-sm text-muted">@{user.username}</span>
            </div>
          </div>
        </div>

        <div className="hs-tabs">
          <Tabs aria-label="Mục hồ sơ" value={tab} onChange={setTab}
            items={TABS.filter(t => t.show).map(t => ({
              id: t.key,
              label: <>
                {t.icon} {t.label}
                {/* Chấm báo nếu CCCD chưa xác thực */}
                {t.key === 'cccd' && hoSoCuDan && hoSoCuDan.verificationStatus !== 'VERIFIED' && (
                  <span
                    className={`tab-dot ${hoSoCuDan.verificationStatus === 'VERIFICATION_FAILED' ? 'danger' : ''}`}
                    aria-label="Chưa xác thực"
                  />
                )}
              </>,
            }))} />
        </div>

        <div className="hs-body">
          {/* ---------------------------------------------------------------- */}
          {/* Tab: Thông tin chung                                              */}
          {/* ---------------------------------------------------------------- */}
          {tab === 'info' && (
            <form onSubmit={luuHoSo} className="fade-in">
              <div className="hs-grid">
                <Panel title="Danh tính" icon={<User className="w-4 h-4" />}>
                  <Field label="Tên đăng nhập" htmlFor="hs-username">
                    <input id="hs-username" className="form-input" value={user.username} disabled />
                  </Field>
                  <Field label="Họ và tên" htmlFor="hs-fullname" required={dangSua}>
                    <input
                      id="hs-fullname"
                      className="form-input"
                      value={dangSua ? form.fullName : user.fullName}
                      onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))}
                      disabled={!dangSua}
                      required
                    />
                  </Field>
                </Panel>

                <Panel title="Liên hệ" icon={<Mail className="w-4 h-4" />}>
                  <Field label="Email" htmlFor="hs-email">
                    <input
                      id="hs-email"
                      type="email"
                      className="form-input"
                      placeholder="chưa có"
                      value={dangSua ? form.email : emailHoSo}
                      onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                      disabled={!dangSua}
                    />
                    {isResident && (
                      <div className="form-hint">
                        Dùng để nhận thông báo và đặt lại mật khẩu. Lưu hồ sơ sẽ cập nhật cả email đăng nhập.
                        {emailLech && !dangSua && <> Email đăng nhập hiện là <b>{user.email}</b> — bấm "Chỉnh sửa hồ sơ" rồi lưu để đồng bộ.</>}
                      </div>
                    )}
                  </Field>
                  {isResident && (
                    <Field label="Số điện thoại" htmlFor="hs-phone" required>
                      <input
                        id="hs-phone"
                        type="tel"
                        inputMode="tel"
                        className="form-input"
                        placeholder="09xxxxxxxx"
                        pattern="0[0-9]{9}"
                        maxLength={10}
                        value={dangSua ? form.phone : (hoSoCuDan?.phone ?? '')}
                        onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                        disabled={!dangSua}
                        required
                      />
                    </Field>
                  )}
                  <p className="form-hint m-0">
                    {isResident
                      ? 'Số điện thoại được lưu vào hồ sơ cư dân và dùng để hoàn thiện đăng ký tạm trú.'
                      : 'Thông tin liên hệ của tài khoản được dùng để nhận các thông báo từ hệ thống.'}
                  </p>
                </Panel>
              </div>

              {loi && <div className="mt-6"><Alert tone="danger">{loi}</Alert></div>}

              {dangSua && (
                <div className="hs-form-actions fade-in">
                  <button type="button" className="btn btn-secondary" onClick={() => { setDangSua(false); setLoi(''); }}>Hủy bỏ</button>
                  <button type="submit" className="btn btn-primary" disabled={dangLuu}>
                    {dangLuu ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu…</> : <><Save className="w-4 h-4" /> Lưu thay đổi</>}
                  </button>
                </div>
              )}
            </form>
          )}
          {tab === 'info' && isResident && <ProfileEmailNotification email={emailHoSo} onDoiEmail={() => batDauSua(true)} />}
          {tab === 'info' && isResident && <ProfileChangeRequest profile={hoSoCuDan} />}

          {/* ---------------------------------------------------------------- */}
          {/* Tab: Bảo mật                                                      */}
          {/* ---------------------------------------------------------------- */}
          {tab === 'security' && (
            <form onSubmit={doiMatKhau} className="fade-in hs-narrow">
              <Panel title="Đổi mật khẩu" icon={<Key className="w-4 h-4" />}>
                <Field label="Mật khẩu hiện tại" htmlFor="mk-hien-tai" required>
                  <input id="mk-hien-tai" type="password" className="form-input" autoComplete="off" required
                    value={mk.hienTai} onChange={e => setMk(m => ({ ...m, hienTai: e.target.value }))} />
                </Field>
                <Field label="Mật khẩu mới" htmlFor="mk-moi" required>
                  <input id="mk-moi" type="password" className="form-input" autoComplete="new-password" minLength={8} required
                    value={mk.moi} onChange={e => setMk(m => ({ ...m, moi: e.target.value }))} />
                  <PasswordPolicyHint password={mk.moi} username={user.username} />
                </Field>
                <Field label="Nhập lại mật khẩu mới" htmlFor="mk-nhap-lai" required>
                  <input id="mk-nhap-lai" type="password" className="form-input" autoComplete="new-password" minLength={8} required
                    value={mk.nhapLai} onChange={e => setMk(m => ({ ...m, nhapLai: e.target.value }))} />
                </Field>

                <div className="stack-sm mt-6">
                  {loiMk && <Alert tone="danger">{loiMk}</Alert>}
                  <button type="submit" className="btn btn-primary btn-block" disabled={dangDoiMk}>
                    {dangDoiMk ? <><RefreshCw className="w-4 h-4 spin" /> Đang cập nhật…</> : 'Cập nhật mật khẩu'}
                  </button>
                </div>
              </Panel>
            </form>
          )}

          {/* ---------------------------------------------------------------- */}
          {/* Tab: Xác thực CCCD                                                */}
          {/* ---------------------------------------------------------------- */}
          {tab === 'cccd' && isResident && (
            <div className="fade-in stack">
              {dangTaiHoSo && <LoadingState label="Đang tải hồ sơ cư dân…" />}

              {loiHoSo && (
                <Alert
                  tone="danger"
                  title="Không tải được hồ sơ cư dân"
                  action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => setLanTaiHoSo(n => n + 1)}><RefreshCw className="w-4 h-4" /> Thử lại</button>}
                >
                  {loiHoSo}
                </Alert>
              )}

              {hoSoCuDan && (
                <div className="hs-grid">
                  {/* Thẻ trạng thái xác thực */}
                  <Panel title="Trạng thái xác thực" icon={<ShieldCheck className="w-4 h-4" />}>
                    <div className="stack">
                      <div><TrangThaiXacThuc status={hoSoCuDan.verificationStatus} /></div>
                      {/* Hiển thị căn hộ và CCCD đã đăng ký */}
                      <div className="stack-sm">
                        <ThongTinDong label="Căn hộ" value={`${hoSoCuDan.block} - ${hoSoCuDan.apartmentCode}`} />
                        <ThongTinDong label="Số CCCD đăng ký" value={hoSoCuDan.idCard} />
                        {hoSoCuDan.verifiedAt && (
                          <ThongTinDong label="Xác thực lúc" value={new Date(hoSoCuDan.verifiedAt).toLocaleString('vi-VN')} />
                        )}
                      </div>
                    </div>
                  </Panel>

                  {/* Thông tin CCCD đã xác thực hoặc form upload */}
                  {hoSoCuDan.verificationStatus === 'VERIFIED' ? (
                    <ThongTinCccdDaXacThuc profile={hoSoCuDan} onReverify={!hoSoCuDan.issueDate ? boSungMatSauCccd : undefined} />
                  ) : (
                    <Panel title="Xác thực bằng CCCD" icon={<CreditCard className="w-4 h-4" />}>
                      {/* Khu vực upload ảnh */}
                      {!ketQuaOcr && (
                        <div className="stack">
                          <p className="text-sm text-secondary m-0">
                            Chụp hoặc chọn ảnh <strong>hai mặt</strong> CCCD gắn chip, rõ nét, không lóa. Mỗi ảnh tối đa 5 MB.
                          </p>
                          <div id="cccd-upload-zone" className="hs-picker-grid">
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
                            hidden
                            onChange={e => chonFile(e, 'front')}
                            id="cccd-front-file-input"
                            aria-label="Chọn ảnh mặt trước CCCD"
                          />
                          <input
                            ref={fileMatSauRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            capture="environment"
                            hidden
                            onChange={e => chonFile(e, 'back')}
                            id="cccd-back-file-input"
                            aria-label="Chọn ảnh mặt sau CCCD"
                          />

                          {(fileMatTruoc || fileMatSau) && (
                            <div className="hs-file-list">
                              {fileMatTruoc && <div><Eye className="w-4 h-4" />Mặt trước: {fileMatTruoc.name} ({(fileMatTruoc.size / 1024).toFixed(0)} KB)</div>}
                              {fileMatSau && <div><Eye className="w-4 h-4" />Mặt sau: {fileMatSau.name} ({(fileMatSau.size / 1024).toFixed(0)} KB)</div>}
                            </div>
                          )}

                          {loiOcr && <Alert tone="danger">{loiOcr}</Alert>}

                          <button
                            id="btn-gui-ocr"
                            type="button"
                            className="btn btn-primary btn-block btn-lg"
                            onClick={guiOcrCccd}
                            disabled={!fileMatTruoc || !fileMatSau || dangOcr}
                          >
                            {dangOcr ? (
                              <><RefreshCw className="w-4 h-4 spin" /> Đang nhận diện CCCD…</>
                            ) : (
                              <><ChevronRight className="w-4 h-4" /> Nhận diện CCCD</>
                            )}
                          </button>
                        </div>
                      )}

                      {/* Kết quả OCR để cư dân kiểm tra */}
                      {ketQuaOcr && (
                        <div className="fade-in stack">
                          <Alert tone="info" title="Kiểm tra thông tin trước khi xác nhận">
                            OCR có thể nhận diện sai một vài ký tự. Bạn có thể sửa trực tiếp quê quán và nơi thường trú trước khi xác nhận.
                          </Alert>
                          <div className="stack-sm">
                            <ThongTinDong label="Số CCCD" value={ketQuaOcr.citizenId} />
                            <ThongTinDong label="Họ và tên" value={ketQuaOcr.fullName} />
                            <ThongTinDong label="Ngày sinh" value={formatDate(ketQuaOcr.dateOfBirth)} />
                            <label className="hs-kv-line">
                              <span className="hs-kv-label-pad">Giới tính</span>
                              <select
                                className="form-input"
                                value={ketQuaOcr.gender ?? ''}
                                onChange={e => {
                                  setKetQuaOcr(prev => prev ? { ...prev, gender: e.target.value || null } : prev);
                                  setLoiXacNhan('');
                                }}
                                aria-label="Giới tính trên CCCD"
                              >
                                <option value="">Chưa nhận diện được — vui lòng chọn</option>
                                <option value="MALE">Nam</option>
                                <option value="FEMALE">Nữ</option>
                              </select>
                            </label>
                            <ThongTinDong label="Quốc tịch" value={ketQuaOcr.nationality} />
                            <TruongVanBanOcr label="Quê quán" value={ketQuaOcr.hometown} onChange={value => suaVanBanOcr('hometown', value)} />
                            <TruongVanBanOcr label="Nơi thường trú" value={ketQuaOcr.address} onChange={value => suaVanBanOcr('address', value)} />
                            <ThongTinDong label="Ngày cấp" value={formatDate(ketQuaOcr.issueDate)} />
                            <ThongTinDong label="Ngày hết hạn" value={formatDate(ketQuaOcr.expiryDate)} />
                          </div>

                          {loiXacNhan && <Alert tone="danger">{loiXacNhan}</Alert>}

                          <div className="row">
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={guiOcrCccd}
                              disabled={!fileMatTruoc || !fileMatSau || dangOcr || dangXacNhan}
                            >
                              <RefreshCw className="w-4 h-4" /> Quét lại
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary flex-1"
                              onClick={lamLaiCccd}
                              disabled={dangOcr || dangXacNhan}
                            >
                              Chụp lại
                            </button>
                            <button
                              id="btn-xac-nhan-cccd"
                              type="button"
                              className="btn btn-primary flex-1"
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
                    </Panel>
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
      </section>
    </div>
  );
}
