import { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, CheckCircle2, Clock } from 'lucide-react';
import { patrolHandoverApi, type BanGiaoCuaToi, type CaHienTai } from '../../api/patrol';
import { ApiError } from '../../api/client';
import { BanGiaoChiTiet } from '../patrol/BanGiaoChiTiet';
import { nhanCa } from '../patrol/tuan';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');

/** Biên bản chờ mình nhận (đầu ca) và nút bàn giao ca của mình (cuối ca). */
export function BanGiaoKhoi({ ca, onDoi }: { ca: CaHienTai; onDoi: () => void }) {
  const [bg, setBg] = useState<BanGiaoCuaToi | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [moForm, setMoForm] = useState(false);
  const [ghiChu, setGhiChu] = useState('');
  const [dangGui, setDangGui] = useState(false);

  const tai = useCallback(async () => {
    try { setBg(await patrolHandoverApi.mine()); } catch (e) { setLoi(loiCua(e)); }
  }, []);
  useEffect(() => {
    void tai();
    const t = setInterval(() => { void tai(); }, 60_000);
    return () => clearInterval(t);
  }, [tai]);

  const lam = async (viec: () => Promise<unknown>) => {
    setLoi(null); setDangGui(true);
    try { await viec(); await tai(); onDoi(); } catch (e) { setLoi(loiCua(e)); } finally { setDangGui(false); }
  };

  if (!bg) return loi ? <div className="badge badge-warning" style={{ display: 'block' }}>{loi}</div> : null;
  const pc = ca.phanCong;
  const cuaCaNay = pc ? bg.daGiao.find(b => b.phanCongGiaoId === pc.id) : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
      {loi && <div className="badge badge-warning" style={{ display: 'block' }}>{loi}</div>}
      {bg.choNhan.map(b => (
        <div key={b.id} className="glass-panel" style={{ padding: '.85rem', border: '1px solid var(--warning-color)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.4rem', marginBottom: '.5rem' }}>
            <ArrowRightLeft className="w-4 h-4" /> <b>Biên bản bàn giao chờ bạn nhận</b>
          </div>
          <BanGiaoChiTiet bg={b} />
          <button type="button" className="btn btn-primary" style={{ marginTop: '.6rem' }}
            disabled={dangGui || !b.coTheNhan} onClick={() => void lam(() => patrolHandoverApi.receive(b.id))}>
            <CheckCircle2 className="w-4 h-4" /> Đã nhận
          </button>
          {!b.coTheNhan && <small style={{ marginLeft: '.5rem', color: 'var(--text-muted)' }}>Xác nhận được khi vào ca</small>}
        </div>
      ))}
      {pc && cuaCaNay && (
        <div className="glass-panel" style={{ padding: '.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.4rem' }}>
            {cuaCaNay.nguoiNhan
              ? <><CheckCircle2 className="w-4 h-4" style={{ color: 'var(--success-color)' }} /> Đã bàn giao — {cuaCaNay.nguoiNhan} đã nhận</>
              : <><Clock className="w-4 h-4" /> Đã bàn giao — {cuaCaNay.nhanCaTruc ? `chờ ${nhanCa(cuaCaNay.nhanCaTruc)} nhận` : 'không có ca sau, chờ quản lý xem'}</>}
          </div>
        </div>
      )}
      {pc && !cuaCaNay && ca.dangTrongCa && (
        !moForm
          ? <button type="button" className="btn btn-secondary" style={{ alignSelf: 'flex-start' }} onClick={() => setMoForm(true)}>
              <ArrowRightLeft className="w-4 h-4" /> Bàn giao ca
            </button>
          : <div className="glass-panel" style={{ padding: '.85rem', display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
              <b>Bàn giao ca</b>
              <small style={{ color: 'var(--text-muted)' }}>Biên bản tự gom tiến độ tuần tra ({ca.daKiemTra}/{ca.tongDiem} điểm), các điểm có vấn đề và sự cố đang mở.</small>
              <textarea className="form-input" rows={3} maxLength={1000} placeholder="Ghi chú cho ca sau (không bắt buộc)" value={ghiChu} onChange={e => setGhiChu(e.target.value)} />
              <div style={{ display: 'flex', gap: '.5rem' }}>
                <button type="button" className="btn btn-primary" disabled={dangGui}
                  onClick={() => void lam(async () => { await patrolHandoverApi.handover(pc.id, ghiChu.trim() || null); setMoForm(false); setGhiChu(''); })}>
                  {dangGui ? 'Đang gửi…' : 'Xác nhận bàn giao'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setMoForm(false)}>Hủy</button>
              </div>
            </div>
      )}
    </div>
  );
}
