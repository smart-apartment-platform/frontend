import { useState } from 'react';
import type { PhanBo, PhanBoTheoToa } from '../api/dashboard';
import { Table2, BarChart3, Building2 } from 'lucide-react';
import { Panel, EmptyState } from './ui';

/**
 * Tình trạng căn hộ — cột xếp chồng, mỗi cột một tòa.
 *
 * Một hình vẽ thay cho hai: bản trước có một thanh tổng ở trên rồi lặp lại năm thanh
 * "theo tòa" ở dưới, cao gấp đôi hai card bên cạnh. Cột theo tòa đã nói cả hai chuyện
 * — thành phần từng tòa, và so được tòa nào nhiều căn hơn.
 *
 * Màu (`--chart-*`) đã chạy validate_palette.js trên nền thật của cả hai chế độ.
 * Thứ tự xếp chồng CỐ Ý đặt "Trống" ở giữa: xanh↔hổ phách là cặp yếu nhất với người
 * mù màu đỏ-lục (protan ΔE 7.9), không được kề nhau.
 */

const TEN: Record<keyof PhanBo, string> = {
  OCCUPIED: 'Đang ở', VACANT: 'Trống', MAINTENANCE: 'Bảo trì',
};
/** Trống ở GIỮA — xem javadoc. Xếp từ đáy cột lên. */
const THU_TU: (keyof PhanBo)[] = ['OCCUPIED', 'VACANT', 'MAINTENANCE'];
const MAU: Record<keyof PhanBo, string> = {
  OCCUPIED: 'var(--chart-dang-o)', VACANT: 'var(--chart-trong)', MAINTENANCE: 'var(--chart-bao-tri)',
};

const CAO = 132;   // vùng vẽ
const DAY = 24;    // cột <= 24px theo đặc tả mark

export default function BieuDoLapDay({ lapDay, theoToa }: { lapDay: PhanBo; theoToa: PhanBoTheoToa[] }) {
  const [bang, setBang] = useState(false);
  const [hover, setHover] = useState<{ toa: string; k: keyof PhanBo } | null>(null);

  const tong = THU_TU.reduce((s, k) => s + lapDay[k], 0);
  const tiLe = tong ? Math.round((lapDay.OCCUPIED / tong) * 100) : 0;
  const caoNhat = Math.max(1, ...theoToa.map(t => t.tong));

  const nutBang = (
    <button className="btn-icon" onClick={() => setBang(b => !b)}
      aria-label={bang ? 'Xem biểu đồ' : 'Xem dạng bảng'} title={bang ? 'Xem biểu đồ' : 'Xem dạng bảng'} aria-pressed={bang}>
      {bang ? <BarChart3 className="w-4 h-4" /> : <Table2 className="w-4 h-4" />}
    </button>
  );

  return (
    <Panel title="Tỷ lệ lấp đầy" actions={tong ? nutBang : undefined}>
      {!tong ? (
        <EmptyState icon={<Building2 className="w-5 h-5" />} title="Chưa có căn hộ nào"
          description="Thêm căn hộ ở trang Căn hộ để xem tỷ lệ lấp đầy." />
      ) : <>
      <div>
        <div className="chart-big tabular">{tiLe}%</div>
        <div className="text-xs text-muted">{lapDay.OCCUPIED}/{tong} căn đang có người ở</div>
      </div>

      {bang ? (
        /* Bảng: mọi giá trị đọc được không cần phân biệt màu. */
        <table className="chart-table">
          <thead>
            <tr>
              <th scope="col">Tòa</th>
              {THU_TU.map(k => <th key={k} scope="col">{TEN[k]}</th>)}
              <th scope="col">Tổng</th>
            </tr>
          </thead>
          <tbody>
            {theoToa.map(t => (
              <tr key={t.toa}>
                <td className="font-semibold">{t.toa}</td>
                {THU_TU.map(k => <td key={k} className="tabular">{t[k]}</td>)}
                <td className="font-bold tabular">{t.tong}</td>
              </tr>
            ))}
            <tr className="total">
              <td>Toàn khu</td>
              {THU_TU.map(k => <td key={k} className="tabular">{lapDay[k]}</td>)}
              <td className="tabular">{tong}</td>
            </tr>
          </tbody>
        </table>
      ) : (
        <>
          <div className="chart-area">
            <div className="bars" style={{ height: CAO }}>
              {theoToa.map(t => (
                <div key={t.toa} className="bar-col">
                  <span className="text-primary font-bold tabular">{t.tong}</span>
                  {/* Cột dựng từ đáy lên; khe 2px màu nền tách các đoạn, không vẽ viền. */}
                  <div className="bar-stack" style={{ width: DAY, height: (t.tong / caoNhat) * (CAO - 26) }}>
                    {THU_TU.filter(k => t[k] > 0).map((k, i, ds) => (
                      <div key={k} className="bar-seg"
                        tabIndex={0} role="img"
                        aria-label={`Tòa ${t.toa}, ${TEN[k]}: ${t[k]} căn`}
                        onMouseEnter={() => setHover({ toa: t.toa, k })} onMouseLeave={() => setHover(null)}
                        onFocus={() => setHover({ toa: t.toa, k })} onBlur={() => setHover(null)}
                        style={{
                          flexGrow: t[k], background: MAU[k],
                          /* bo 4px ở đầu mút trên, vuông ở chân đế */
                          borderRadius: i === ds.length - 1 ? '4px 4px 0 0' : 0,
                          filter: hover && !(hover.toa === t.toa && hover.k === k) ? 'saturate(0.5)' : undefined,
                        }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="bar-labels">
              {theoToa.map(t => (
                <span key={t.toa} className="text-secondary" style={{ width: DAY }}>{t.toa}</span>
              ))}
            </div>
            {hover && (
              <div className="chart-tooltip" role="status">
                <span className="swatch" style={{ background: MAU[hover.k] }} />
                {hover.toa} · {TEN[hover.k]}: <strong>{theoToa.find(t => t.toa === hover.toa)?.[hover.k]}</strong> căn
              </div>
            )}
          </div>

          <div className="chart-legend">
            {THU_TU.map(k => (
              <span key={k}>
                <span className="swatch" style={{ background: MAU[k] }} />
                {TEN[k]} <strong className="text-primary tabular">{lapDay[k]}</strong>
              </span>
            ))}
          </div>
        </>
      )}
      </>}
    </Panel>
  );
}
