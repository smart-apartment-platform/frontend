import { useState } from 'react';
import type { CanNo } from '../api/dashboard';
import { CheckCircle2 } from 'lucide-react';

/**
 * Xếp hạng căn hộ còn nợ — thanh ngang, MỘT sắc màu.
 *
 * Việc của dữ liệu ở đây là "so sánh độ lớn", không phải "phân biệt các nhóm", nên
 * dùng thang tuần tự một sắc (đậm dần theo số tiền) thay vì bộ màu định danh. Một
 * chuỗi thì không cần chú giải — tiêu đề đã nói đang vẽ gì.
 *
 * Căn đứng đầu được làm nổi, phần còn lại lùi lại làm nền: khi câu chuyện là "căn này
 * nợ nhiều nhất" thì đó là nhấn mạnh, không phải định danh.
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

      <ul role="list" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', listStyle: 'none', margin: 0, padding: 0 }}>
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

                <div style={{ height: 14, display: 'flex' }}>
                  <div style={{
                    width: `${pct}%`, minWidth: 3, borderRadius: '2px 4px 4px 2px',
                    /* Nhấn mạnh: căn đầu bảng dùng sắc chính, còn lại lùi về sắc nhạt —
                       không phải bảy màu khác nhau cho bảy căn. */
                    background: dauBang || dangXem ? 'var(--chart-no-dam)' : 'var(--chart-no-nhat)',
                    transition: 'background .12s',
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
    </div>
  );
}
