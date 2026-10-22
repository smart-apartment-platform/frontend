import { useCallback, useEffect, useState } from 'react';
import { DoorOpen, Lock, LockOpen } from 'lucide-react';
import { doorsApi, type Door } from '../../api/doors';
import { ApiError } from '../../api/client';
import { REALTIME_DOOR_STATE } from '../../realtime/realtime';
import { useRealtime } from '../../realtime/useRealtime';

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
/** chiXem: bảo vệ ngoài ca (spec Q5) — khóa nút mở cửa, gateway cũng chặn. */
export function BangMoCua({ doorId, chiXem = false }: { doorId?: string | null; chiXem?: boolean }) {
  const [doors, setDoors] = useState<Door[]>([]);
  const [dangGui, setDangGui] = useState<Set<string>>(new Set());
  const [loi, setLoi] = useState('');

  const load = useCallback(async () => {
    try {
      setDoors(await doorsApi.list());
    } catch (e) {
      setLoi(e instanceof ApiError ? e.detail : 'Không tải được danh sách cửa.');
    }
  }, []);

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

  const hoatDong = doors.filter(d => d.trangThai === 'HOAT_DONG' && (doorId === undefined || d.id === doorId));

  return (
    <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.875rem 1rem', borderBottom: '1px solid var(--surface-border)', fontWeight: 700, fontSize: '0.9rem' }}>
        <DoorOpen className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />
        Mở cửa
      </div>

      {loi && (
        <div role="alert" style={{ padding: '0.625rem 1rem', color: '#f43f5e', fontSize: '0.8rem', borderBottom: '1px solid var(--surface-border)' }}>
          {loi}
        </div>
      )}

      {hoatDong.length === 0 ? (
        <div style={{ padding: '1.25rem 1rem', color: 'var(--text-muted)', fontSize: '0.825rem' }}>
          {doorId === null
            ? 'Cổng này chưa có bộ cửa. Gắn ở mục Cổng ra vào.'
            : doorId ? 'Cửa của cổng này chưa được duyệt hoặc đã vô hiệu.' : 'Chưa có cửa nào. Gắn cửa vào cổng ở mục Cổng ra vào.'}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '0.5rem', padding: '0.75rem' }}>
          {hoatDong.map(d => {
            const dangMo = d.dangKhoa === false;
            const cho = dangGui.has(d.id);
            return (
              <button
                key={d.id}
                className="btn btn-primary"
                style={{ justifyContent: 'space-between', padding: '0.8rem 1rem', background: dangMo ? 'var(--success-color)' : undefined }}
                disabled={!d.trucTuyen || cho || dangMo || chiXem}
                onClick={() => void mo(d)}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                  {dangMo ? <LockOpen className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tenCua(d)}</span>
                </span>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {!d.trucTuyen ? 'Mất kết nối' : dangMo ? 'Đang mở' : cho ? 'Đang gửi...' : 'Mở cửa'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
