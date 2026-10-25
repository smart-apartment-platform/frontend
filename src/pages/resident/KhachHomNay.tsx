import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Users } from 'lucide-react';
import { visitorsApi, type Visitor } from '../../api/visitors';
import { guestStatus, isGuestToday, timeRangeText } from './khachNhan';
import { Empty, Panel, Status } from './ui';

/** Khách của căn trong hôm nay (chờ duyệt/đã duyệt) — chuyển từ trang tổng quan cũ /resident. */
export function KhachHomNay() {
  const [guests, setGuests] = useState<Visitor[] | null>(null);
  const [loi, setLoi] = useState('');
  useEffect(() => { visitorsApi.mine().then(setGuests).catch(err => setLoi(err instanceof Error ? err.message : 'Không tải được khách thăm.')); }, []);
  const todayGuests = (guests ?? []).filter(isGuestToday);
  return <Panel title="Khách hôm nay" icon={<Users className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}>
    {loi ? <p style={{ color: 'var(--danger-color)', margin: 0 }}>{loi}</p> : guests === null ? <Empty>Đang tải…</Empty> : <>
      {todayGuests.map(v => { const s = guestStatus(v); return <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem', padding: '.6rem 0', borderBottom: '1px solid var(--surface-border)' }}><span>{v.fullName}<small style={{ display: 'block', color: 'var(--text-muted)' }}>{timeRangeText(v)}</small></span><Status tone={s.tone}>{s.label}</Status></div>; })}
      {todayGuests.length === 0 && <Empty>Hôm nay chưa có khách đăng ký.</Empty>}
      <Link to="/resident/visitors" className="btn btn-secondary" style={{ marginTop: '.75rem', textDecoration: 'none' }}>Quản lý khách thăm <ArrowRight className="w-4 h-4" /></Link>
    </>}
  </Panel>;
}
