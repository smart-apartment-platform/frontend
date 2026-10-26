import { useCallback, useEffect, useState } from 'react';
import { DoorClosed, DoorOpen, Lock, LockOpen } from 'lucide-react';
import { doorsApi, type Door } from '../../api/doors';
import { ApiError } from '../../api/client';
import { REALTIME_DOOR_STATE } from '../../realtime/realtime';
import { useRealtime } from '../../realtime/useRealtime';
import { useQuyen } from '../../auth/useQuyen';
import { Alert, EmptyState, LoadingState, Panel } from '../ui';
import '../../styles/security.css';

/** Đã gửi lệnh mà chưa thấy door.state báo mở khóa sau ngần này thì thôi chờ. */
const CHO_LENH_MS = 10_000;

function tenCua(d: Door) { return d.ten?.trim() || d.deviceId; }

/**
 * Mỗi cửa đã duyệt một nút: bảo vệ bấm là mở, không hỏi lại, không hỏi chiều. Nhật ký vẫn
 * ghi người bấm (MANUAL_OPEN). Nút chỉ đổi sang "Đang mở" khi chính cửa báo về qua WS
 * `door.state` — response của lệnh mở chỉ nghĩa là lệnh đã gửi.
 */
/**
 * @param doorId không truyền = mọi cửa đã duyệt; chuỗi = chỉ cửa của cổng đang chọn;
 *               null = cổng đang chọn chưa có bộ cửa.
 */
/**
 * chiXem: bảo vệ ngoài ca (spec Q5) — khóa nút mở cửa, gateway cũng chặn.
 * Không có quyền DOOR_CONTROL thì không hiện bảng và không gọi /doors.
 */
export function BangMoCua({ doorId, chiXem = false }: { doorId?: string | null; chiXem?: boolean }) {
  const coMoCua = useQuyen().co('DOOR_CONTROL');
  const [doors, setDoors] = useState<Door[]>([]);
  const [dangGui, setDangGui] = useState<Set<string>>(new Set());
  const [loi, setLoi] = useState('');
  const [daTai, setDaTai] = useState(false);

  const load = useCallback(async () => {
    if (!coMoCua) return;
    try {
      setDoors(await doorsApi.list());
    } catch (e) {
      setLoi(e instanceof ApiError ? e.detail : 'Không tải được danh sách cửa.');
    } finally {
      setDaTai(true);
    }
  }, [coMoCua]);

  useEffect(() => { void load(); }, [load]);

  useRealtime(REALTIME_DOOR_STATE, (data) => {
    const d = data as Door;
    setDoors(cur => cur.some(x => x.id === d.id) ? cur.map(x => x.id === d.id ? d : x) : [...cur, d]);
    if (d.dangKhoa === false) boCho(d.id);
  }, () => void load());

  function boCho(id: string) {
    setDangGui(cur => { if (!cur.has(id)) return cur; const n = new Set(cur); n.delete(id); return n; });
  }

  async function mo(d: Door) {
    setLoi('');
    setDangGui(cur => new Set(cur).add(d.id));
    try {
      await doorsApi.open(d.id, 'Bảo vệ mở tay tại kiosk');
      window.setTimeout(() => boCho(d.id), CHO_LENH_MS);
    } catch (e) {
      boCho(d.id);
      setLoi(e instanceof ApiError ? e.detail : `Không mở được cửa "${tenCua(d)}".`);
    }
  }

  if (!coMoCua) return null;

  const hoatDong = doors.filter(d => d.trangThai === 'HOAT_DONG' && (doorId === undefined || d.id === doorId));

  return (
    <Panel flush title="Mở cửa" icon={<DoorOpen className="w-4 h-4 text-accent" />}>
      {loi && <div className="panel-note"><Alert tone="danger" action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setLoi(''); void load(); }}>Thử lại</button>}>{loi}</Alert></div>}

      {!daTai ? <LoadingState label="Đang tải danh sách cửa…" /> : hoatDong.length === 0 ? (
        <EmptyState icon={<DoorClosed className="w-5 h-5" />} title="Chưa có cửa để mở"
          description={doorId === null
            ? 'Cổng này chưa có bộ cửa. Gắn ở mục Cổng ra vào.'
            : doorId ? 'Cửa của cổng này chưa được duyệt hoặc đã vô hiệu.' : 'Chưa có cửa nào. Gắn cửa vào cổng ở mục Cổng ra vào.'} />
      ) : (
        <div className="door-buttons">
          {hoatDong.map(d => {
            const dangMo = d.dangKhoa === false;
            const cho = dangGui.has(d.id);
            return (
              <button
                key={d.id}
                className={`btn btn-primary btn-lg ${dangMo ? 'is-open' : ''}`}
                disabled={!d.trucTuyen || cho || dangMo || chiXem}
                onClick={() => void mo(d)}
              >
                <span className="row sec-tight nowrap truncate">
                  {dangMo ? <LockOpen className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                  <span className="truncate">{tenCua(d)}</span>
                </span>
                <span className="text-sm font-semibold nowrap">
                  {!d.trucTuyen ? 'Mất kết nối' : dangMo ? 'Đang mở' : cho ? 'Đang gửi...' : 'Mở cửa'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
