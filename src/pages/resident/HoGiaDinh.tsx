import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Copy, Plus, ScanFace, Send, Trash2, Users, X } from 'lucide-react';
import { hoGiaDinhApi, type HoGiaDinhView, type MaMoi, type ThanhVienHo, type ThemThanhVienInput } from '../../api/hoGiaDinh';
import { facesApiFor } from '../../api/faces';
import { DangKyKhuonMat } from '../../components/DangKyKhuonMat';

const NHAN_QUAN_HE: Record<string, string> = {
  SPOUSE: 'Vợ/chồng', CHILD: 'Con', PARENT: 'Bố/mẹ', SIBLING: 'Anh/chị/em', GRANDPARENT: 'Ông/bà',
  GRANDCHILD: 'Cháu', RELATIVE: 'Họ hàng', TENANT: 'Người thuê', OTHER: 'Khác',
};

const FORM_TRONG: ThemThanhVienInput = { fullName: '', relation: 'CHILD', dob: '', gender: 'MALE', idCard: '', phone: '' };

function loi(err: unknown, macDinh: string) { return err instanceof Error ? err.message : macDinh; }
function ngay(v: string) { return new Date(`${v}T00:00:00`).toLocaleDateString('vi-VN'); }

/** Thành viên hộ gia đình của cư dân. Chủ hộ thêm/xóa thành viên và đăng ký khuôn mặt thay. */
export function HoGiaDinh() {
  const [ho, setHo] = useState<HoGiaDinhView | null>(null);
  const [loiTai, setLoiTai] = useState('');
  const [thongBao, setThongBao] = useState('');
  const [moForm, setMoForm] = useState(false);
  const [form, setForm] = useState<ThemThanhVienInput>(FORM_TRONG);
  const [dangLuu, setDangLuu] = useState(false);
  const [dangKyCho, setDangKyCho] = useState<ThanhVienHo | null>(null);
  const [maMoi, setMaMoi] = useState<{ ten: string; ma: MaMoi } | null>(null);

  const tai = () => hoGiaDinhApi.xem().then(v => { setHo(v); setLoiTai(''); }).catch(err => setLoiTai(loi(err, 'Không tải được hộ gia đình.')));
  useEffect(() => { void tai(); }, []);

  async function them(e: FormEvent) {
    e.preventDefault(); setDangLuu(true); setThongBao('');
    try {
      await hoGiaDinhApi.them({ ...form, idCard: form.idCard?.trim() || undefined, phone: form.phone?.trim() || undefined });
      setForm(FORM_TRONG); setMoForm(false); setThongBao('Đã thêm thành viên.'); await tai();
    } catch (err) { setThongBao(loi(err, 'Không thêm được thành viên.')); }
    finally { setDangLuu(false); }
  }

  async function xoaThanhVien(m: ThanhVienHo) {
    if (!window.confirm(`Xóa ${m.fullName} khỏi sổ hộ? Khuôn mặt đã đăng ký cũng bị xóa.`)) return;
    setThongBao('');
    try { await hoGiaDinhApi.xoa(m.memberId); setThongBao(`Đã xóa ${m.fullName} khỏi sổ hộ.`); if (dangKyCho?.memberId === m.memberId) setDangKyCho(null); await tai(); }
    catch (err) { setThongBao(loi(err, 'Không xóa được thành viên.')); }
  }

  async function xoaKhuonMat(m: ThanhVienHo) {
    if (!window.confirm(`Xóa toàn bộ ảnh khuôn mặt của ${m.fullName}?`)) return;
    setThongBao('');
    try { const { deleted } = await facesApiFor(m.memberId).remove(); setThongBao(`Đã xóa ${deleted} ảnh khuôn mặt của ${m.fullName}.`); await tai(); }
    catch (err) { setThongBao(loi(err, 'Không xóa được khuôn mặt.')); }
  }

  async function moiTaoTaiKhoan(m: ThanhVienHo) {
    setThongBao('');
    try { setMaMoi({ ten: m.fullName, ma: await hoGiaDinhApi.moi(m.memberId) }); }
    catch (err) { setThongBao(loi(err, 'Không tạo được mã mời.')); }
  }

  const laChuHo = ho?.laChuHo ?? false;
  return <>
    <section className="glass-panel" style={{ padding: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '.5rem', marginBottom: '1rem' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', margin: 0 }}><Users className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />Thành viên hộ gia đình</h2>
        {laChuHo && <button type="button" className="btn btn-secondary" onClick={() => setMoForm(v => !v)}>{moForm ? <><X className="w-4 h-4" /> Đóng</> : <><Plus className="w-4 h-4" /> Thêm thành viên</>}</button>}
      </div>
      {loiTai && <div style={{ color: 'var(--danger-color)', marginBottom: '.75rem' }}>{loiTai}</div>}
      {thongBao && <div style={{ color: 'var(--text-muted)', fontSize: '.85rem', marginBottom: '.75rem' }}>{thongBao}</div>}
      {maMoi && <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap', padding: '.75rem', border: '1px dashed var(--primary-color)', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }}>
        <span style={{ flex: 1, minWidth: 200 }}>Mã mời cho <b>{maMoi.ten}</b>: <b style={{ fontSize: '1.15rem', letterSpacing: '.12em' }}>{maMoi.ma.code}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>Hết hạn {new Date(maMoi.ma.expiresAt).toLocaleString('vi-VN')} · nhập ở trang Đăng ký tài khoản</small></span>
        <button type="button" className="btn btn-secondary" onClick={() => { void navigator.clipboard?.writeText(maMoi.ma.code); setThongBao('Đã sao chép mã mời.'); }}><Copy className="w-4 h-4" /> Sao chép</button>
        <button type="button" className="btn btn-secondary" onClick={() => setMaMoi(null)}><X className="w-4 h-4" /></button>
      </div>}
      {moForm && <form onSubmit={them} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.75rem', marginBottom: '1rem' }}>
        <label className="form-group">Họ tên<input className="form-input" required maxLength={100} value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} /></label>
        <label className="form-group">Quan hệ với chủ hộ<select className="form-input" value={form.relation} onChange={e => setForm({ ...form, relation: e.target.value })}>{Object.entries(NHAN_QUAN_HE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="form-group">Ngày sinh<input className="form-input" type="date" required max={new Date().toISOString().slice(0, 10)} value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} /></label>
        <label className="form-group">Giới tính<select className="form-input" value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value as 'MALE' | 'FEMALE' })}><option value="MALE">Nam</option><option value="FEMALE">Nữ</option></select></label>
        <label className="form-group">CCCD (nếu có)<input className="form-input" pattern="[0-9]{9}|[0-9]{12}" value={form.idCard} onChange={e => setForm({ ...form, idCard: e.target.value })} placeholder="Trẻ em có thể bỏ trống" /></label>
        <label className="form-group">Số điện thoại (nếu có)<input className="form-input" pattern="0[0-9]{9}" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
        <div><button className="btn btn-primary" type="submit" disabled={dangLuu}>{dangLuu ? 'Đang lưu…' : 'Thêm vào sổ hộ'}</button></div>
      </form>}
      {ho?.members.length ? ho.members.map(m => <div key={m.memberId} style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.55rem 0', borderBottom: '1px solid var(--surface-border)', flexWrap: 'wrap' }}>
        <div className="avatar" style={{ display: 'grid', placeItems: 'center', background: 'var(--primary-color)', color: 'white' }}>{m.fullName.charAt(0)}</div>
        <div style={{ flex: 1, minWidth: 160 }}>
          <b>{m.fullName}</b>{m.laToi && <small style={{ color: 'var(--text-muted)' }}> (tôi)</small>}
          <div style={{ display: 'flex', gap: '.35rem', flexWrap: 'wrap', marginTop: '.2rem' }}>
            {m.isHead && <span className="badge badge-primary">Chủ hộ</span>}
            {m.coTaiKhoan && <span className="badge badge-success">Có tài khoản</span>}
            <span className={`badge badge-${m.soAnhKhuonMat > 0 ? 'success' : 'warning'}`}>{m.soAnhKhuonMat > 0 ? `${m.soAnhKhuonMat} ảnh khuôn mặt` : 'Chưa có khuôn mặt'}</span>
          </div>
          <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '.2rem' }}>{m.isHead ? 'Chủ hộ' : NHAN_QUAN_HE[m.relation ?? ''] ?? m.relation} · {ngay(m.dob)}</small>
        </div>
        {laChuHo && m.residentId && <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => setDangKyCho(m)}><ScanFace className="w-4 h-4" /> Đăng ký khuôn mặt</button>
          {!m.isHead && !m.coTaiKhoan && <button type="button" className="btn btn-secondary" onClick={() => void moiTaoTaiKhoan(m)}><Send className="w-4 h-4" /> Mời tạo tài khoản</button>}
          {m.soAnhKhuonMat > 0 && <button type="button" className="btn btn-secondary" onClick={() => void xoaKhuonMat(m)}>Xóa khuôn mặt</button>}
          {!m.isHead && !m.coTaiKhoan && <button type="button" className="btn btn-secondary" style={{ color: 'var(--danger-color)' }} onClick={() => void xoaThanhVien(m)}><Trash2 className="w-4 h-4" /> Xóa thành viên</button>}
        </div>}
      </div>) : !loiTai && <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có thành viên hộ gia đình.</div>}
    </section>
    {dangKyCho && <section className="glass-panel" style={{ padding: '1.25rem', gridColumn: '1 / -1' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1.05rem', margin: 0 }}>Đăng ký khuôn mặt cho {dangKyCho.fullName}</h2>
        <button type="button" className="btn btn-secondary" onClick={() => { setDangKyCho(null); void tai(); }}><X className="w-4 h-4" /> Đóng</button>
      </div>
      <DangKyKhuonMat key={dangKyCho.memberId} memberId={dangKyCho.memberId} />
    </section>}
  </>;
}
