import { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, ChevronDown, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { patrolHandoverApi, type BanGiao } from '../../api/patrol';
import { ApiError } from '../../api/client';
import { Alert, Badge, EmptyState, LoadingState } from '../../components/ui';
import { BanGiaoChiTiet } from './BanGiaoChiTiet';
import { congNgay, dauTuan, isoNgay, nhanCa } from './tuan';
import '../../styles/tuan-tra.css';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');
const gio = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';

/** Biên bản bàn giao trong khoảng ngày: ai giao, ai nhận, còn chờ không. */
export function BanGiaoPanel() {
  const dau = dauTuan(new Date());
  const [from, setFrom] = useState(isoNgay(dau));
  const [to, setTo] = useState(isoNgay(congNgay(dau, 6)));
  const [ds, setDs] = useState<BanGiao[] | null>(null);
  const [mo, setMo] = useState<string | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTai, setDangTai] = useState(false);

  const xem = useCallback(async (f: string, t: string) => {
    setLoi(null); setDangTai(true);
    try { setDs(await patrolHandoverApi.report(f, t)); } catch (e) { setLoi(loiCua(e)); } finally { setDangTai(false); }
  }, []);
  // Chỉ tải lần đầu; sau đó người dùng bấm "Xem".
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void xem(from, to); }, []);

  return (
    <div className="stack">
      <form className="toolbar" onSubmit={e => { e.preventDefault(); void xem(from, to); }}>
        <label className="tt-filter">Từ <input className="form-input compact" type="date" value={from} onChange={e => setFrom(e.target.value)} required /></label>
        <label className="tt-filter">Đến <input className="form-input compact" type="date" value={to} onChange={e => setTo(e.target.value)} required /></label>
        <button className="btn btn-secondary" type="submit" disabled={dangTai}><Search className="w-4 h-4" /> Xem</button>
        {ds && <span className="ml-auto text-sm text-muted">{ds.length} biên bản</span>}
      </form>

      {loi && !dangTai ? (
        <Alert tone="danger" title="Không tải được biên bản bàn giao"
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void xem(from, to)}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
          {loi}
        </Alert>
      ) : dangTai && !ds ? (
        <LoadingState label="Đang tải biên bản bàn giao…" />
      ) : ds && ds.length === 0 ? (
        <EmptyState icon={<ArrowRightLeft className="w-5 h-5" />} title="Không có biên bản bàn giao" description="Không có biên bản nào trong khoảng ngày này. Thử chọn khoảng khác rồi bấm Xem." />
      ) : ds && (
        <div className="table-container">
          <table>
            <thead><tr><th aria-label="Mở chi tiết" /><th>Ngày</th><th>Ca</th><th>Khu vực</th><th>Người giao</th><th>Giờ giao</th><th>Trạng thái</th></tr></thead>
            {/* Bấm cả dòng để mở chi tiết; nút ở ô đầu cho bàn phím (sự kiện click nổi lên dòng). */}
            <tbody>{ds.flatMap(b => [
              <tr key={b.id} className="tt-clickable" onClick={() => setMo(mo === b.id ? null : b.id)}>
                <td>
                  <button type="button" className="btn-icon" aria-expanded={mo === b.id} aria-label={`Chi tiết bàn giao ${b.khuVuc} ${b.ngay}`}>
                    {mo === b.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                </td>
                <td className="tabular nowrap">{b.ngay}</td><td>{b.caTruc}</td><td>{b.khuVuc}</td><td>{b.nguoiGiao}</td>
                <td className="tabular nowrap">{gio(b.giaoLuc)}</td>
                <td>{b.nguoiNhan
                  ? <Badge tone="success">{b.nguoiNhan} nhận {gio(b.nhanLuc)}</Badge>
                  : <Badge tone="warning">{b.nhanCaTruc ? `Chờ ${nhanCa(b.nhanCaTruc)} nhận` : 'Không có ca sau'}</Badge>}</td>
              </tr>,
              mo === b.id && <tr key={`${b.id}-ct`}><td /><td colSpan={6}><BanGiaoChiTiet bg={b} /></td></tr>,
            ])}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
