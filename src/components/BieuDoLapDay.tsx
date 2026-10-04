import { useState } from 'react';
import type { PhanBo, PhanBoTheoToa } from '../api/dashboard';
import { Table2, BarChart3 } from 'lucide-react';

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

  return (
    <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
        <div>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Tỷ lệ lấp đầy</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1, marginTop: '0.25rem' }}>{tiLe}%</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{lapDay.OCCUPIED}/{tong} căn đang có người ở</div>
        </div>
        <button className="btn-icon" onClick={() => setBang(b => !b)}
          aria-label={bang ? 'Xem biểu đồ' : 'Xem dạng bảng'} title={bang ? 'Xem biểu đồ' : 'Xem dạng bảng'}>
          {bang ? <BarChart3 className="w-4 h-4" /> : <Table2 className="w-4 h-4" />}
        </button>
      </div>

      {bang ? (
        /* Bảng: mọi giá trị đọc được không cần phân biệt màu. */
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
          <thead>
            <tr style={{ color: 'var(--text-secondary)', textAlign: 'right' }}>
              <th style={{ textAlign: 'left', padding: '0.35rem 0' }}>Tòa</th>
              {THU_TU.map(k => <th key={k} style={{ padding: '0.35rem 0' }}>{TEN[k]}</th>)}
              <th style={{ padding: '0.35rem 0' }}>Tổng</th>
            </tr>
          </thead>
          <tbody>
            {theoToa.map(t => (
              <tr key={t.toa} style={{ borderTop: '1px solid var(--surface-border)', textAlign: 'right' }}>
                <td style={{ textAlign: 'left', padding: '0.35rem 0', fontWeight: 600 }}>{t.toa}</td>
                {THU_TU.map(k => <td key={k} style={{ padding: '0.35rem 0' }}>{t[k]}</td>)}
                <td style={{ padding: '0.35rem 0', fontWeight: 700 }}>{t.tong}</td>
              </tr>
            ))}
            <tr style={{ borderTop: '2px solid var(--surface-border)', textAlign: 'right', fontWeight: 700 }}>
              <td style={{ textAlign: 'left', padding: '0.35rem 0' }}>Toàn khu</td>
              {THU_TU.map(k => <td key={k} style={{ padding: '0.35rem 0' }}>{lapDay[k]}</td>)}
              <td style={{ padding: '0.35rem 0' }}>{tong}</td>
            </tr>
          </tbody>
        </table>
      ) : (
        <>
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', height: CAO, borderBottom: '1px solid var(--surface-border)' }}>
              {theoToa.map(t => (
                <div key={t.toa} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)' }}>{t.tong}</span>
                  {/* Cột dựng từ đáy lên; khe 2px màu nền tách các đoạn, không vẽ viền. */}
                  <div style={{ display: 'flex', flexDirection: 'column-reverse', gap: 2, width: DAY, height: (t.tong / caoNhat) * (CAO - 26) }}>
                    {THU_TU.filter(k => t[k] > 0).map((k, i, ds) => (
                      <div key={k}
                        tabIndex={0} role="img"
                        aria-label={`Tòa ${t.toa}, ${TEN[k]}: ${t[k]} căn`}
                        onMouseEnter={() => setHover({ toa: t.toa, k })} onMouseLeave={() => setHover(null)}
                        onFocus={() => setHover({ toa: t.toa, k })} onBlur={() => setHover(null)}
                        style={{
                          flexGrow: t[k], flexBasis: 0, background: MAU[k],
                          /* bo 4px ở đầu mút trên, vuông ở chân đế */
                          borderRadius: i === ds.length - 1 ? '4px 4px 0 0' : 0,
                          transition: 'filter .12s',
                          filter: hover && !(hover.toa === t.toa && hover.k === k) ? 'saturate(0.5)' : undefined,
                        }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: '0.35rem' }}>
              {theoToa.map(t => (
                <span key={t.toa} style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', width: DAY, textAlign: 'center' }}>{t.toa}</span>
              ))}
            </div>
            {hover && (
              <div style={{
                position: 'absolute', top: -6, left: '50%', transform: 'translateX(-50%)',
                background: 'var(--surface-solid)', border: '1px solid var(--surface-border)',
                borderRadius: 6, boxShadow: 'var(--shadow-lg)', padding: '0.3rem 0.6rem',
                fontSize: '0.75rem', whiteSpace: 'nowrap', zIndex: 5, color: 'var(--text-primary)',
              }}>
                <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: MAU[hover.k], marginRight: 6 }} />
                {hover.toa} · {TEN[hover.k]}: <strong>{theoToa.find(t => t.toa === hover.toa)?.[hover.k]}</strong> căn
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.875rem', fontSize: '0.78rem' }}>
            {THU_TU.map(k => (
              <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-secondary)' }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: MAU[k], flexShrink: 0 }} />
                {TEN[k]} <strong style={{ color: 'var(--text-primary)' }}>{lapDay[k]}</strong>
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
