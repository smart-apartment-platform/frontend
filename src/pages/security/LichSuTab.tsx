import { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Download, Search, UserRound } from 'lucide-react';
import { accessApi, type AccessEvent } from '../../api/access';
import { decisionText, errorText, subjectTypeText, timeText, useSecurityOutlet } from './shared';

export function LichSuTab() {
  const { refreshKey, notify } = useSecurityOutlet();
  const [events, setEvents] = useState<AccessEvent[]>([]);
  const [query, setQuery] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [eventDirectionFilter, setEventDirectionFilter] = useState('');
  const [eventDecisionFilter, setEventDecisionFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const filteredEvents = events.filter(event =>
    (!eventTypeFilter || event.subjectType === eventTypeFilter)
    && (!eventDirectionFilter || event.direction === eventDirectionFilter)
    && (!eventDecisionFilter || event.decision === eventDecisionFilter)
  );

  const load = useCallback(async (search = '') => {
    setLoading(true);
    try { setEvents(await accessApi.events(search)); }
    catch (err) { notify(errorText(err), 'error'); }
    finally { setLoading(false); }
  }, [notify]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey
  useEffect(() => { void load(query); }, [refreshKey]);

  function exportEvents() {
    if (!filteredEvents.length) return;
    const header = ['Đối tượng', 'Loại', 'Mã định danh', 'Căn hộ', 'Chiều', 'Kết quả', 'Thời gian', 'Ghi chú'];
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
    link.download = `nhat-ky-ra-vao-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    <section className="glass-panel" style={{ padding: '1.25rem' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}><div style={{ display: 'flex', alignItems: 'center', gap: '.55rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem' }}><UserRound className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Lịch sử ra/vào</h2><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{filteredEvents.length}/{events.length}</span></div><div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}><select aria-label="Lọc loại đối tượng" className="form-input" value={eventTypeFilter} onChange={e => setEventTypeFilter(e.target.value)}><option value="">Tất cả loại</option><option value="RESIDENT">Cư dân</option><option value="VEHICLE">Phương tiện</option><option value="VISITOR">Khách</option><option value="SHIPPER">Shipper</option><option value="STAFF">Nhân viên</option></select><select aria-label="Lọc chiều ra vào" className="form-input" value={eventDirectionFilter} onChange={e => setEventDirectionFilter(e.target.value)}><option value="">Tất cả chiều</option><option value="IN">Vào</option><option value="OUT">Ra</option></select><select aria-label="Lọc kết quả" className="form-input" value={eventDecisionFilter} onChange={e => setEventDecisionFilter(e.target.value)}><option value="">Tất cả kết quả</option><option value="ALLOWED">Được phép</option><option value="DENIED">Từ chối</option></select><button className="btn btn-secondary" type="button" onClick={exportEvents} disabled={!filteredEvents.length}><Download className="w-4 h-4" /> Xuất CSV</button></div><form onSubmit={e => { e.preventDefault(); void load(query); }} style={{ display: 'flex', gap: '.5rem', width: '100%' }}><input className="form-input" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm tên, mã, căn hộ" /><button className="btn btn-secondary" type="submit"><Search className="w-4 h-4" /> Tìm</button></form></div>{filteredEvents.length ? <div className="table-container"><table><thead><tr><th>Đối tượng</th><th>Mã / căn hộ</th><th>Chiều</th><th>Kết quả</th><th>Thời gian</th></tr></thead><tbody>{filteredEvents.map(event => <tr key={event.id}><td><b>{event.subjectName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{subjectTypeText(event.subjectType)} · {event.accessMethod}</small></td><td>{event.identifier}<small style={{ display: 'block', color: 'var(--text-muted)' }}>{event.apartmentCode || '—'}</small></td><td style={{ color: event.direction === 'IN' ? 'var(--success-color)' : 'var(--primary-color)' }}>{event.direction === 'IN' ? <><ArrowDownToLine className="w-4 h-4" /> Vào</> : <><ArrowUpFromLine className="w-4 h-4" /> Ra</>}</td><td><span className={`badge ${event.decision === 'ALLOWED' ? 'badge-success' : 'badge-warning'}`}>{decisionText(event.decision)}</span></td><td>{timeText(event.occurredAt)}<small style={{ display: 'block', color: 'var(--text-muted)' }}>{event.note || 'Không có ghi chú'}</small></td></tr>)}</tbody></table></div> : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>{loading ? 'Đang tải…' : events.length ? 'Không có bản ghi khớp bộ lọc.' : 'Chưa có lịch sử ra/vào.'}</div>}</section>
  </div>;
}
