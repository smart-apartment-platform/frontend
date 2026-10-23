import { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { lichBaoTriApi, type LichBaoTri } from '../../api/manager';
import { dangDienRa, khoangGioText, nhanLoaiLich, phamViText } from '../../components/lichBaoTriNhan';

/** Thẻ "Lịch sắp tới" của cư dân: bảo trì / cắt điện / cắt nước thuộc phạm vi của mình. */
export function LichSapToi() {
  const [ds, setDs] = useState<LichBaoTri[] | null>(null);
  const [loi, setLoi] = useState(false);

  useEffect(() => {
    let huy = false;
    lichBaoTriApi.cuaToi().then(r => { if (!huy) setDs(r); }).catch(() => { if (!huy) setLoi(true); });
    return () => { huy = true; };
  }, []);

  const now = Date.now();
  return (
    <section style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '.875rem', minWidth: 0 }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
        <span style={{ color: 'var(--text-muted)', display: 'flex' }}><CalendarClock className="w-4 h-4" /></span>
        <h2 style={{ fontSize: '.8rem', fontWeight: 700, margin: 0, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '.04em' }}>Lịch sắp tới</h2>
      </header>
      {loi ? <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', margin: 0 }}>Không tải được lịch bảo trì.</p>
        : ds === null ? <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', margin: 0 }}>Đang tải…</p>
        : ds.length === 0 ? <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', margin: 0 }}>Chưa có lịch bảo trì, cắt điện hoặc cắt nước sắp tới.</p>
        : <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '.625rem' }}>
          {ds.map(l => <li key={l.id} style={{ padding: '.625rem .75rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-color)', border: '1px solid var(--surface-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', alignItems: 'center' }}>
              <b style={{ fontSize: '.85rem' }}>{l.tieuDe}</b>
              {dangDienRa(l, now) && <span className="badge badge-warning">Đang diễn ra</span>}
            </div>
            <div style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>{nhanLoaiLich(l.loai)} · {phamViText(l)}</div>
            <div style={{ fontSize: '.75rem', color: 'var(--text-secondary)' }}>{khoangGioText(l)}</div>
            {l.noiDung && <div style={{ fontSize: '.8rem', color: 'var(--text-secondary)', marginTop: '.25rem' }}>{l.noiDung}</div>}
          </li>)}
        </ul>}
    </section>
  );
}
