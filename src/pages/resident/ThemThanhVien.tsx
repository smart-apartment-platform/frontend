import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { hoGiaDinhApi, type ThemThanhVienInput } from '../../api/hoGiaDinh';
import { Empty, PageHeader, Panel } from './ui';
import { NHAN_QUAN_HE, loi } from './hoGiaDinhNhan';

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

  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
    <div><Link to="/resident/ho-gia-dinh" className="btn btn-secondary" style={{ textDecoration: 'none' }}><ArrowLeft className="w-4 h-4" /> Thành viên hộ</Link></div>
    <PageHeader title="Thêm thành viên" sub="Người được thêm sẽ có trong sổ hộ; sau đó có thể đăng ký khuôn mặt hoặc mời tạo tài khoản." />
    {thongBao && <p role="alert" style={{ color: 'var(--danger-color)', margin: 0 }}>{thongBao}</p>}
    {laChuHo === null ? <Empty>Đang tải…</Empty> : !laChuHo ? <Empty>Chỉ chủ hộ mới thêm được thành viên.</Empty> :
      <Panel title="Thông tin thành viên" icon={<UserPlus className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>
        <form onSubmit={them} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '.75rem' }}>
          <label className="form-group">Họ tên<input className="form-input" required maxLength={100} value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} /></label>
          <label className="form-group">Quan hệ với chủ hộ<select className="form-input" value={form.relation} onChange={e => setForm({ ...form, relation: e.target.value })}>{Object.entries(NHAN_QUAN_HE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="form-group">Ngày sinh<input className="form-input" type="date" required max={new Date().toISOString().slice(0, 10)} value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} /></label>
          <label className="form-group">Giới tính<select className="form-input" value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value as 'MALE' | 'FEMALE' })}><option value="MALE">Nam</option><option value="FEMALE">Nữ</option></select></label>
          <label className="form-group">CCCD (nếu có)<input className="form-input" pattern="[0-9]{9}|[0-9]{12}" value={form.idCard} onChange={e => setForm({ ...form, idCard: e.target.value })} placeholder="Trẻ em có thể bỏ trống" /></label>
          <label className="form-group">Số điện thoại (nếu có)<input className="form-input" pattern="0[0-9]{9}" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '.5rem' }}>
            <button className="btn btn-primary" type="submit" disabled={dangLuu}>{dangLuu ? 'Đang lưu…' : 'Thêm vào sổ hộ'}</button>
            <Link to="/resident/ho-gia-dinh" className="btn btn-secondary" style={{ textDecoration: 'none' }}>Hủy</Link>
          </div>
        </form>
      </Panel>}
  </div>;
}
