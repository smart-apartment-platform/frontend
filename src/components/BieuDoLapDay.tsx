import { useState } from 'react';
import type { PhanBo, PhanBoTheoToa } from '../api/dashboard';
import { Table2, BarChart3 } from 'lucide-react';

/**
 * Biểu đồ tình trạng căn hộ — thanh xếp chồng ngang.
 *
 * Bộ màu (`--chart-*` trong index.css) đã chạy qua validate_palette.js trên nền thật
 * của cả hai chế độ, không phải chọn bằng mắt. Thứ tự xếp chồng CỐ Ý đặt "Trống" ở
 * giữa: xanh↔hổ phách là cặp yếu nhất với người mù màu đỏ-lục (ΔE 7.9), nên hai màu
 * đó không được kề nhau.
 *
 * Ba thứ tách biệt các đoạn: khe 2px màu nền, nhãn chữ trực tiếp, và chú giải — chứ
 * không phải viền. Danh tính không bao giờ chỉ nằm ở màu.
 */

const TEN: Record<keyof PhanBo, string> = {
  OCCUPIED: 'Đang ở',
  VACANT: 'Trống',
  MAINTENANCE: 'Bảo trì',
};

/** Trống nằm GIỮA để xanh và hổ phách không kề nhau — xem javadoc ở trên. */
const THU_TU: (keyof PhanBo)[] = ['OCCUPIED', 'VACANT', 'MAINTENANCE'];

const MAU: Record<keyof PhanBo, string> = {
  OCCUPIED: 'var(--chart-dang-o)',
  VACANT: 'var(--chart-trong)',
  MAINTENANCE: 'var(--chart-bao-tri)',
};

/** Chữ đặt TRONG nền màu: chọn trắng hay mực theo độ sáng của nền, để luôn đủ tương phản. */
const chuTrenNen = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.35 ? '#0f172a' : '#ffffff';
};
const HEX: Record<keyof PhanBo, string> = { OCCUPIED: '#059669', VACANT: '#6366f1', MAINTENANCE: '#d97706' };

function Thanh({ pb, cao = 22, nhanTrong }: { pb: PhanBo; cao?: number; nhanTrong: boolean }) {
  const [hover, setHover] = useState<keyof PhanBo | null>(null);
  const tong = THU_TU.reduce((s, k) => s + pb[k], 0);
  if (!tong) return <div style={{ height: cao, borderRadius: 4, background: 'var(--surface-hover)' }} />;

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', gap: 2, height: cao }}>
        {THU_TU.filter(k => pb[k] > 0).map((k, i, ds) => {
          const pct = (pb[k] / tong) * 100;
          const dau = i === 0, cuoi = i === ds.length - 1;
          return (
            <div key={k}
              tabIndex={0} role="img"
              aria-label={`${TEN[k]}: ${pb[k]} căn, ${Math.round(pct)}%`}
              onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)}
              /* Bàn phím phải chạm tới được tooltip, không chỉ chuột. */
              onFocus={() => setHover(k)} onBlur={() => setHover(null)}
              style={{
                flexGrow: pb[k], flexBasis: 0, background: MAU[k],
                borderRadius: `${dau ? 4 : 0}px ${cuoi ? 4 : 0}px ${cuoi ? 4 : 0}px ${dau ? 4 : 0}px`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'default', transition: 'filter .12s',
                filter: hover && hover !== k ? 'saturate(0.55)' : undefined,
              }}>
              {/* Nhãn chỉ đặt trong đoạn khi chắc chắn đủ chỗ — không dùng overflow:hidden,
                  vì cắt cụt chữ còn tệ hơn là không có nhãn. Đoạn hẹp để chú giải gánh. */}
              {nhanTrong && pct >= 14 && (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: chuTrenNen(HEX[k]) }}>{pb[k]}</span>
              )}
            </div>
          );
        })}
      </div>
      {hover && (
        <div style={{
          position: 'absolute', bottom: cao + 6, left: '50%', transform: 'translateX(-50%)',
          background: 'var(--surface-solid)', border: '1px solid var(--surface-border)',
          borderRadius: 6, boxShadow: 'var(--shadow-lg)', padding: '0.3rem 0.6rem',
          fontSize: '0.75rem', whiteSpace: 'nowrap', zIndex: 5, color: 'var(--text-primary)',
        }}>
          <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: MAU[hover], marginRight: 6 }} />
          {TEN[hover]}: <strong>{pb[hover]}</strong> căn ({Math.round((pb[hover] / tong) * 100)}%)
        </div>
      )}
    </div>
  );
}

function ChuGiai({ pb }: { pb: PhanBo }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.875rem', fontSize: '0.78rem' }}>
      {THU_TU.map(k => (
        <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-secondary)' }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: MAU[k], flexShrink: 0 }} />
          {TEN[k]} <strong style={{ color: 'var(--text-primary)' }}>{pb[k]}</strong>
        </span>
      ))}
    </div>
  );
}

export default function BieuDoLapDay({ lapDay, theoToa }: { lapDay: PhanBo; theoToa: PhanBoTheoToa[] }) {
  const [bang, setBang] = useState(false);
  const tong = THU_TU.reduce((s, k) => s + lapDay[k], 0);
  const tiLe = tong ? Math.round((lapDay.OCCUPIED / tong) * 100) : 0;
  const rongNhat = Math.max(1, ...theoToa.map(t => t.tong));

  return (
    <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
        <div>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Tỷ lệ lấp đầy</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1, marginTop: '0.25rem' }}>{tiLe}%</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{lapDay.OCCUPIED}/{tong} căn đang có người ở</div>
        </div>
        <button className="btn-icon" onClick={() => setBang(b => !b)} aria-label={bang ? 'Xem biểu đồ' : 'Xem dạng bảng'} title={bang ? 'Xem biểu đồ' : 'Xem dạng bảng'}>
          {bang ? <BarChart3 className="w-4 h-4" /> : <Table2 className="w-4 h-4" />}
        </button>
      </div>

      {bang ? (
        /* Bảng số liệu: mọi giá trị đều đọc được không cần phân biệt màu. */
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
          <Thanh pb={lapDay} cao={24} nhanTrong />
          <ChuGiai pb={lapDay} />

          <div style={{ borderTop: '1px solid var(--surface-border)', paddingTop: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Theo tòa</div>
            {theoToa.map(t => (
              <div key={t.toa} style={{ display: 'grid', gridTemplateColumns: '32px 1fr 28px', alignItems: 'center', gap: '0.625rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{t.toa}</span>
                {/* Thanh chiếm chỗ theo TỔNG số căn của tòa, để so được tòa to tòa nhỏ —
                    không kéo giãn mỗi tòa thành 100%. */}
                <div style={{ width: `${(t.tong / rongNhat) * 100}%`, minWidth: 40 }}>
                  <Thanh pb={t} cao={18} nhanTrong={false} />
                </div>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', textAlign: 'right' }}>{t.tong}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
