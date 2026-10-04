import { useState } from 'react';

/**
 * Thu phí — biểu đồ tròn (donut) hai phần.
 *
 * Ghi chú thẳng thắn: sổ tay trực quan hóa của dự án liệt kê "biểu đồ tròn hai múi"
 * vào nhóm nên tránh, vì mắt người ước lượng góc và diện tích kém hơn nhiều so với
 * đọc một con số. Nên ở đây tỷ lệ được đặt LÀM SỐ TO Ở GIỮA, và cả hai giá trị tiền
 * đều in ra bên dưới — vòng tròn để nhìn nhanh, con số mới là thứ để đọc.
 *
 * Màu: teal ↔ hổ phách. KHÔNG dùng xanh lá cho "đã thu" dù nó hợp nghĩa hơn, vì
 * xanh-lá↔hổ-phách là cặp kinh điển bị nhầm với người mù màu đỏ-lục (protan ΔE 7.9,
 * dưới ngưỡng 8); teal↔hổ phách đạt 12.5. Đã kiểm bằng validate_palette.js trên nền
 * thật của cả hai chế độ.
 */

type Phan = 'daThu' | 'chuaThu';

const TEN: Record<Phan, string> = { daThu: 'Đã thu', chuaThu: 'Chưa thu' };
const MAU: Record<Phan, string> = { daThu: 'var(--chart-da-thu)', chuaThu: 'var(--chart-chua-thu)' };

const R = 52;          // bán kính đường tâm vòng
const DAY = 18;        // độ dày vòng
const KHE = 3;         // khe hở màu nền giữa hai cung, tính theo chu vi
const CHU_VI = 2 * Math.PI * R;

export default function BieuDoThuPhi({ daThu, chuaThu }: { daThu: number; chuaThu: number }) {
  const [hover, setHover] = useState<Phan | null>(null);
  const tong = daThu + chuaThu;
  const pct = (v: number) => (tong ? (v / tong) * 100 : 0);
  const tiLeThu = Math.round(pct(daThu));

  const cung = (phan: Phan, giaTri: number, batDau: number) => {
    const dai = Math.max(0, (giaTri / (tong || 1)) * CHU_VI - KHE);
    return (
      <circle
        key={phan}
        cx="60" cy="60" r={R} fill="none"
        stroke={MAU[phan]} strokeWidth={DAY}
        strokeDasharray={`${dai} ${CHU_VI - dai}`}
        strokeDashoffset={-batDau}
        tabIndex={0} role="img"
        aria-label={`${TEN[phan]}: ${giaTri.toLocaleString('vi-VN')} nghìn đồng, ${Math.round(pct(giaTri))}%`}
        onMouseEnter={() => setHover(phan)} onMouseLeave={() => setHover(null)}
        onFocus={() => setHover(phan)} onBlur={() => setHover(null)}
        style={{ transition: 'opacity .12s', opacity: hover && hover !== phan ? 0.45 : 1, cursor: 'default' }}
      />
    );
  };

  if (!tong) {
    return (
      <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem' }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.75rem' }}>Thu phí</div>
        <div role="status" style={{ color: 'var(--text-muted)', fontSize: '0.85rem', padding: '1rem 0' }}>Chưa có hóa đơn nào.</div>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Thu phí</div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap', flex: 1 }}>
        <div style={{ position: 'relative', width: 120, height: 120, flexShrink: 0 }}>
          <svg width="120" height="120" viewBox="0 0 120 120" style={{ transform: 'rotate(-90deg)' }} aria-hidden={false}>
            {cung('daThu', daThu, 0)}
            {cung('chuaThu', chuaThu, (daThu / tong) * CHU_VI)}
          </svg>
          {/* Con số nằm giữa mới là thứ để đọc — vòng tròn chỉ để nhìn nhanh. */}
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
            <span style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>{tiLeThu}%</span>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>đã thu</span>
          </div>
        </div>

        {/* Cả hai giá trị luôn hiển thị — không giấu sau hover. */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem', minWidth: 0, flex: 1 }}>
          {(['daThu', 'chuaThu'] as Phan[]).map(k => {
            const v = k === 'daThu' ? daThu : chuaThu;
            return (
              <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: MAU[k], flexShrink: 0, alignSelf: 'center' }} />
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{TEN[k]}</span>
                <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', marginLeft: 'auto', whiteSpace: 'nowrap' }}>
                  {v.toLocaleString('vi-VN')}k
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', minWidth: 34, textAlign: 'right' }}>
                  {Math.round(pct(v))}%
                </span>
              </div>
            );
          })}
          <div style={{ borderTop: '1px solid var(--surface-border)', paddingTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Tổng phát hành</span>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{tong.toLocaleString('vi-VN')}k</span>
          </div>
        </div>
      </div>
    </div>
  );
}
