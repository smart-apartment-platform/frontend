import { useState } from 'react';
import { Receipt } from 'lucide-react';
import { Panel, EmptyState } from './ui';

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
        style={{ opacity: hover && hover !== phan ? 0.45 : 1 }}
      />
    );
  };

  if (!tong) {
    return (
      <Panel title="Thu phí">
        <div role="status">
          <EmptyState icon={<Receipt className="w-5 h-5" />} title="Chưa có hóa đơn nào"
            description="Khi phát hành hóa đơn, tỷ lệ đã thu sẽ hiện ở đây." />
        </div>
      </Panel>
    );
  }

  return (
    <Panel title="Thu phí">
      <div className="row gap-5 flex-1">
        <div className="donut">
          <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden={false}>
            {cung('daThu', daThu, 0)}
            {cung('chuaThu', chuaThu, (daThu / tong) * CHU_VI)}
          </svg>
          {/* Con số nằm giữa mới là thứ để đọc — vòng tròn chỉ để nhìn nhanh. */}
          <div className="donut-center">
            <span className="chart-big tabular">{tiLeThu}%</span>
            <span className="text-muted donut-sub">đã thu</span>
          </div>
        </div>

        {/* Cả hai giá trị luôn hiển thị — không giấu sau hover. */}
        <div className="stack-sm flex-1">
          {(['daThu', 'chuaThu'] as Phan[]).map(k => {
            const v = k === 'daThu' ? daThu : chuaThu;
            return (
              <div key={k} className="donut-row">
                <span className="swatch" style={{ background: MAU[k] }} />
                <span className="text-secondary donut-label">{TEN[k]}</span>
                <span className="ml-auto font-bold text-primary tabular">{v.toLocaleString('vi-VN')}k</span>
                <span className="text-muted tabular donut-pct">{Math.round(pct(v))}%</span>
              </div>
            );
          })}
          <div className="chart-foot">
            <span className="text-secondary">Tổng phát hành</span>
            <span className="font-bold text-primary tabular">{tong.toLocaleString('vi-VN')}k</span>
          </div>
        </div>
      </div>
    </Panel>
  );
}
