import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, KeyRound, ScanFace, Send, Trash2, UserRound, X } from 'lucide-react';
import { hoGiaDinhApi, type HoGiaDinhView, type MaMoi } from '../../api/hoGiaDinh';
import { facesApiFor } from '../../api/faces';
import { DangKyKhuonMat } from '../../components/DangKyKhuonMat';
import { Empty, PageHeader, Panel } from './ui';
import { loi, ngay, quanHe } from './hoGiaDinhNhan';

/**
 * Một người trong sổ hộ. Quyền giữ như danh sách cũ: chỉ chủ hộ thao tác trên người có hồ sơ
 * cư dân; mời/xóa chỉ với người chưa có tài khoản và không phải chủ hộ. Khuôn mặt của chính mình
 * đi qua API /me (ai cũng tự đăng ký được, như ở trang Hồ sơ).
 */
export function ResidentMemberDetailPage() {
  const { memberId = '' } = useParams();
  const navigate = useNavigate();
  const [ho, setHo] = useState<HoGiaDinhView | null>(null);
  const [loiTai, setLoiTai] = useState('');
  const [thongBao, setThongBao] = useState('');
  const [dangKy, setDangKy] = useState(false);
  const [maMoi, setMaMoi] = useState<MaMoi | null>(null);
  const [dangXoa, setDangXoa] = useState(false);

  const tai = useCallback(() => hoGiaDinhApi.xem().then(v => { setHo(v); setLoiTai(''); }).catch(err => setLoiTai(loi(err, 'Không tải được hộ gia đình.'))), []);
  useEffect(() => { void tai(); }, [tai]);

  const m = ho?.members.find(x => x.memberId === memberId);
  const quayLai = <div><Link to="/resident/ho-gia-dinh" className="btn btn-secondary" style={{ textDecoration: 'none' }}><ArrowLeft className="w-4 h-4" /> Thành viên hộ</Link></div>;

  if (loiTai) return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>{quayLai}<p style={{ color: 'var(--danger-color)' }}>{loiTai}</p></div>;
  if (!ho) return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>{quayLai}<Empty>Đang tải…</Empty></div>;
  if (!m) return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>{quayLai}<Empty>Không tìm thấy thành viên này trong sổ hộ.</Empty></div>;

  const coQuyen = ho.laChuHo && !!m.residentId;
  const quanLyMat = m.laToi || coQuyen;
  const coTheMoiXoa = coQuyen && !m.isHead && !m.coTaiKhoan;
  // Chính mình → /me; người khác → API sổ hộ theo memberId.
  const matMemberId = m.laToi ? undefined : m.memberId;

  async function xoaKhuonMat() {
    if (!m || !window.confirm(`Xóa toàn bộ ảnh khuôn mặt của ${m.fullName}?`)) return;
    setThongBao('');
    try { const { deleted } = await facesApiFor(matMemberId).remove(); setThongBao(`Đã xóa ${deleted} ảnh khuôn mặt của ${m.fullName}.`); await tai(); }
    catch (err) { setThongBao(loi(err, 'Không xóa được khuôn mặt.')); }
  }

  async function moiTaoTaiKhoan() {
    if (!m) return;
    setThongBao('');
    try { setMaMoi(await hoGiaDinhApi.moi(m.memberId)); }
    catch (err) { setThongBao(loi(err, 'Không tạo được mã mời.')); }
  }

  async function xoaThanhVien() {
    if (!m || !window.confirm(`Xóa ${m.fullName} khỏi sổ hộ? Khuôn mặt đã đăng ký cũng bị xóa.`)) return;
    setDangXoa(true); setThongBao('');
    try { await hoGiaDinhApi.xoa(m.memberId); navigate('/resident/ho-gia-dinh'); }
    catch (err) { setThongBao(loi(err, 'Không xóa được thành viên.')); setDangXoa(false); }
  }

  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
    {quayLai}
    <PageHeader title={m.fullName} sub={<>{quanHe(m)} · Căn hộ {ho.apartmentCode}{m.laToi && ' · Tài khoản của bạn'}</>} />
    {thongBao && <div style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>{thongBao}</div>}

    <Panel title="Thông tin" icon={<UserRound className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>
        {[['Họ tên', m.fullName], ['Quan hệ với chủ hộ', quanHe(m)], ['Ngày sinh', ngay(m.dob)], ['Hồ sơ cư dân', m.residentId ? 'Đã có' : 'Chỉ có tên trong sổ hộ']].map(([l, v]) => <div key={l}><small style={{ color: 'var(--text-muted)' }}>{l}</small><div style={{ fontWeight: 700, marginTop: '.2rem' }}>{v}</div></div>)}
      </div>
    </Panel>

    <Panel title="Khuôn mặt" icon={<ScanFace className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap' }}>
        <span className={`badge badge-${m.soAnhKhuonMat > 0 ? 'success' : 'warning'}`}>{m.soAnhKhuonMat > 0 ? `${m.soAnhKhuonMat} ảnh khuôn mặt` : 'Chưa có khuôn mặt'}</span>
        <small style={{ color: 'var(--text-muted)', flex: 1, minWidth: 180 }}>Dùng để camera ở cổng nhận diện khi ra vào.</small>
        {quanLyMat && !dangKy && <button type="button" className="btn btn-secondary" onClick={() => setDangKy(true)}><ScanFace className="w-4 h-4" /> {m.soAnhKhuonMat > 0 ? 'Đăng ký lại' : 'Đăng ký khuôn mặt'}</button>}
        {quanLyMat && m.soAnhKhuonMat > 0 && <button type="button" className="btn btn-secondary" onClick={() => void xoaKhuonMat()}>Xóa khuôn mặt</button>}
      </div>
      {!quanLyMat && <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '.75rem' }}>{m.residentId ? 'Chỉ chủ hộ mới đăng ký khuôn mặt thay cho thành viên.' : 'Thành viên này chưa có hồ sơ cư dân nên chưa đăng ký khuôn mặt được.'}</small>}
      {dangKy && <div style={{ marginTop: '1rem', borderTop: '1px solid var(--surface-border)', paddingTop: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '.75rem' }}><button type="button" className="btn btn-secondary" onClick={() => { setDangKy(false); void tai(); }}><X className="w-4 h-4" /> Đóng</button></div>
        <DangKyKhuonMat key={m.memberId} memberId={matMemberId} />
      </div>}
    </Panel>

    <Panel title="Tài khoản" icon={<KeyRound className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap' }}>
        <span className={`badge badge-${m.coTaiKhoan ? 'success' : 'primary'}`}>{m.coTaiKhoan ? 'Có tài khoản' : 'Chưa có tài khoản'}</span>
        <small style={{ color: 'var(--text-muted)', flex: 1, minWidth: 180 }}>{m.coTaiKhoan ? 'Thành viên tự đăng nhập để dùng ứng dụng cư dân.' : 'Mã mời dùng ở trang Đăng ký tài khoản, kèm ngày sinh.'}</small>
        {coTheMoiXoa && <button type="button" className="btn btn-secondary" onClick={() => void moiTaoTaiKhoan()}><Send className="w-4 h-4" /> Mời tạo tài khoản</button>}
      </div>
      {maMoi && <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap', padding: '.75rem', border: '1px dashed var(--primary-color)', borderRadius: 'var(--radius-md)', marginTop: '1rem' }}>
        <span style={{ flex: 1, minWidth: 200 }}>Mã mời: <b style={{ fontSize: '1.15rem', letterSpacing: '.12em' }}>{maMoi.code}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>Hết hạn {new Date(maMoi.expiresAt).toLocaleString('vi-VN')} · nhập ở trang Đăng ký tài khoản</small></span>
        <button type="button" className="btn btn-secondary" onClick={() => { void navigator.clipboard?.writeText(maMoi.code); setThongBao('Đã sao chép mã mời.'); }}><Copy className="w-4 h-4" /> Sao chép</button>
      </div>}
    </Panel>

    {coTheMoiXoa && <section className="glass-panel" style={{ padding: '1.25rem', border: '1px solid var(--danger-color)' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.5rem', color: 'var(--danger-color)' }}><Trash2 className="w-4 h-4" /> Xóa thành viên</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', marginBottom: '1rem' }}>Gỡ {m.fullName} khỏi sổ hộ. Khuôn mặt đã đăng ký cũng bị xóa; không hoàn tác được.</p>
      <button type="button" className="btn btn-secondary" style={{ color: 'var(--danger-color)' }} disabled={dangXoa} onClick={() => void xoaThanhVien()}><Trash2 className="w-4 h-4" /> {dangXoa ? 'Đang xóa…' : 'Xóa khỏi sổ hộ'}</button>
    </section>}
  </div>;
}
