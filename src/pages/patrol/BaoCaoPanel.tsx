import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardList, Download, FileSpreadsheet, ListChecks, RefreshCw, Search, XCircle } from 'lucide-react';
import { patrolAdminApi, patrolReportApi, taiBaoCaoExcel, type BaoCao, type BaoCaoQuery, type CaTruc, type KhuVuc } from '../../api/patrol';
import { ApiError } from '../../api/client';
import { AuthenticatedImage } from '../../components/AuthenticatedImage';
import { Alert, Badge, EmptyState, LoadingState, Panel, StatCard, useToast, type Tone } from '../../components/ui';
import { dauTuan, isoNgay } from './tuan';
import '../../styles/tuan-tra.css';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');
const NHAN: Record<string, { text: string; tone: Tone }> = {
  OK: { text: 'OK', tone: 'success' },
  VAN_DE: { text: 'Có vấn đề', tone: 'warning' },
  CHUA_KIEM_TRA: { text: 'Chưa kiểm tra', tone: 'warning' },
};

/** Báo cáo tuần tra: lọc ngày (+ ca, khu vực nếu coLoc), bảng tổng hợp/chi tiết, xuất Excel. */
export function BaoCaoPanel({ coLoc, lamMoi }: { coLoc: boolean; lamMoi?: number }) {
  const toast = useToast();
  const homNay = new Date();
  const [q, setQ] = useState<BaoCaoQuery>({ from: isoNgay(dauTuan(homNay)), to: isoNgay(homNay) });
  // Mặc định tới HÔM NAY: các ca chưa tới không được tính là "chưa kiểm tra" (kéo % hoàn thành xuống).
  const [bc, setBc] = useState<BaoCao | null>(null);
  // Truy vấn của báo cáo đang hiển thị — Xuất Excel dùng cái này, không dùng bộ lọc đang sửa dở.
  const [daXem, setDaXem] = useState<BaoCaoQuery | null>(null);
  const [khuVuc, setKhuVuc] = useState<KhuVuc[]>([]);
  const [ca, setCa] = useState<CaTruc[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTai, setDangTai] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);

  const xem = useCallback(async (truyVan: BaoCaoQuery) => {
    setLoi(null); setDangTai(true);
    try { setBc(await patrolReportApi.report(truyVan)); setDaXem(truyVan); } catch (e) { setLoi(loiCua(e)); } finally { setDangTai(false); }
  }, []);

  useEffect(() => {
    void xem(q);
    if (coLoc) {
      void Promise.all([patrolAdminApi.zones(), patrolAdminApi.shifts()])
        .then(([kv, c]) => { setKhuVuc(kv); setCa(c); })
        .catch(e => toast.error(`Không tải được danh sách ca/khu vực để lọc: ${loiCua(e)}`));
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
    setDangXuat(true);
    try { await taiBaoCaoExcel(daXem); } catch (e) { toast.error(loiCua(e)); } finally { setDangXuat(false); }
  };

  const coDuLieu = !!bc && bc.tongHop.length > 0;
  // Số liệu tổng của khoảng đang xem, cộng từ bảng tổng hợp.
  const tong = (bc?.tongHop ?? []).reduce(
    (a, t) => ({ diem: a.diem + t.tongDiem, daKiemTra: a.daKiemTra + t.daKiemTra, vanDe: a.vanDe + t.vanDe, chua: a.chua + t.chuaKiemTra }),
    { diem: 0, daKiemTra: 0, vanDe: 0, chua: 0 });

  return (
    <div className="stack">
      <form className="toolbar" onSubmit={e => { e.preventDefault(); void xem(q); }}>
        <label className="tt-filter">Từ <input className="form-input compact" type="date" value={q.from} onChange={e => setQ({ ...q, from: e.target.value })} required /></label>
        <label className="tt-filter">Đến <input className="form-input compact" type="date" value={q.to} onChange={e => setQ({ ...q, to: e.target.value })} required /></label>
        {coLoc && <>
          <select className="form-input compact" aria-label="Lọc theo ca" value={q.caTrucId ?? ''} onChange={e => setQ({ ...q, caTrucId: e.target.value || undefined })}>
            <option value="">Mọi ca</option>
            {ca.map(c => <option key={c.id} value={c.id}>{c.ten}</option>)}
          </select>
          <select className="form-input compact" aria-label="Lọc theo khu vực" value={q.khuVucId ?? ''} onChange={e => setQ({ ...q, khuVucId: e.target.value || undefined })}>
            <option value="">Mọi khu vực</option>
            {khuVuc.map(k => <option key={k.id} value={k.id}>{k.ten}</option>)}
          </select>
        </>}
        <button className="btn btn-secondary" type="submit" disabled={dangTai}>
          {dangTai ? <RefreshCw className="w-4 h-4 spin" /> : <Search className="w-4 h-4" />} Xem
        </button>
        <button className="btn btn-primary ml-auto" type="button" onClick={() => void xuat()} disabled={!daXem || !coDuLieu || dangXuat}
          title={coDuLieu ? 'Xuất báo cáo đang hiển thị ra Excel' : 'Không có dữ liệu để xuất'}>
          <Download className="w-4 h-4" /> {dangXuat ? 'Đang xuất…' : 'Xuất Excel'}
        </button>
      </form>

      {loi && !dangTai ? (
        <Alert tone="danger" title="Không tải được báo cáo tuần tra"
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void xem(daXem ?? q)}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
          {loi}
        </Alert>
      ) : dangTai && !bc ? (
        <div className="panel"><LoadingState label="Đang tải báo cáo…" /></div>
      ) : bc && !coDuLieu ? (
        <div className="panel">
          <EmptyState icon={<FileSpreadsheet className="w-5 h-5" />} title="Không có ca trực nào trong khoảng này" description="Thử chọn khoảng ngày khác rồi bấm Xem." />
        </div>
      ) : bc && <>
        <div className="stat-grid">
          <StatCard label="Ca trực" value={bc.tongHop.length} icon={<ClipboardList className="w-5 h-5" />} hint={`${tong.diem} lượt điểm cần kiểm tra`} />
          <StatCard label="Đã kiểm tra" value={`${tong.daKiemTra}/${tong.diem}`} tone="success" icon={<CheckCircle2 className="w-5 h-5" />}
            hint={tong.diem ? `${Math.round((tong.daKiemTra / tong.diem) * 100)}% hoàn thành` : undefined} />
          <StatCard label="Có vấn đề" value={tong.vanDe} tone="warning" icon={<AlertTriangle className="w-5 h-5" />} />
          <StatCard label="Chưa kiểm tra" value={tong.chua} tone="danger" icon={<XCircle className="w-5 h-5" />} />
        </div>

        <Panel title="Tổng hợp theo ca" icon={<ClipboardList className="w-5 h-5 text-accent" />} flush>
          <div className="table-container">
            <table>
              <thead><tr><th>Ngày</th><th>Ca</th><th>Khu vực</th><th>Bảo vệ</th><th>Đã kiểm tra</th><th>OK</th><th>Có vấn đề</th><th>Chưa kiểm tra</th></tr></thead>
              <tbody>{bc.tongHop.map(t => (
                <tr key={t.phanCongId}>
                  <td className="tabular nowrap">{t.ngay}</td><td>{t.caTruc}</td><td>{t.khuVuc}</td><td>{t.baoVe}</td>
                  <td className="tabular">{t.daKiemTra}/{t.tongDiem}</td><td className="tabular">{t.ok}</td>
                  <td className={`tabular ${t.vanDe ? 'text-warning font-semibold' : ''}`}>{t.vanDe}</td>
                  <td className={`tabular ${t.chuaKiemTra ? 'text-danger font-semibold' : ''}`}>{t.chuaKiemTra}</td>
                </tr>))}</tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Chi tiết từng điểm" icon={<ListChecks className="w-5 h-5 text-accent" />} actions={<Badge tone="neutral">{bc.chiTiet.length} điểm</Badge>} flush>
          <div className="table-container">
            <table>
              <thead><tr><th>Ngày</th><th>Ca</th><th>Khu vực</th><th>Bảo vệ</th><th>Điểm</th><th>Trạng thái</th><th>Ghi chú</th><th>Ảnh</th></tr></thead>
              <tbody>{bc.chiTiet.map((d, i) => {
                const n = NHAN[d.trangThai] ?? { text: d.trangThai, tone: 'warning' as const };
                return (
                  <tr key={`${d.phanCongId}-${i}`}>
                    <td className="tabular nowrap">{d.ngay}</td><td>{d.caTruc}</td><td>{d.khuVuc}</td><td>{d.baoVe}</td><td>{d.diem}</td>
                    <td><Badge tone={n.tone}>{n.text}</Badge></td>
                    <td>{d.ghiChu || '—'}</td>
                    <td>{d.anhUrl ? <AuthenticatedImage src={d.anhUrl} alt={`Ảnh ${d.diem}`} className="tt-thumb" /> : '—'}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </Panel>
      </>}
    </div>
  );
}
