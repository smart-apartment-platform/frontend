import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw, UserPlus, Users } from 'lucide-react';
import { visitorsApi, type Visitor } from '../../api/visitors';
import { Alert, Badge, EmptyState, Panel, Skeleton } from '../../components/ui';
import { guestStatus, isGuestToday, timeRangeText } from './khachNhan';

/** Khách của căn trong hôm nay (chờ duyệt/đã duyệt) — chuyển từ trang tổng quan cũ /resident. */
export function KhachHomNay() {
  const [guests, setGuests] = useState<Visitor[] | null>(null);
  const [loi, setLoi] = useState('');
  const tai = useCallback(() => {
    setLoi('');
    visitorsApi.mine().then(setGuests).catch(err => setLoi(err instanceof Error ? err.message : 'Không tải được khách thăm.'));
  }, []);
  useEffect(() => { tai(); }, [tai]);
  const todayGuests = (guests ?? []).filter(isGuestToday);
  return <Panel title="Khách hôm nay" icon={<Users className="w-4 h-4 text-accent" />}
    actions={<Link to="/resident/visitors" className="btn btn-ghost btn-sm">Quản lý <ArrowRight className="w-4 h-4" /></Link>}>
    {loi ? <Alert tone="danger" action={<button type="button" className="btn btn-secondary btn-sm" onClick={tai}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>{loi}</Alert>
      : guests === null ? <Skeleton lines={2} />
      : todayGuests.length === 0 ? <EmptyState icon={<Users className="w-5 h-5" />} title="Hôm nay chưa có khách đăng ký"
          action={<Link to="/resident/visitors" className="btn btn-secondary btn-sm"><UserPlus className="w-4 h-4" /> Đăng ký khách</Link>} />
      : todayGuests.map(v => { const s = guestStatus(v); return <div key={v.id} className="list-row">
          <div className="flex-1"><div className="font-semibold truncate">{v.fullName}</div><div className="text-xs text-muted">{timeRangeText(v)}</div></div>
          <Badge tone={s.tone}>{s.label}</Badge>
        </div>; })}
  </Panel>;
}
