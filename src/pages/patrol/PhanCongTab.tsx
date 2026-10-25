import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { patrolAdminApi, type CaTruc, type KhuVuc, type PhanCong } from '../../api/patrol';
import { usersApi, type Account } from '../../api/users';
import { ApiError } from '../../api/client';
import { congNgay, dauTuan, isoNgay, nhanNgay } from './tuan';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');

/** Lưới tuần: hàng = khu vực, cột = ngày; mỗi ô liệt kê bảo vệ theo ca. */
export function PhanCongTab({ chiXem }: { chiXem: boolean }) {
  const [tuan, setTuan] = useState(() => dauTuan(new Date()));
  const [khuVuc, setKhuVuc] = useState<KhuVuc[]>([]);
  const [ca, setCa] = useState<CaTruc[]>([]);
  const [lich, setLich] = useState<PhanCong[]>([]);
  const [baoVe, setBaoVe] = useState<Account[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const [o, setO] = useState<{ khuVucId: string; ngay: string } | null>(null);
  const [caChon, setCaChon] = useState('');
  const [baoVeChon, setBaoVeChon] = useState('');

  const ngay = useMemo(() => Array.from({ length: 7 }, (_, i) => congNgay(tuan, i)), [tuan]);

  // Luôn hiện khu vực/ca đang dùng; khu vực/ca đã tắt chỉ hiện khi tuần này còn phân công (để gỡ được).
  const khuVucHienThi = useMemo(
    () => khuVuc.filter(k => k.dangDung || lich.some(p => p.khuVucId === k.id)), [khuVuc, lich]);
  const caHienThi = useMemo(
    () => ca.filter(c => c.dangDung || lich.some(p => p.caTrucId === c.id)), [ca, lich]);
  const coKhuVucVaCa = khuVuc.some(k => k.dangDung) && ca.some(c => c.dangDung);

  const taiLich = useCallback(async () => {
    try { setLich(await patrolAdminApi.assignments(isoNgay(ngay[0]), isoNgay(ngay[6]))); } catch (e) { setLoi(loiCua(e)); }
  }, [ngay]);

  useEffect(() => {
    void (async () => {
      try {
        const [kv, c] = await Promise.all([patrolAdminApi.zones(), patrolAdminApi.shifts()]);
        setKhuVuc(kv);
        setCa(c);
      } catch (e) { setLoi(loiCua(e)); }
      // MANAGER không gọi được /identity/** — chỉ admin cần danh sách bảo vệ để phân công.
      if (!chiXem) {
        try { setBaoVe((await usersApi.list()).filter(u => u.role === 'SECURITY' && u.status === 'ACTIVE')); }
        catch (e) { setLoi(loiCua(e)); }
      }
    })();
  }, [chiXem]);
  useEffect(() => { void taiLich(); }, [taiLich]);

  const lam = async (viec: () => Promise<unknown>) => {
    setLoi(null);
    try { await viec(); await taiLich(); } catch (e) { setLoi(loiCua(e)); }
  };

  const themPhanCong = () => {
    const bv = baoVe.find(b => b.id === baoVeChon);
    if (!o || !caChon || !bv) return;
    void lam(async () => {
      await patrolAdminApi.assign({ ngay: o.ngay, caTrucId: caChon, khuVucId: o.khuVucId, baoVeId: bv.id, baoVeTen: bv.fullName });
      setBaoVeChon('');
    });
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', marginBottom: '1rem' }}>
        <button type="button" className="btn btn-secondary" onClick={() => setTuan(t => congNgay(t, -7))}><ChevronLeft className="w-4 h-4" /></button>
        <b>Tuần {nhanNgay(ngay[0])} – {nhanNgay(ngay[6])}</b>
        <button type="button" className="btn btn-secondary" onClick={() => setTuan(t => congNgay(t, 7))}><ChevronRight className="w-4 h-4" /></button>
        <button type="button" className="btn btn-secondary" onClick={() => setTuan(dauTuan(new Date()))}>Tuần này</button>
      </div>
      {loi && <div className="badge badge-warning" style={{ display: 'block', marginBottom: '.75rem' }}>{loi}</div>}

      {!chiXem && o && (
        <div className="glass-panel" style={{ padding: '.75rem', marginBottom: '1rem', display: 'flex', gap: '.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <b>{khuVuc.find(k => k.id === o.khuVucId)?.ten} · {o.ngay}</b>
          <select className="form-input" value={caChon} onChange={e => setCaChon(e.target.value)}>
            <option value="">Chọn ca</option>
            {ca.filter(c => c.dangDung).map(c => <option key={c.id} value={c.id}>{c.ten} ({c.gioBatDau.slice(0, 5)}–{c.gioKetThuc.slice(0, 5)})</option>)}
          </select>
          <select className="form-input" value={baoVeChon} onChange={e => setBaoVeChon(e.target.value)}>
            <option value="">Chọn bảo vệ</option>
            {baoVe.map(b => <option key={b.id} value={b.id}>{b.fullName} ({b.username})</option>)}
          </select>
          <button type="button" className="btn btn-primary" disabled={!caChon || !baoVeChon} onClick={themPhanCong}><Plus className="w-4 h-4" /> Phân công</button>
          <button type="button" className="btn btn-secondary" onClick={() => setO(null)}>Đóng</button>
        </div>
      )}

      {!coKhuVucVaCa ? (
        <p style={{ color: 'var(--text-muted)' }}>Cần ít nhất một khu vực và một ca đang dùng để phân công.</p>
      ) : (
        <div className="table-container"><table>
          <thead><tr><th>Khu vực</th>{ngay.map(d => <th key={isoNgay(d)}>{nhanNgay(d)}</th>)}</tr></thead>
          <tbody>{khuVucHienThi.map(k => (
            <tr key={k.id} style={{ opacity: k.dangDung ? 1 : 0.55 }}>
              <td><b>{k.ten}</b>{!k.dangDung && ' (đã tắt)'}</td>
              {ngay.map(d => {
                const iso = isoNgay(d);
                const trongO = lich.filter(p => p.khuVucId === k.id && p.ngay === iso);
                return (
                  <td key={iso} style={{ verticalAlign: 'top', minWidth: 140 }}>
                    {caHienThi.map(c => {
                      const ds = trongO.filter(p => p.caTrucId === c.id);
                      if (ds.length === 0) return null;
                      return (
                        <div key={c.id} style={{ marginBottom: '.35rem' }}>
                          <small style={{ color: 'var(--text-muted)', opacity: c.dangDung ? 1 : 0.55 }}>{c.ten}{!c.dangDung && ' (đã tắt)'}</small>
                          {ds.map(p => (
                            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '.25rem' }}>
                              <span>{p.baoVeTen}</span>
                              {!chiXem && <button type="button" aria-label="Bỏ phân công" className="btn btn-secondary" style={{ padding: '0 .25rem' }}
                                onClick={() => void lam(() => patrolAdminApi.unassign(p.id))}><X className="w-3 h-3" /></button>}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                    {!chiXem && k.dangDung && <button type="button" className="btn btn-secondary" style={{ padding: '.1rem .4rem' }}
                      onClick={() => setO({ khuVucId: k.id, ngay: iso })}><Plus className="w-3 h-3" /></button>}
                  </td>
                );
              })}
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}
