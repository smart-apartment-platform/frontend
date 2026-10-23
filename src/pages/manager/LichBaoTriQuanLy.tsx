import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarClock } from 'lucide-react';
import { lichBaoTriApi, type LichBaoTri, type LichBaoTriInput, type LoaiLich, type PhamViLich } from '../../api/manager';
import { LOAI_LICH, dangDienRa, khoangGioText, nhanLoaiLich, phamViText } from '../../components/lichBaoTriNhan';

const trong = { loai: 'BAO_TRI' as LoaiLich, tieuDe: '', noiDung: '', batDau: '', ketThuc: '', phamVi: 'TOAN_TOA' as PhamViLich, toa: '', apartmentCode: '' };

/** Quản lý: đăng lịch bảo trì / cắt điện / cắt nước và hủy lịch; cư dân nhận thông báo theo phạm vi. */
export function LichBaoTriQuanLy() {
  const [ds, setDs] = useState<LichBaoTri[]>([]);
  const [form, setForm] = useState(trong);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const tai = useCallback(async () => {
    try { setDs(await lichBaoTriApi.danhSach()); } catch (err) { setError(err instanceof Error ? err.message : 'Không tải được lịch.'); }
  }, []);
  useEffect(() => { void tai(); }, [tai]);

  async function gui(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setError(''); setMessage('');
    try {
      const input: LichBaoTriInput = {
        loai: form.loai, tieuDe: form.tieuDe.trim(), noiDung: form.noiDung.trim() || undefined,
        batDau: new Date(form.batDau).toISOString(), ketThuc: new Date(form.ketThuc).toISOString(),
        phamVi: form.phamVi,
        toa: form.phamVi === 'TOA' ? form.toa.trim() : undefined,
        apartmentCode: form.phamVi === 'CAN_HO' ? form.apartmentCode.trim() : undefined,
      };
      await lichBaoTriApi.tao(input);
      setForm(trong);
      setMessage('Đã đăng lịch và gửi thông báo đến cư dân.');
      await tai();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo lịch.');
    } finally {
      setSaving(false);
    }
  }

  async function huy(l: LichBaoTri) {
    if (!window.confirm(`Hủy lịch "${l.tieuDe}"? Cư dân trong phạm vi sẽ nhận thông báo hủy.`)) return;
    setError(''); setMessage('');
    try { await lichBaoTriApi.huy(l.id); setMessage('Đã hủy lịch.'); await tai(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể hủy lịch.'); }
  }

  const now = Date.now();
  return <section className="glass-panel" style={{ padding: '1.25rem' }}>
    <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.25rem' }}><CalendarClock className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Lịch bảo trì / cắt điện / cắt nước</h2>
    <p style={{ color: 'var(--text-muted)', fontSize: '.8rem', marginBottom: '1rem' }}>Đăng lịch theo toàn tòa nhà, theo tòa hoặc theo căn hộ; cư dân được thông báo ngay.</p>
    {message && <div style={{ color: 'var(--success-color)', marginBottom: '.5rem' }}>{message}</div>}
    {error && <div role="alert" style={{ color: 'var(--danger-color)', marginBottom: '.5rem' }}>{error}</div>}
    <form onSubmit={gui} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '.8rem', alignItems: 'end' }}>
      <label className="form-group">Loại<select className="form-input" value={form.loai} onChange={e => setForm({ ...form, loai: e.target.value as LoaiLich })}>{LOAI_LICH.map(l => <option key={l.ma} value={l.ma}>{l.nhan}</option>)}</select></label>
      <label className="form-group">Tiêu đề<input className="form-input" required maxLength={200} value={form.tieuDe} onChange={e => setForm({ ...form, tieuDe: e.target.value })} placeholder="Ví dụ: Bảo trì thang máy" /></label>
      <label className="form-group">Bắt đầu<input className="form-input" type="datetime-local" required value={form.batDau} onChange={e => setForm({ ...form, batDau: e.target.value })} /></label>
      <label className="form-group">Kết thúc<input className="form-input" type="datetime-local" required min={form.batDau} value={form.ketThuc} onChange={e => setForm({ ...form, ketThuc: e.target.value })} /></label>
      <label className="form-group">Phạm vi<select className="form-input" value={form.phamVi} onChange={e => setForm({ ...form, phamVi: e.target.value as PhamViLich })}><option value="TOAN_TOA">Toàn tòa nhà</option><option value="TOA">Theo tòa</option><option value="CAN_HO">Theo căn hộ</option></select></label>
      {form.phamVi === 'TOA' && <label className="form-group">Tòa<input className="form-input" required maxLength={10} value={form.toa} onChange={e => setForm({ ...form, toa: e.target.value })} placeholder="Ví dụ: A1" /></label>}
      {form.phamVi === 'CAN_HO' && <label className="form-group">Mã căn hộ<input className="form-input" required maxLength={20} value={form.apartmentCode} onChange={e => setForm({ ...form, apartmentCode: e.target.value })} placeholder="Ví dụ: A1-101" /></label>}
      <label className="form-group" style={{ gridColumn: '1 / -1' }}>Nội dung<textarea className="form-input" rows={2} maxLength={2000} value={form.noiDung} onChange={e => setForm({ ...form, noiDung: e.target.value })} /></label>
      <div><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Đang đăng…' : 'Đăng lịch'}</button></div>
    </form>
    <div className="table-container" style={{ marginTop: '1rem' }}>
      {ds.length ? <table><thead><tr><th>Lịch</th><th>Phạm vi</th><th>Thời gian</th><th>Trạng thái</th><th /></tr></thead><tbody>{ds.map(l => {
        const daHuy = l.huyLuc != null;
        const ketThuc = new Date(l.ketThuc).getTime() < now;
        return <tr key={l.id}>
          <td><b>{l.tieuDe}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{nhanLoaiLich(l.loai)}</small></td>
          <td>{phamViText(l)}</td>
          <td>{khoangGioText(l)}</td>
          <td>{daHuy ? <span className="badge badge-danger">Đã hủy</span> : ketThuc ? <span className="badge badge-primary">Đã qua</span> : dangDienRa(l, now) ? <span className="badge badge-warning">Đang diễn ra</span> : <span className="badge badge-success">Sắp tới</span>}</td>
          <td>{!daHuy && !ketThuc && <button className="btn btn-secondary" onClick={() => void huy(l)}>Hủy lịch</button>}</td>
        </tr>;
      })}</tbody></table> : <div style={{ padding: '1.25rem', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có lịch nào.</div>}
    </div>
  </section>;
}
