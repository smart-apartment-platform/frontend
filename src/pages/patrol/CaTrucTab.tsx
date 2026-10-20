import { useCallback, useEffect, useState } from 'react';
import { Moon, Plus } from 'lucide-react';
import { patrolAdminApi, type CaTruc } from '../../api/patrol';
import { ApiError } from '../../api/client';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');
const hhmm = (t: string) => t.slice(0, 5);

export function CaTrucTab({ chiXem }: { chiXem: boolean }) {
  const [ca, setCa] = useState<CaTruc[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const [ten, setTen] = useState('');
  const [bd, setBd] = useState('06:00');
  const [kt, setKt] = useState('14:00');

  const tai = useCallback(async () => {
    try { setCa(await patrolAdminApi.shifts()); } catch (e) { setLoi(loiCua(e)); }
  }, []);
  useEffect(() => { void tai(); }, [tai]);

  const lam = async (viec: () => Promise<unknown>) => {
    setLoi(null);
    try { await viec(); await tai(); } catch (e) { setLoi(loiCua(e)); }
  };

  return (
    <div>
      {loi && <div className="badge badge-warning" style={{ display: 'block', marginBottom: '.75rem' }}>{loi}</div>}
      {!chiXem && (
        <form style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '1rem' }}
          onSubmit={e => { e.preventDefault(); void lam(async () => {
            await patrolAdminApi.createShift({ ten, gioBatDau: bd, gioKetThuc: kt }); setTen('');
          }); }}>
          <input className="form-input" placeholder="Tên ca (vd Sáng)" value={ten} onChange={e => setTen(e.target.value)} required />
          <label>Từ <input className="form-input" type="time" value={bd} onChange={e => setBd(e.target.value)} required /></label>
          <label>Đến <input className="form-input" type="time" value={kt} onChange={e => setKt(e.target.value)} required /></label>
          <button className="btn btn-primary" type="submit"><Plus className="w-4 h-4" /> Thêm ca</button>
          <small style={{ color: 'var(--text-muted)' }}>Giờ kết thúc nhỏ hơn giờ bắt đầu = ca qua đêm.</small>
        </form>
      )}
      {ca.length ? (
        <div className="table-container"><table>
          <thead><tr><th>Ca</th><th>Giờ</th><th>Trạng thái</th>{!chiXem && <th />}</tr></thead>
          <tbody>{ca.map(c => (
            <tr key={c.id} style={{ opacity: c.dangDung ? 1 : 0.55 }}>
              <td><b>{c.ten}</b></td>
              <td>{hhmm(c.gioBatDau)} – {hhmm(c.gioKetThuc)} {c.quaDem && <span title="Qua đêm"><Moon className="w-4 h-4" /></span>}</td>
              <td><span className={`badge ${c.dangDung ? 'badge-success' : 'badge-warning'}`}>{c.dangDung ? 'Đang dùng' : 'Đã tắt'}</span></td>
              {!chiXem && <td><button type="button" className="btn btn-secondary" onClick={() => void lam(() =>
                c.dangDung
                  ? patrolAdminApi.disableShift(c.id)
                  : patrolAdminApi.updateShift(c.id, { ten: c.ten, gioBatDau: hhmm(c.gioBatDau), gioKetThuc: hhmm(c.gioKetThuc), dangDung: true }))}>
                {c.dangDung ? 'Tắt' : 'Bật'}</button></td>}
            </tr>))}</tbody>
        </table></div>
      ) : <p style={{ color: 'var(--text-muted)' }}>Chưa có ca trực.</p>}
    </div>
  );
}
