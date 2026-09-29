import { useState } from 'react';
import type { CanNo } from '../api/dashboard';
import { CheckCircle2 } from 'lucide-react';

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
      <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem' }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.75rem' }}>Căn hộ còn nợ</div>
        {/* Trạng thái rỗng nói rõ điều gì đang đúng, không để màn trắng. */}
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', color: 'var(--text-muted)', fontSize: '0.85rem', padding: '1rem 0' }}>
          <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--success-color)' }} />
          Không căn nào còn nợ — mọi hóa đơn đã thu đủ.
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
      <div>
        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Căn hộ còn nợ nhiều nhất</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
          {ds.length} căn còn nợ{ds.length > gioiHan ? ` — đang hiện ${gioiHan} căn đầu` : ''}
        </div>
      </div>

      <ul role="list" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', listStyle: 'none', margin: 0, padding: 0, flex: 1, justifyContent: 'space-around' }}>
        {top.map((c, i) => {
          const pct = (c.soTien / lonNhat) * 100;
          const dauBang = i === 0;
          const dangXem = hover === c.canHo;
          return (
            <li key={c.canHo}>
              <div
                tabIndex={0}
                onMouseEnter={() => setHover(c.canHo)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(c.canHo)}
                onBlur={() => setHover(null)}
                aria-label={`${c.canHo}: ${c.soTien.toLocaleString('vi-VN')} nghìn đồng, ${c.soHoaDon} hóa đơn`}
                style={{
                  display: 'grid', gridTemplateColumns: '60px 1fr auto', alignItems: 'center',
                  gap: '0.625rem', borderRadius: 6, outlineOffset: 2,
                }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{c.canHo}</span>

                {/* Lollipop: đường 2px + chấm r>=4 theo đặc tả mark. Chấm mang vòng
                    màu nền để không dính vào nhãn khi hai hàng sát nhau. */}
                <div style={{ position: 'relative', height: 14, display: 'flex', alignItems: 'center' }}>
                  <div style={{
                    width: `calc(${pct}% - 5px)`, minWidth: 0, height: 2, borderRadius: 1,
                    background: dauBang || dangXem ? 'var(--chart-no-dam)' : 'var(--chart-no-nhat)',
                    transition: 'background .12s',
                  }} />
                  <span style={{
                    width: 10, height: 10, borderRadius: '50%', flexShrink: 0,
                    background: dauBang || dangXem ? 'var(--chart-no-dam)' : 'var(--chart-no-nhat)',
                    boxShadow: '0 0 0 2px var(--surface-solid)', transition: 'background .12s',
                  }} />
                </div>

                <span style={{ fontSize: '0.78rem', fontWeight: dauBang ? 700 : 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                  {c.soTien.toLocaleString('vi-VN')}k
                  <span style={{ color: 'var(--text-muted)', fontWeight: 500, marginLeft: '0.35rem' }}>· {c.soHoaDon} hđ</span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      <div style={{ borderTop: '1px solid var(--surface-border)', paddingTop: '0.625rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
        <span style={{ color: 'var(--text-secondary)' }}>Tổng nợ {ds.length} căn</span>
        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
          {ds.reduce((s2, c) => s2 + c.soTien, 0).toLocaleString('vi-VN')}k
        </span>
      </div>
    </div>
  );
}
