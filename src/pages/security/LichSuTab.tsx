import { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Download, History, Search, UserRound } from 'lucide-react';
import { accessApi, type AccessEvent } from '../../api/access';
import { Alert, Badge, EmptyState, LoadingState, Panel } from '../../components/ui';
import { decisionText, errorText, subjectTypeText, timeText, useSecurityOutlet } from './shared';
import { ngayDiaPhuong } from '../../utils/ngay';

export function LichSuTab() {
  const { refreshKey } = useSecurityOutlet();
  const [events, setEvents] = useState<AccessEvent[]>([]);
  const [query, setQuery] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [eventDirectionFilter, setEventDirectionFilter] = useState('');
  const [eventDecisionFilter, setEventDecisionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [loi, setLoi] = useState('');

  // [PL2 T07 - Trần Đoàn Khỏe] Lọc và xuất nhật ký ra vào.
  const filteredEvents = events.filter(event =>
    // Bỏ qua tiêu chí đang để trống. Ví dụ chọn IN và ALLOWED thì chỉ giữ lượt vào được cho phép.
    (!eventTypeFilter || event.subjectType === eventTypeFilter)
    && (!eventDirectionFilter || event.direction === eventDirectionFilter)
    && (!eventDecisionFilter || event.decision === eventDecisionFilter)
  );

  const load = useCallback(async (search = '') => {
    setLoading(true);
    // Máy chủ tìm theo từ khóa trước. Ba bộ lọc phía trên chạy trên kết quả đó ngay tại trình duyệt.
    try { setEvents(await accessApi.events(search)); setLoi(''); }
    catch (err) { setLoi(errorText(err)); }
    finally { setLoading(false); }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey
  useEffect(() => { void load(query); }, [refreshKey]);

  function exportEvents() {
    if (!filteredEvents.length) return;
    const header = ['Đối tượng', 'Loại', 'Mã định danh', 'Căn hộ', 'Chiều', 'Kết quả', 'Thời gian', 'Ghi chú'];
    // Xuất từ filteredEvents để các dòng trong tệp CSV khớp với những lượt đang xem sau khi lọc.
    const rows = filteredEvents.map(event => [
      event.subjectName,
      subjectTypeText(event.subjectType),
      event.identifier,
      event.apartmentCode || '',
      event.direction === 'IN' ? 'Vào' : 'Ra',
      decisionText(event.decision),
      timeText(event.occurredAt),
      event.note || '',
    ]);
    const csv = [header, ...rows].map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `nhat-ky-ra-vao-${ngayDiaPhuong()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return <Panel title="Lịch sử ra/vào" icon={<UserRound className="w-4 h-4 text-accent" />} actions={<span className="text-xs text-muted tabular">{filteredEvents.length}/{events.length}</span>}>
    <form className="toolbar" onSubmit={e => { e.preventDefault(); void load(query); }}>
      <div className="search-box">
        <Search />
        <input className="form-input" type="search" aria-label="Tìm tên, mã, căn hộ" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm tên, mã, căn hộ" />
      </div>
      <button className="btn btn-secondary" type="submit"><Search className="w-4 h-4" /> Tìm</button>
      <select aria-label="Lọc loại đối tượng" className="form-input compact" value={eventTypeFilter} onChange={e => setEventTypeFilter(e.target.value)}><option value="">Tất cả loại</option><option value="RESIDENT">Cư dân</option><option value="VEHICLE">Phương tiện</option><option value="VISITOR">Khách</option><option value="SHIPPER">Shipper</option><option value="STAFF">Nhân viên</option></select>
      <select aria-label="Lọc chiều ra vào" className="form-input compact" value={eventDirectionFilter} onChange={e => setEventDirectionFilter(e.target.value)}><option value="">Tất cả chiều</option><option value="IN">Vào</option><option value="OUT">Ra</option></select>
      <select aria-label="Lọc kết quả" className="form-input compact" value={eventDecisionFilter} onChange={e => setEventDecisionFilter(e.target.value)}><option value="">Tất cả kết quả</option><option value="ALLOWED">Được phép</option><option value="DENIED">Từ chối</option></select>
      <button className="btn btn-secondary ml-auto" type="button" onClick={exportEvents} disabled={!filteredEvents.length}><Download className="w-4 h-4" /> Xuất CSV</button>
    </form>
    {loi && <div className="mb-4"><Alert tone="danger" title="Không tải được lịch sử" action={<button className="btn btn-secondary btn-sm" onClick={() => void load(query)}>Thử lại</button>}>{loi}</Alert></div>}
    {loading && !events.length ? <LoadingState />
      : filteredEvents.length ? <div className="table-container"><table>
        <thead><tr><th>Đối tượng</th><th>Mã / căn hộ</th><th>Chiều</th><th>Kết quả</th><th>Thời gian</th></tr></thead>
        <tbody>{filteredEvents.map(event => <tr key={event.id}>
          <td><b>{event.subjectName}</b><span className="cell-sub">{subjectTypeText(event.subjectType)} · {event.accessMethod}</span></td>
          <td>{event.identifier}<span className="cell-sub">{event.apartmentCode || '—'}</span></td>
          <td><span className={`row sec-tight nowrap ${event.direction === 'IN' ? 'text-success' : 'text-accent'}`}>{event.direction === 'IN' ? <><ArrowDownToLine className="w-4 h-4" /> Vào</> : <><ArrowUpFromLine className="w-4 h-4" /> Ra</>}</span></td>
          <td><Badge tone={event.decision === 'ALLOWED' ? 'success' : 'danger'}>{decisionText(event.decision)}</Badge></td>
          <td>{timeText(event.occurredAt)}<span className="cell-sub">{event.note || 'Không có ghi chú'}</span></td>
        </tr>)}</tbody>
      </table></div>
      : !loi && <EmptyState icon={<History className="w-5 h-5" />}
        title={events.length ? 'Không có bản ghi khớp bộ lọc' : 'Chưa có lịch sử ra/vào'}
        description={events.length ? 'Thử bỏ bớt bộ lọc hoặc đổi từ khóa tìm.' : 'Lượt quét mặt, quét mã và kiểm tra tay sẽ được ghi ở đây.'} />}
  </Panel>;
}
