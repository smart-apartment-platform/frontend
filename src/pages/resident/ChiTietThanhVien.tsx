import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, KeyRound, RefreshCw, ScanFace, Send, Trash2, UserRound, X } from 'lucide-react';
import { hoGiaDinhApi, type HoGiaDinhView, type MaMoi } from '../../api/hoGiaDinh';
import { facesApiFor } from '../../api/faces';
import { DangKyKhuonMat } from '../../components/DangKyKhuonMat';
import { Alert, LoadingState, useConfirm, useToast } from '../../components/ui';
import { Empty, PageHeader, Panel, Status } from './ui';
import '../../styles/cu-dan.css';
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
  const [dangKy, setDangKy] = useState(false);
  const [maMoi, setMaMoi] = useState<MaMoi | null>(null);
  const [dangXoa, setDangXoa] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const tai = useCallback(() => hoGiaDinhApi.xem().then(v => { setHo(v); setLoiTai(''); }).catch(err => setLoiTai(loi(err, 'Không tải được hộ gia đình.'))), []);
  useEffect(() => { void tai(); }, [tai]);

  const m = ho?.members.find(x => x.memberId === memberId);
  const quayLai = <div><Link to="/resident/ho-gia-dinh" className="btn btn-ghost btn-sm"><ArrowLeft className="w-4 h-4" /> Thành viên hộ</Link></div>;

  if (loiTai) return <div className="fade-in stack-lg">{quayLai}<Alert tone="danger" action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void tai()}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>{loiTai}</Alert></div>;
  if (!ho) return <div className="fade-in stack-lg">{quayLai}<LoadingState /></div>;
  if (!m) return <div className="fade-in stack-lg">{quayLai}<Panel><Empty icon={<UserRound className="w-5 h-5" />}>Không tìm thấy thành viên này trong sổ hộ.</Empty></Panel></div>;

  const coQuyen = ho.laChuHo && !!m.residentId;
  const quanLyMat = m.laToi || coQuyen;
  // Xóa không cần hồ sơ (backend cho chủ hộ xóa cả người chỉ có tên); mời thì cần, vì mã gắn vào hồ sơ.
  const coTheXoa = ho.laChuHo && !m.isHead && !m.coTaiKhoan;
  const coTheMoi = coQuyen && coTheXoa;
  // Chính mình → /me; người khác → API sổ hộ theo memberId.
  const matMemberId = m.laToi ? undefined : m.memberId;

  async function xoaKhuonMat() {
    if (!m || !(await confirm({ title: `Xóa toàn bộ ảnh khuôn mặt của ${m.fullName}?`, message: 'Camera ở cổng sẽ không nhận diện được người này cho tới khi đăng ký lại.', confirmText: 'Xóa khuôn mặt', tone: 'danger' }))) return;
    try { const { deleted } = await facesApiFor(matMemberId).remove(); toast.success(`Đã xóa ${deleted} ảnh khuôn mặt của ${m.fullName}.`); await tai(); }
    catch (err) { toast.error(loi(err, 'Không xóa được khuôn mặt.')); }
  }

  async function moiTaoTaiKhoan() {
    if (!m) return;
    try { setMaMoi(await hoGiaDinhApi.moi(m.memberId)); }
    catch (err) { toast.error(loi(err, 'Không tạo được mã mời.')); }
  }

  async function xoaThanhVien() {
    if (!m || !(await confirm({ title: `Xóa ${m.fullName} khỏi sổ hộ?`, message: 'Khuôn mặt đã đăng ký cũng bị xóa; không hoàn tác được.', confirmText: 'Xóa khỏi sổ hộ', tone: 'danger' }))) return;
    setDangXoa(true);
    try { await hoGiaDinhApi.xoa(m.memberId); toast.success(`Đã xóa ${m.fullName} khỏi sổ hộ.`); navigate('/resident/ho-gia-dinh'); }
    catch (err) { toast.error(loi(err, 'Không xóa được thành viên.')); setDangXoa(false); }
  }

  return <div className="fade-in stack-lg">
    {quayLai}
    <PageHeader title={m.fullName} icon={<UserRound className="w-5 h-5" />} sub={<>{quanHe(m)} · Căn hộ {ho.apartmentCode}{m.laToi && ' · Tài khoản của bạn'}</>} />

    <Panel title="Thông tin" icon={<UserRound className="w-4 h-4 text-accent" />}>
      <dl className="kv-grid m-0">
        {[['Họ tên', m.fullName], ['Quan hệ với chủ hộ', quanHe(m)], ['Ngày sinh', ngay(m.dob)], ['Hồ sơ cư dân', m.residentId ? 'Đã có' : 'Chỉ có tên trong sổ hộ']].map(([l, v]) => <div key={l}><dt>{l}</dt><dd className="m-0">{v}</dd></div>)}
      </dl>
    </Panel>

    <Panel title="Khuôn mặt" icon={<ScanFace className="w-4 h-4 text-accent" />}>
      <div className="stack">
        <div className="row">
          <Status tone={m.soAnhKhuonMat > 0 ? 'success' : 'warning'}>{m.soAnhKhuonMat > 0 ? `${m.soAnhKhuonMat} ảnh khuôn mặt` : 'Chưa có khuôn mặt'}</Status>
          <span className="text-sm text-muted flex-1">Dùng để camera ở cổng nhận diện khi ra vào.</span>
        </div>
        {quanLyMat && !dangKy && <div className="row cd-actions-stack">
          <button type="button" className="btn btn-primary" onClick={() => setDangKy(true)}><ScanFace className="w-4 h-4" /> {m.soAnhKhuonMat > 0 ? 'Đăng ký lại' : 'Đăng ký khuôn mặt'}</button>
          {m.soAnhKhuonMat > 0 && <button type="button" className="btn btn-outline-danger" onClick={() => void xoaKhuonMat()}>Xóa khuôn mặt</button>}
        </div>}
        {!quanLyMat && <p className="form-hint m-0">{m.residentId ? 'Chỉ chủ hộ mới đăng ký khuôn mặt thay cho thành viên.' : 'Thành viên này chưa có hồ sơ cư dân nên chưa đăng ký khuôn mặt được.'}</p>}
        {dangKy && <div className="cd-subsection stack">
          <div className="row justify-end"><button type="button" className="btn btn-secondary btn-sm" onClick={() => { setDangKy(false); void tai(); }}><X className="w-4 h-4" /> Đóng</button></div>
          <DangKyKhuonMat key={m.memberId} memberId={matMemberId} />
        </div>}
      </div>
    </Panel>

    <Panel title="Tài khoản" icon={<KeyRound className="w-4 h-4 text-accent" />}>
      <div className="stack">
        <div className="row">
          <Status tone={m.coTaiKhoan ? 'success' : 'primary'}>{m.coTaiKhoan ? 'Có tài khoản' : 'Chưa có tài khoản'}</Status>
          <span className="text-sm text-muted flex-1">{m.coTaiKhoan ? 'Thành viên tự đăng nhập để dùng ứng dụng cư dân.' : m.residentId ? 'Mã mời dùng ở trang Đăng ký tài khoản, kèm ngày sinh.' : 'Chưa có hồ sơ cư dân nên chưa mời được. Liên hệ ban quản lý để bổ sung hồ sơ.'}</span>
        </div>
        {coTheMoi && <div><button type="button" className="btn btn-secondary" onClick={() => void moiTaoTaiKhoan()}><Send className="w-4 h-4" /> Mời tạo tài khoản</button></div>}
        {maMoi && <div className="cd-invite">
          <div className="flex-1">
            <div className="text-sm">Mã mời</div>
            <div className="cd-code">{maMoi.code}</div>
            <div className="text-xs text-muted">Hết hạn {new Date(maMoi.expiresAt).toLocaleString('vi-VN')} · nhập ở trang Đăng ký tài khoản</div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => { void navigator.clipboard?.writeText(maMoi.code); toast.success('Đã sao chép mã mời.'); }}><Copy className="w-4 h-4" /> Sao chép</button>
        </div>}
      </div>
    </Panel>

    {coTheXoa && <section className="panel panel-body cd-danger-zone stack-sm">
      <h2 className="row gap-1 m-0 text-lg text-danger"><Trash2 className="w-4 h-4" /> Xóa thành viên</h2>
      <p className="text-sm text-muted m-0">Gỡ {m.fullName} khỏi sổ hộ. Khuôn mặt đã đăng ký cũng bị xóa; không hoàn tác được.</p>
      <div><button type="button" className="btn btn-outline-danger" disabled={dangXoa} onClick={() => void xoaThanhVien()}><Trash2 className="w-4 h-4" /> {dangXoa ? 'Đang xóa…' : 'Xóa khỏi sổ hộ'}</button></div>
    </section>}
  </div>;
}
