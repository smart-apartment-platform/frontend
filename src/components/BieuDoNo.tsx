import { useState } from 'react';
import type { CanNo } from '../api/dashboard';
import { CheckCircle2 } from 'lucide-react';
import { Panel, EmptyState } from './ui';

/**
 * Xếp hạng căn hộ còn nợ — lollipop: đường mảnh kết thúc bằng một chấm.
 *
 * Cùng đọc được thứ hạng như thanh đặc nhưng ít mực hơn hẳn, nên đứng cạnh donut và
 * biểu đồ cột thì không tranh phần nhìn. Việc của dữ liệu ở đây là "so sánh độ lớn",
 * nên dùng MỘT sắc thay vì bộ màu định danh — một chuỗi thì tiêu đề đã nói đang vẽ gì,
 * không cần chú giải.
 *
 * Nhấn mạnh thay vì định danh: căn đứng đầu dùng sắc đậm, còn lại lùi về sắc nhạt.
 * Khi câu chuyện là "căn này nợ nhiều nhất" thì đó là nhấn mạnh, không phải sáu màu
 * khác nhau cho sáu căn.
 */
export default function BieuDoNo({ ds, gioiHan = 6 }: { ds: CanNo[]; gioiHan?: number }) {
  const [hover, setHover] = useState<string | null>(null);
  const top = ds.slice(0, gioiHan);
  const lonNhat = Math.max(1, ...top.map(c => c.soTien));

  if (!ds.length) {
    return (
      <Panel title="Căn hộ còn nợ">
        {/* Trạng thái rỗng nói rõ điều gì đang đúng, không để màn trắng. */}
        <div role="status">
          <EmptyState icon={<CheckCircle2 className="w-5 h-5 text-success" />} title="Không căn nào còn nợ"
            description="Mọi hóa đơn đã thu đủ." />
        </div>
      </Panel>
    );
  }

  return (
    <Panel title="Căn hộ còn nợ nhiều nhất">
      <div className="text-xs text-muted">
        {ds.length} căn còn nợ{ds.length > gioiHan ? ` — đang hiện ${gioiHan} căn đầu` : ''}
      </div>

      <ul role="list" className="lollipop-list">
        {top.map((c, i) => {
          const pct = (c.soTien / lonNhat) * 100;
          const dauBang = i === 0;
          const dangXem = hover === c.canHo;
          const mau = dauBang || dangXem ? 'var(--chart-no-dam)' : 'var(--chart-no-nhat)';
          return (
            <li key={c.canHo}>
              <div
                className="lollipop-row"
                tabIndex={0}
                onMouseEnter={() => setHover(c.canHo)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(c.canHo)}
                onBlur={() => setHover(null)}
                aria-label={`${c.canHo}: ${c.soTien.toLocaleString('vi-VN')} nghìn đồng, ${c.soHoaDon} hóa đơn`}>
                <span className="font-semibold text-secondary">{c.canHo}</span>

                {/* Lollipop: đường 2px + chấm r>=4 theo đặc tả mark. Chấm mang vòng
                    màu nền để không dính vào nhãn khi hai hàng sát nhau. */}
                <div className="lollipop-track">
                  <div className="lollipop-line" style={{ width: `calc(${pct}% - 5px)`, background: mau }} />
                  <span className="lollipop-dot" style={{ background: mau }} />
                </div>

                <span className={`text-primary tabular ${dauBang ? 'font-bold' : 'font-semibold'} nowrap`}>
                  {c.soTien.toLocaleString('vi-VN')}k
                  <span className="text-muted font-medium so-hd">· {c.soHoaDon} hđ</span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="chart-foot">
        <span className="text-secondary">Tổng nợ {ds.length} căn</span>
        <span className="font-bold text-primary tabular">
          {ds.reduce((s2, c) => s2 + c.soTien, 0).toLocaleString('vi-VN')}k
        </span>
      </div>
    </Panel>
  );
}
