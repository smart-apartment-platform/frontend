import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, Footprints, Lock } from 'lucide-react';
import { patrolGuardApi, type CaHienTai, type DiemChecklist } from '../../api/patrol';
import { filesApi } from '../../api/files';
import { ApiError } from '../../api/client';
import { AuthenticatedImage } from '../../components/AuthenticatedImage';
import { BaoCaoPanel } from '../patrol/BaoCaoPanel';
import { BanGiaoKhoi } from './BanGiaoKhoi';
import { nhanCa } from '../patrol/tuan';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');
const gio = (iso: string | null) => (iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '');

/** Checklist tuần tra của ca hiện tại. Ngoài ca: chỉ xem (backend cũng chặn ghi — Q2). */
export function TuanTraTab() {
  const [ca, setCa] = useState<CaHienTai | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [moVanDe, setMoVanDe] = useState<string | null>(null);
  const [ghiChu, setGhiChu] = useState('');
  const [anh, setAnh] = useState<File | null>(null);
  const [dangGui, setDangGui] = useState(false);
  const [lamMoi, setLamMoi] = useState(0);

  const tai = useCallback(async () => {
    try { setCa(await patrolGuardApi.current()); } catch (e) { setLoi(loiCua(e)); }
  }, []);
  useEffect(() => { void tai(); }, [tai]);

  const danhDau = async (d: DiemChecklist, trangThai: 'OK' | 'VAN_DE') => {
    if (!ca?.phanCong) return;
    setLoi(null);
    setDangGui(true);
    try {
      let anhUrl: string | null = null;
      if (trangThai === 'VAN_DE') {
        if (!ghiChu.trim() || !anh) { setLoi('Có vấn đề thì phải ghi chú và chụp ảnh.'); return; }
        anhUrl = await filesApi.upload(anh);
      }
      await patrolGuardApi.mark(ca.phanCong.id, d.diemId, { trangThai, ghiChu: trangThai === 'VAN_DE' ? ghiChu.trim() : null, anhUrl });
      setMoVanDe(null); setGhiChu(''); setAnh(null);
      await tai();
      setLamMoi(n => n + 1);
    } catch (e) { setLoi(loiCua(e)); } finally { setDangGui(false); }
  };

  if (!ca) return <section className="glass-panel" style={{ padding: '1.25rem' }}>{loi ?? 'Đang tải…'}</section>;
  const pc = ca.phanCong;
  const chiXem = !ca.dangTrongCa || ca.daBanGiao;
  const phanTram = ca.tongDiem ? Math.round((ca.daKiemTra / ca.tongDiem) * 100) : 0;

  return (
    <section className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem' }}><Footprints className="w-4 h-4" /> Tuần tra</h2>
      {loi && <div className="badge badge-warning" style={{ display: 'block' }}>{loi}</div>}
      <BanGiaoKhoi ca={ca} onDoi={() => { void tai(); setLamMoi(n => n + 1); }} />
      {!pc ? (
        <p style={{ color: 'var(--text-muted)' }}>Bạn không có ca trực nào hôm nay hoặc trong 7 ngày tới.</p>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '.5rem' }}>
            <div>
              <b>{pc.khuVucTen}</b> · {nhanCa(pc.caTrucTen)} · {gio(ca.batDau)} – {gio(ca.ketThuc)}
              {!ca.dangTrongCa && <span className="badge badge-warning" style={{ marginLeft: '.5rem' }}><Lock className="w-3 h-3" /> {ca.batDau && new Date(ca.batDau) > new Date() ? 'Ca sắp tới — chỉ xem' : 'Ngoài ca trực — chỉ xem'}</span>}
              {ca.daBanGiao && <small style={{ display: 'block', color: 'var(--text-muted)' }}>Ca đã bàn giao — kết quả tuần tra đã khóa.</small>}
            </div>
            <b>{ca.daKiemTra}/{ca.tongDiem} điểm</b>
          </div>
          <div style={{ height: 8, background: 'var(--surface-solid)', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ width: `${phanTram}%`, height: '100%', background: 'var(--success-color)' }} />
          </div>
          {ca.diem.length === 0 && <p style={{ color: 'var(--text-muted)' }}>Khu vực chưa có điểm kiểm tra.</p>}
          {ca.diem.map(d => (
            <div key={d.diemId} className="glass-panel" style={{ padding: '.85rem', opacity: d.dangDung ? 1 : 0.55 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <b>{d.thuTu + 1}. {d.ten}</b>
                  {d.huongDan && <small style={{ display: 'block', color: 'var(--text-muted)' }}>{d.huongDan}</small>}
                </div>
                <div style={{ display: 'flex', gap: '.4rem', alignItems: 'center' }}>
                  {d.trangThai === 'OK' && <span className="badge badge-success"><CheckCircle2 className="w-3 h-3" /> OK · {gio(d.kiemTraLuc)}</span>}
                  {d.trangThai === 'VAN_DE' && <span className="badge badge-warning"><AlertTriangle className="w-3 h-3" /> Có vấn đề · {gio(d.kiemTraLuc)}</span>}
                  {!chiXem && d.dangDung && <>
                    <button type="button" className="btn btn-primary" disabled={dangGui} onClick={() => void danhDau(d, 'OK')}>OK</button>
                    <button type="button" className="btn btn-secondary" disabled={dangGui}
                      onClick={() => { setMoVanDe(moVanDe === d.diemId ? null : d.diemId); setGhiChu(''); setAnh(null); }}>Có vấn đề</button>
                  </>}
                </div>
              </div>
              {d.trangThai === 'VAN_DE' && (
                <div style={{ marginTop: '.5rem', display: 'flex', gap: '.75rem', alignItems: 'flex-start' }}>
                  {d.anhUrl && <AuthenticatedImage src={d.anhUrl} alt={`Ảnh ${d.ten}`} style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 'var(--radius-md)' }} />}
                  <span>{d.ghiChu}</span>
                </div>
              )}
              {moVanDe === d.diemId && !chiXem && (
                <div style={{ marginTop: '.75rem', display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
                  <textarea className="form-input" rows={2} placeholder="Mô tả vấn đề (bắt buộc)" value={ghiChu} onChange={e => setGhiChu(e.target.value)} />
                  <label className="btn btn-secondary" style={{ alignSelf: 'flex-start' }}>
                    <Camera className="w-4 h-4" /> {anh ? anh.name : 'Chụp / chọn ảnh (bắt buộc)'}
                    <input type="file" accept="image/*" capture="environment" hidden onChange={e => setAnh(e.target.files?.[0] ?? null)} />
                  </label>
                  <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}
                    disabled={dangGui || !ghiChu.trim() || !anh} onClick={() => void danhDau(d, 'VAN_DE')}>
                    {dangGui ? 'Đang gửi…' : 'Gửi báo cáo vấn đề'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </>
      )}
      <h3 style={{ fontSize: '.95rem', marginTop: '.5rem' }}>Báo cáo của tôi</h3>
      <BaoCaoPanel coLoc={false} lamMoi={lamMoi} />
    </section>
  );
}
