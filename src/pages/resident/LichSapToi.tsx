import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, RefreshCw } from 'lucide-react';
import { lichBaoTriApi, type LichBaoTri } from '../../api/manager';
import { dangDienRa, khoangGioText, nhanLoaiLich, phamViText } from '../../components/lichBaoTriNhan';
import { Alert, Badge, EmptyState, Panel, Skeleton } from '../../components/ui';

/** Thẻ "Lịch sắp tới" của cư dân: bảo trì / cắt điện / cắt nước thuộc phạm vi của mình. */
export function LichSapToi() {
  const [ds, setDs] = useState<LichBaoTri[] | null>(null);
  const [loi, setLoi] = useState(false);
  const [lanTai, setLanTai] = useState(0);

  useEffect(() => {
    let huy = false;
    lichBaoTriApi.cuaToi().then(r => { if (!huy) { setDs(r); setLoi(false); } }).catch(() => { if (!huy) setLoi(true); });
    return () => { huy = true; };
  }, [lanTai]);
  const taiLai = useCallback(() => { setLoi(false); setDs(null); setLanTai(n => n + 1); }, []);

  const now = Date.now();
  return (
    <Panel title="Lịch sắp tới" icon={<CalendarClock className="w-4 h-4 text-accent" />}>
      {loi ? <Alert tone="danger" action={<button type="button" className="btn btn-secondary btn-sm" onClick={taiLai}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>Không tải được lịch bảo trì.</Alert>
        : ds === null ? <Skeleton lines={2} />
        : ds.length === 0 ? <EmptyState icon={<CalendarClock className="w-5 h-5" />} title="Chưa có lịch sắp tới" description="Chưa có lịch bảo trì, cắt điện hoặc cắt nước nào trong phạm vi của bạn." />
        : ds.map(l => <div key={l.id} className="list-row items-start">
          <div className="flex-1 stack-sm gap-1">
            <div className="row gap-1"><span className="font-semibold text-sm flex-1">{l.tieuDe}</span>{dangDienRa(l, now) && <Badge tone="warning">Đang diễn ra</Badge>}</div>
            <div className="text-xs text-muted">{nhanLoaiLich(l.loai)} · {phamViText(l)}</div>
            <div className="text-xs text-secondary">{khoangGioText(l)}</div>
            {l.noiDung && <div className="text-sm text-secondary">{l.noiDung}</div>}
          </div>
        </div>)}
    </Panel>
  );
}
