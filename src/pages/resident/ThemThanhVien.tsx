import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus, Users } from 'lucide-react';
import { hoGiaDinhApi, type ThemThanhVienInput } from '../../api/hoGiaDinh';
import { Alert, Field, LoadingState } from '../../components/ui';
import { Empty, PageHeader, Panel } from './ui';
import '../../styles/cu-dan.css';
import { NHAN_QUAN_HE, loi } from './hoGiaDinhNhan';
import { ngayDiaPhuong } from '../../utils/ngay';

const FORM_TRONG: ThemThanhVienInput = { fullName: '', relation: 'CHILD', dob: '', gender: 'MALE', idCard: '', phone: '' };

/** Chủ hộ thêm người vào sổ hộ; lưu xong quay về danh sách. */
export function ResidentAddMemberPage() {
  const navigate = useNavigate();
  const [laChuHo, setLaChuHo] = useState<boolean | null>(null);
  const [form, setForm] = useState<ThemThanhVienInput>(FORM_TRONG);
  const [dangLuu, setDangLuu] = useState(false);
  const [thongBao, setThongBao] = useState('');

  useEffect(() => { hoGiaDinhApi.xem().then(v => setLaChuHo(v.laChuHo)).catch(err => { setLaChuHo(false); setThongBao(loi(err, 'Không tải được hộ gia đình.')); }); }, []);

  async function them(e: FormEvent) {
    e.preventDefault(); setDangLuu(true); setThongBao('');
    try {
      await hoGiaDinhApi.them({ ...form, idCard: form.idCard?.trim() || undefined, phone: form.phone?.trim() || undefined });
      navigate('/resident/ho-gia-dinh');
    } catch (err) { setThongBao(loi(err, 'Không thêm được thành viên.')); setDangLuu(false); }
  }

  return <div className="fade-in stack-lg">
    <div><Link to="/resident/ho-gia-dinh" className="btn btn-ghost btn-sm"><ArrowLeft className="w-4 h-4" /> Thành viên hộ</Link></div>
    <PageHeader title="Thêm thành viên" icon={<UserPlus className="w-5 h-5" />} sub="Người được thêm sẽ có trong sổ hộ; sau đó có thể đăng ký khuôn mặt hoặc mời tạo tài khoản." />
    {thongBao && <Alert tone="danger">{thongBao}</Alert>}
    {laChuHo === null ? <LoadingState /> : !laChuHo ? <Panel><Empty icon={<Users className="w-5 h-5" />}>Chỉ chủ hộ mới thêm được thành viên.</Empty></Panel> :
      <Panel title="Thông tin thành viên" icon={<UserPlus className="w-4 h-4 text-accent" />}>
        <form onSubmit={them} className="form-grid">
          <Field label="Họ tên" htmlFor="cd-m-name" required><input id="cd-m-name" className="form-input" required maxLength={100} value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} /></Field>
          <Field label="Quan hệ với chủ hộ" htmlFor="cd-m-rel"><select id="cd-m-rel" className="form-input" value={form.relation} onChange={e => setForm({ ...form, relation: e.target.value })}>{Object.entries(NHAN_QUAN_HE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Ngày sinh" htmlFor="cd-m-dob" required><input id="cd-m-dob" className="form-input" type="date" required max={ngayDiaPhuong()} value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} /></Field>
          <Field label="Giới tính" htmlFor="cd-m-gender"><select id="cd-m-gender" className="form-input" value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value as 'MALE' | 'FEMALE' })}><option value="MALE">Nam</option><option value="FEMALE">Nữ</option></select></Field>
          <Field label="CCCD (nếu có)" htmlFor="cd-m-cccd"><input id="cd-m-cccd" className="form-input" inputMode="numeric" pattern="[0-9]{9}|[0-9]{12}" value={form.idCard} onChange={e => setForm({ ...form, idCard: e.target.value })} placeholder="Trẻ em có thể bỏ trống" /></Field>
          <Field label="Số điện thoại (nếu có)" htmlFor="cd-m-phone"><input id="cd-m-phone" className="form-input" type="tel" inputMode="numeric" pattern="0[0-9]{9}" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
          <div className="row span-2 cd-actions-stack">
            <button className="btn btn-primary" type="submit" disabled={dangLuu}>{dangLuu ? 'Đang lưu…' : 'Thêm vào sổ hộ'}</button>
            <Link to="/resident/ho-gia-dinh" className="btn btn-secondary">Hủy</Link>
          </div>
        </form>
      </Panel>}
  </div>;
}
