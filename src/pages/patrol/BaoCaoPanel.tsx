import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { patrolAdminApi, patrolReportApi, taiBaoCaoExcel, type BaoCao, type BaoCaoQuery, type CaTruc, type KhuVuc } from '../../api/patrol';
import { ApiError } from '../../api/client';
import { AuthenticatedImage } from '../../components/AuthenticatedImage';
import { congNgay, dauTuan, isoNgay } from './tuan';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');
const NHAN: Record<string, { text: string; cls: string }> = {
  OK: { text: 'OK', cls: 'badge-success' },
  VAN_DE: { text: 'Có vấn đề', cls: 'badge-warning' },
  CHUA_KIEM_TRA: { text: 'Chưa kiểm tra', cls: 'badge-warning' },
};

/** Báo cáo tuần tra: lọc ngày (+ ca, khu vực nếu coLoc), bảng tổng hợp/chi tiết, xuất Excel. */
export function BaoCaoPanel({ coLoc, lamMoi }: { coLoc: boolean; lamMoi?: number }) {
  const homNay = new Date();
  const [q, setQ] = useState<BaoCaoQuery>({ from: isoNgay(dauTuan(homNay)), to: isoNgay(congNgay(dauTuan(homNay), 6)) });
  const [bc, setBc] = useState<BaoCao | null>(null);
  // Truy vấn của báo cáo đang hiển thị — Xuất Excel dùng cái này, không dùng bộ lọc đang sửa dở.
  const [daXem, setDaXem] = useState<BaoCaoQuery | null>(null);
  const [khuVuc, setKhuVuc] = useState<KhuVuc[]>([]);
  const [ca, setCa] = useState<CaTruc[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTai, setDangTai] = useState(false);

  const xem = useCallback(async (truyVan: BaoCaoQuery) => {
    setLoi(null); setDangTai(true);
    try { setBc(await patrolReportApi.report(truyVan)); setDaXem(truyVan); } catch (e) { setLoi(loiCua(e)); } finally { setDangTai(false); }
  }, []);

  useEffect(() => {
    void xem(q);
    if (coLoc) {
      void Promise.all([patrolAdminApi.zones(), patrolAdminApi.shifts()])
        .then(([kv, c]) => { setKhuVuc(kv); setCa(c); })
        .catch(e => setLoi(loiCua(e)));
    }
    // Chỉ tải lần đầu; sau đó người dùng bấm "Xem".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // `lamMoi` đổi (không tính lần đầu) → chạy lại truy vấn đang hiển thị.
  const lamMoiTruoc = useRef(lamMoi);
  useEffect(() => {
    if (lamMoiTruoc.current === lamMoi) return;
    lamMoiTruoc.current = lamMoi;
    void xem(daXem ?? q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lamMoi]);

  const xuat = async () => {
    if (!daXem) return;
    setLoi(null);
    try { await taiBaoCaoExcel(daXem); } catch (e) { setLoi(loiCua(e)); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <form style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', alignItems: 'center' }} onSubmit={e => { e.preventDefault(); void xem(q); }}>
        <label>Từ <input className="form-input" type="date" value={q.from} onChange={e => setQ({ ...q, from: e.target.value })} required /></label>
        <label>Đến <input className="form-input" type="date" value={q.to} onChange={e => setQ({ ...q, to: e.target.value })} required /></label>
        {coLoc && <>
          <select className="form-input" value={q.caTrucId ?? ''} onChange={e => setQ({ ...q, caTrucId: e.target.value || undefined })}>
            <option value="">Mọi ca</option>
            {ca.map(c => <option key={c.id} value={c.id}>{c.ten}</option>)}
          </select>
          <select className="form-input" value={q.khuVucId ?? ''} onChange={e => setQ({ ...q, khuVucId: e.target.value || undefined })}>
            <option value="">Mọi khu vực</option>
            {khuVuc.map(k => <option key={k.id} value={k.id}>{k.ten}</option>)}
          </select>
        </>}
        <button className="btn btn-secondary" type="submit" disabled={dangTai}><Search className="w-4 h-4" /> Xem</button>
        <button className="btn btn-primary" type="button" onClick={() => void xuat()} disabled={!daXem || !bc || bc.tongHop.length === 0}><Download className="w-4 h-4" /> Xuất Excel</button>
      </form>
      {loi && <div className="badge badge-warning" style={{ display: 'block' }}>{loi}</div>}
      {bc && bc.tongHop.length === 0 && <p style={{ color: 'var(--text-muted)' }}>Không có ca trực nào trong khoảng này.</p>}
      {bc && bc.tongHop.length > 0 && <>
        <div className="table-container"><table>
          <thead><tr><th>Ngày</th><th>Ca</th><th>Khu vực</th><th>Bảo vệ</th><th>Đã kiểm tra</th><th>OK</th><th>Có vấn đề</th><th>Chưa kiểm tra</th></tr></thead>
          <tbody>{bc.tongHop.map(t => (
            <tr key={t.phanCongId}>
              <td>{t.ngay}</td><td>{t.caTruc}</td><td>{t.khuVuc}</td><td>{t.baoVe}</td>
              <td>{t.daKiemTra}/{t.tongDiem}</td><td>{t.ok}</td>
              <td style={{ color: t.vanDe ? 'var(--warning-color)' : undefined }}>{t.vanDe}</td>
              <td style={{ color: t.chuaKiemTra ? 'var(--danger-color)' : undefined }}>{t.chuaKiemTra}</td>
            </tr>))}</tbody>
        </table></div>
        <div className="table-container"><table>
          <thead><tr><th>Ngày</th><th>Ca</th><th>Khu vực</th><th>Bảo vệ</th><th>Điểm</th><th>Trạng thái</th><th>Ghi chú</th><th>Ảnh</th></tr></thead>
          <tbody>{bc.chiTiet.map((d, i) => (
            <tr key={`${d.phanCongId}-${i}`}>
              <td>{d.ngay}</td><td>{d.caTruc}</td><td>{d.khuVuc}</td><td>{d.baoVe}</td><td>{d.diem}</td>
              <td>{(() => { const n = NHAN[d.trangThai] ?? { text: d.trangThai, cls: 'badge-warning' }; return <span className={`badge ${n.cls}`}>{n.text}</span>; })()}</td>
              <td>{d.ghiChu || '—'}</td>
              <td>{d.anhUrl ? <AuthenticatedImage src={d.anhUrl} alt={`Ảnh ${d.diem}`} style={{ width: 64, height: 48, objectFit: 'cover', borderRadius: 4 }} /> : '—'}</td>
            </tr>))}</tbody>
        </table></div>
      </>}
    </div>
  );
}
