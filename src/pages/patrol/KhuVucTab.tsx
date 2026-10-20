import { useCallback, useEffect, useState } from 'react';
import { Plus, Power } from 'lucide-react';
import { patrolAdminApi, type DiemKiemTra, type KhuVuc } from '../../api/patrol';
import { ApiError } from '../../api/client';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');

export function KhuVucTab({ chiXem }: { chiXem: boolean }) {
  const [khuVuc, setKhuVuc] = useState<KhuVuc[]>([]);
  const [chon, setChon] = useState<string | null>(null);
  const [diem, setDiem] = useState<DiemKiemTra[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const [tenKv, setTenKv] = useState('');
  const [moTaKv, setMoTaKv] = useState('');
  const [tenDiem, setTenDiem] = useState('');
  const [huongDan, setHuongDan] = useState('');
  const [suaKv, setSuaKv] = useState<{ ten: string; moTa: string } | null>(null);
  const [suaDiem, setSuaDiem] = useState<{ id: string; ten: string; huongDan: string; thuTu: string } | null>(null);

  const taiKhuVuc = useCallback(async () => {
    try {
      const ds = await patrolAdminApi.zones();
      setKhuVuc(ds);
      setChon(c => c ?? ds[0]?.id ?? null);
    } catch (e) { setLoi(loiCua(e)); }
  }, []);

  const taiDiem = useCallback(async (id: string) => {
    try { setDiem(await patrolAdminApi.checkpoints(id)); } catch (e) { setLoi(loiCua(e)); }
  }, []);

  useEffect(() => { void taiKhuVuc(); }, [taiKhuVuc]);
  useEffect(() => { if (chon) void taiDiem(chon); else setDiem([]); }, [chon, taiDiem]);

  const lam = async (viec: () => Promise<unknown>) => {
    setLoi(null);
    try { await viec(); await taiKhuVuc(); if (chon) await taiDiem(chon); } catch (e) { setLoi(loiCua(e)); }
  };

  const kvDangChon = khuVuc.find(k => k.id === chon);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) 2fr', gap: '1rem' }}>
      <div>
        <h2 style={{ fontSize: '1rem', marginBottom: '.75rem' }}>Khu vực</h2>
        {loi && <div className="badge badge-warning" style={{ display: 'block', marginBottom: '.75rem' }}>{loi}</div>}
        {!chiXem && (
          <form style={{ display: 'flex', flexDirection: 'column', gap: '.5rem', marginBottom: '1rem' }}
            onSubmit={e => { e.preventDefault(); void lam(async () => {
              await patrolAdminApi.createZone({ ten: tenKv, moTa: moTaKv || null }); setTenKv(''); setMoTaKv('');
            }); }}>
            <input className="form-input" placeholder="Tên khu vực (vd Tầng hầm B1)" value={tenKv} onChange={e => setTenKv(e.target.value)} required />
            <input className="form-input" placeholder="Mô tả" value={moTaKv} onChange={e => setMoTaKv(e.target.value)} />
            <button className="btn btn-primary" type="submit"><Plus className="w-4 h-4" /> Thêm khu vực</button>
          </form>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '.4rem' }}>
          {khuVuc.map(k => (
            <button key={k.id} type="button" onClick={() => { setChon(k.id); setSuaKv(null); setSuaDiem(null); }}
              className={`btn ${k.id === chon ? 'btn-primary' : 'btn-secondary'}`}
              style={{ justifyContent: 'space-between', opacity: k.dangDung ? 1 : 0.55 }}>
              <span>{k.ten}</span>
              <small>{k.dangDung ? `${k.soDiem} điểm` : 'Đã tắt'}</small>
            </button>
          ))}
          {khuVuc.length === 0 && <p style={{ color: 'var(--text-muted)' }}>Chưa có khu vực.</p>}
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.75rem' }}>
          <h2 style={{ fontSize: '1rem' }}>Điểm kiểm tra {kvDangChon ? `— ${kvDangChon.ten}` : ''}</h2>
          {!chiXem && kvDangChon && (
            <div style={{ display: 'flex', gap: '.5rem' }}>
              <button type="button" className="btn btn-secondary"
                onClick={() => setSuaKv({ ten: kvDangChon.ten, moTa: kvDangChon.moTa ?? '' })}>Sửa khu vực</button>
              <button type="button" className="btn btn-secondary" onClick={() => void lam(() =>
                kvDangChon.dangDung
                  ? patrolAdminApi.disableZone(kvDangChon.id)
                  : patrolAdminApi.updateZone(kvDangChon.id, { ten: kvDangChon.ten, moTa: kvDangChon.moTa, dangDung: true }))}>
                <Power className="w-4 h-4" /> {kvDangChon.dangDung ? 'Tắt khu vực' : 'Bật lại khu vực'}
              </button>
            </div>
          )}
        </div>
        {!chiXem && kvDangChon && suaKv && (
          <form style={{ display: 'flex', gap: '.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}
            onSubmit={e => { e.preventDefault(); void lam(async () => {
              await patrolAdminApi.updateZone(kvDangChon.id, { ten: suaKv.ten, moTa: suaKv.moTa || null, dangDung: kvDangChon.dangDung });
              setSuaKv(null);
            }); }}>
            <input className="form-input" style={{ flex: 1, minWidth: 180 }} value={suaKv.ten} onChange={e => setSuaKv({ ...suaKv, ten: e.target.value })} required />
            <input className="form-input" style={{ flex: 2, minWidth: 220 }} placeholder="Mô tả" value={suaKv.moTa} onChange={e => setSuaKv({ ...suaKv, moTa: e.target.value })} />
            <button className="btn btn-primary" type="submit">Lưu</button>
            <button className="btn btn-secondary" type="button" onClick={() => setSuaKv(null)}>Hủy</button>
          </form>
        )}
        {!chiXem && kvDangChon?.dangDung && (
          <form style={{ display: 'flex', gap: '.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}
            onSubmit={e => { e.preventDefault(); void lam(async () => {
              await patrolAdminApi.createCheckpoint(kvDangChon.id, { ten: tenDiem, huongDan: huongDan || null, thuTu: diem.length });
              setTenDiem(''); setHuongDan('');
            }); }}>
            <input className="form-input" style={{ flex: 1, minWidth: 180 }} placeholder="Tên điểm (vd Bình chữa cháy cột 3)" value={tenDiem} onChange={e => setTenDiem(e.target.value)} required />
            <input className="form-input" style={{ flex: 2, minWidth: 220 }} placeholder="Hướng dẫn kiểm tra" value={huongDan} onChange={e => setHuongDan(e.target.value)} />
            <button className="btn btn-primary" type="submit"><Plus className="w-4 h-4" /> Thêm điểm</button>
          </form>
        )}
        {diem.length ? (
          <div className="table-container"><table>
            <thead><tr><th>#</th><th>Điểm</th><th>Hướng dẫn</th><th>Trạng thái</th>{!chiXem && <th />}</tr></thead>
            <tbody>{diem.map(d => suaDiem?.id === d.id ? (
              <tr key={d.id}>
                <td><input className="form-input" type="number" min={1} style={{ width: 70 }} value={suaDiem.thuTu}
                  onChange={e => setSuaDiem({ ...suaDiem, thuTu: e.target.value })} /></td>
                <td><input className="form-input" value={suaDiem.ten} onChange={e => setSuaDiem({ ...suaDiem, ten: e.target.value })} required /></td>
                <td><input className="form-input" value={suaDiem.huongDan} onChange={e => setSuaDiem({ ...suaDiem, huongDan: e.target.value })} /></td>
                <td><span className={`badge ${d.dangDung ? 'badge-success' : 'badge-warning'}`}>{d.dangDung ? 'Đang dùng' : 'Đã tắt'}</span></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button type="button" className="btn btn-primary" disabled={!suaDiem.ten.trim() || suaDiem.thuTu === ''} onClick={() => void lam(async () => {
                    await patrolAdminApi.updateCheckpoint(d.id, {
                      ten: suaDiem.ten, huongDan: suaDiem.huongDan || null,
                      thuTu: Math.max(0, Number(suaDiem.thuTu) - 1), dangDung: d.dangDung,
                    });
                    setSuaDiem(null);
                  })}>Lưu</button>{' '}
                  <button type="button" className="btn btn-secondary" onClick={() => setSuaDiem(null)}>Hủy</button>
                </td>
              </tr>
            ) : (
              <tr key={d.id} style={{ opacity: d.dangDung ? 1 : 0.55 }}>
                <td>{d.thuTu + 1}</td><td><b>{d.ten}</b></td><td>{d.huongDan || '—'}</td>
                <td><span className={`badge ${d.dangDung ? 'badge-success' : 'badge-warning'}`}>{d.dangDung ? 'Đang dùng' : 'Đã tắt'}</span></td>
                {!chiXem && <td style={{ whiteSpace: 'nowrap' }}>
                  <button type="button" className="btn btn-secondary"
                    onClick={() => setSuaDiem({ id: d.id, ten: d.ten, huongDan: d.huongDan ?? '', thuTu: String(d.thuTu + 1) })}>Sửa</button>{' '}
                  <button type="button" className="btn btn-secondary" onClick={() => void lam(() =>
                    d.dangDung
                      ? patrolAdminApi.disableCheckpoint(d.id)
                      : patrolAdminApi.updateCheckpoint(d.id, { ten: d.ten, huongDan: d.huongDan, thuTu: d.thuTu, dangDung: true }))}>
                    {d.dangDung ? 'Tắt' : 'Bật'}</button></td>}
              </tr>))}</tbody>
          </table></div>
        ) : <p style={{ color: 'var(--text-muted)' }}>{kvDangChon ? 'Khu vực chưa có điểm kiểm tra.' : 'Chọn một khu vực.'}</p>}
      </div>
    </div>
  );
}
