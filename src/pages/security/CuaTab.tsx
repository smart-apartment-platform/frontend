import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, DoorClosed, DoorOpen, Lock, LockOpen, Plus, ScanFace, ShieldX, X } from 'lucide-react';
import { doorsApi, type Door } from '../../api/doors';
import { camerasApi, type Camera } from '../../api/cameras';
import { quetMatApi, type FaceDecided, type FacePending } from '../../api/quetMat';
import { ApiError } from '../../api/client';
import { REALTIME_DOOR_STATE, REALTIME_FACE_DECIDED, REALTIME_FACE_PENDING } from '../../realtime/realtime';
import { useRealtime } from '../../realtime/useRealtime';
import { AnhTrucTiep } from '../../components/camera/AnhTrucTiep';
import { errorText, h2Style, panelStyle, timeText, useSecurityOutlet } from './shared';

/** Backend giữ lượt chờ 120 giây (face.pending-ttl-seconds) — quá hạn thì chốt cũng nhận 404. */
const HAN_CHO_MS = 120_000;
/** Đã gửi lệnh mở mà chưa thấy door.state báo mở khóa sau ngần này thì thôi chờ. */
const CHO_LENH_MS = 10_000;

const luoi = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: '.9rem' } as const;
const the = { padding: '.85rem', background: 'var(--surface-color)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', display: 'grid', gap: '.6rem', minWidth: 0 } as const;

function conHan(p: FacePending, now = Date.now()) {
  const t = Date.parse(p.taoLuc);
  return Number.isNaN(t) || now - t < HAN_CHO_MS;
}
function tenCua(d: Door) { return d.ten?.trim() || d.deviceId; }

function ChamTrucTuyen({ on }: { on: boolean }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.3rem', fontSize: '.78rem', color: on ? 'var(--success-color)' : 'var(--danger-color)', whiteSpace: 'nowrap' }}>
    <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'currentColor' }} />{on ? 'Trực tuyến' : 'Mất kết nối'}
  </span>;
}

type HopThoai = { door: Door };

/**
 * Cửa không tạo bằng tay: ESP32 tự báo về qua MQTT rồi nằm ở "Cửa chờ duyệt". Nút "Thêm cửa"
 * chỉ hướng dẫn người lắp kết nối thiết bị. Mở web bằng localhost thì không đoán được IP LAN
 * của máy chủ — khi đó nói rõ phải dùng IP LAN, không phải localhost.
 */
function HuongDanThemCua({ dangCho }: { dangCho: number }) {
  const host = window.location.hostname;
  const laLocal = host === 'localhost' || host === '127.0.0.1';
  const dong = { display: 'block' } as const;
  return <div style={{ ...the, marginBottom: '1rem', background: 'var(--surface-solid)' }}>
    <b>Kết nối một bộ cửa mới (ESP32)</b>
    <ol style={{ margin: 0, paddingLeft: '1.2rem', listStyle: 'decimal', display: 'grid', gap: '.6rem', fontSize: '.875rem', color: 'var(--text-secondary)' }}>
      <li>Cắm điện bộ cửa đã nạp firmware <code>door-esp32</code>.</li>
      <li>
        Dùng điện thoại kết nối WiFi <b>SRP-Door-Setup</b>, trang cấu hình tự mở. Nhập:
        <span style={dong}>• WiFi của tòa nhà (băng tần 2.4GHz) và mật khẩu</span>
        <span style={dong}>• Địa chỉ máy chủ: {laLocal ? <><b>IP LAN của máy chạy hệ thống</b> (vd 192.168.1.10), không dùng localhost</> : <b>{host}</b>}</span>
        <span style={dong}>• Mật khẩu thiết bị: quản trị cung cấp (biến <code>MQTT_DOOR_PASSWORD</code>)</span>
      </li>
      <li>Trong vài giây, cửa hiện ở mục <b>Cửa chờ duyệt</b> phía trên với mã <code>ESP32-xxxxxx</code>. Bấm <b>Mở thử</b> để chắc đúng cửa, đặt tên rồi bấm <b>Duyệt</b>.</li>
      <li>Vào <b>Camera An Ninh</b> để ghép camera với cửa vừa duyệt (nếu muốn cửa tự mở khi quét mặt).</li>
    </ol>
    <small style={{ color: dangCho > 0 ? 'var(--success-color)' : 'var(--text-muted)' }}>
      {dangCho > 0 ? `Có ${dangCho} cửa đang chờ duyệt ở trên.` : 'Đang chờ thiết bị kết nối…'}
    </small>
  </div>;
}

/**
 * Cửa tự động (spec 2026-10-18 mục 9, plan 2026-10-19 C-2): lượt quét camera chờ bảo vệ chốt,
 * cửa mới lắp chờ duyệt, và thẻ từng cửa để mở từ xa. Trạng thái cửa chỉ đổi theo WS
 * `door.state` — response của lệnh mở chỉ nghĩa là lệnh đã gửi.
 */
export function CuaTab() {
  const { refreshKey, notify } = useSecurityOutlet();
  const [doors, setDoors] = useState<Door[]>([]);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [pending, setPending] = useState<FacePending[]>([]);
  const [daTai, setDaTai] = useState(false);
  const [loiTaiCua, setLoiTaiCua] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [tenMoi, setTenMoi] = useState<Record<string, string>>({});
  const [choMo, setChoMo] = useState<Set<string>>(new Set());
  const [hopThoai, setHopThoai] = useState<HopThoai | null>(null);
  const [loiHopThoai, setLoiHopThoai] = useState('');
  const [moHuongDan, setMoHuongDan] = useState(false);

  const load = useCallback(async () => {
    const [d, c, p] = await Promise.allSettled([doorsApi.list(), camerasApi.list(), quetMatApi.pending()]);
    if (d.status === 'fulfilled') setDoors(d.value);
    setLoiTaiCua(d.status === 'rejected');
    if (c.status === 'fulfilled') setCameras(c.value);
    if (p.status === 'fulfilled') setPending(p.value.filter(x => conHan(x)));
    const loi = [d, c, p].find(r => r.status === 'rejected');
    if (loi) notify(errorText(loi.reason), 'error');
    setDaTai(true);
  }, [notify]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey
  useEffect(() => { void load(); }, [refreshKey]);

  // Gỡ lượt chờ đã quá hạn dù không có bản tin face.decided nào tới.
  useEffect(() => {
    const t = window.setInterval(() => setPending(cur => {
      const con = cur.filter(x => conHan(x));
      return con.length === cur.length ? cur : con;
    }), 5_000);
    return () => window.clearInterval(t);
  }, []);

  useRealtime(REALTIME_DOOR_STATE, (data) => {
    const d = data as Door;
    setDoors(cur => cur.some(x => x.id === d.id) ? cur.map(x => x.id === d.id ? d : x) : [...cur, d]);
    if (d.dangKhoa === false) setChoMo(cur => { if (!cur.has(d.id)) return cur; const n = new Set(cur); n.delete(d.id); return n; });
  }, () => void load());
  useRealtime(REALTIME_FACE_PENDING, (data) => {
    const p = data as FacePending;
    if (!conHan(p)) return;
    setPending(cur => cur.some(x => x.pendingId === p.pendingId) ? cur : [p, ...cur]);
  });
  useRealtime(REALTIME_FACE_DECIDED, (data) => {
    const { pendingId } = data as FaceDecided;
    setPending(cur => cur.filter(x => x.pendingId !== pendingId));
  });

  async function chot(p: FacePending, allow: boolean) {
    setBusy(p.pendingId);
    try {
      await quetMatApi.confirm(p.pendingId, allow);
      setPending(cur => cur.filter(x => x.pendingId !== p.pendingId));
      notify(allow ? 'Đã cho vào và ghi nhật ký.' : 'Đã chặn và ghi nhật ký.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setPending(cur => cur.filter(x => x.pendingId !== p.pendingId));
        notify('Lượt này đã được chốt hoặc đã hết hạn.', 'error');
      } else notify(errorText(err), 'error');
    } finally { setBusy(null); }
  }

  function guiLenhMo(id: string) {
    setChoMo(cur => new Set(cur).add(id));
    window.setTimeout(() => setChoMo(cur => { if (!cur.has(id)) return cur; const n = new Set(cur); n.delete(id); return n; }), CHO_LENH_MS);
  }

  async function moThu(d: Door) {
    setBusy(d.id);
    try {
      await doorsApi.open(d.id, 'Mở thử trước khi duyệt');
      guiLenhMo(d.id);
      notify(`Đã gửi lệnh mở thử tới ${d.deviceId}. Xem cửa có nhả khóa không.`);
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setBusy(null); }
  }

  async function duyet(d: Door) {
    const ten = (tenMoi[d.id] ?? '').trim();
    if (!ten) { notify('Nhập tên cửa trước khi duyệt.', 'error'); return; }
    setBusy(d.id);
    try {
      const moi = await doorsApi.update(d.id, ten, 'HOAT_DONG');
      setDoors(cur => cur.map(x => x.id === moi.id ? moi : x));
      notify(`Đã duyệt cửa "${ten}".`);
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setBusy(null); }
  }

  async function kichHoatLai(d: Door) {
    setBusy(d.id);
    try {
      const moi = await doorsApi.update(d.id, d.ten, 'HOAT_DONG');
      setDoors(cur => cur.map(x => x.id === moi.id ? moi : x));
      notify(`Đã kích hoạt lại cửa "${tenCua(d)}".`);
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setBusy(null); }
  }

  function moHopThoai(door: Door) { setHopThoai({ door }); setLoiHopThoai(''); }

  /** Bảo vệ bấm là mở — không hỏi lại, không hỏi chiều. Nhật ký vẫn ghi người bấm (MANUAL_OPEN). */
  async function moNgay(door: Door) {
    setBusy(door.id);
    try {
      await doorsApi.open(door.id, 'Bảo vệ mở tay');
      guiLenhMo(door.id);
      notify(`Đã gửi lệnh mở cửa "${tenCua(door)}".`);
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setBusy(null); }
  }

  async function xacNhanVoHieu() {
    if (!hopThoai) return;
    const { door } = hopThoai;
    setBusy(door.id);
    setLoiHopThoai('');
    try {
      const moi = await doorsApi.update(door.id, door.ten, 'VO_HIEU');
      setDoors(cur => cur.map(x => x.id === moi.id ? moi : x));
      notify(`Đã vô hiệu cửa "${tenCua(door)}".`);
      setHopThoai(null);
    } catch (err) { setLoiHopThoai(errorText(err)); }
    finally { setBusy(null); }
  }

  useEffect(() => {
    if (!hopThoai) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setHopThoai(null); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [hopThoai]);

  const choDuyet = doors.filter(d => d.trangThai === 'CHO_DUYET');
  const cacCua = doors.filter(d => d.trangThai !== 'CHO_DUYET')
    .sort((a, b) => (a.trangThai === 'VO_HIEU' ? 1 : 0) - (b.trangThai === 'VO_HIEU' ? 1 : 0) || tenCua(a).localeCompare(tenCua(b), 'vi'));
  const cameraCua = (id: string) => cameras.find(c => c.doorId === id && c.type === 'RTSP');

  return <>
    {pending.length > 0 && <section className="glass-panel" style={{ ...panelStyle, borderLeft: '4px solid var(--warning-color)' }}>
      <h2 style={h2Style}><ScanFace className="w-4 h-4" style={{ color: 'var(--warning-color)' }} /> Chờ xác nhận ({pending.length})</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', marginBottom: '1rem' }}>Máy chưa đủ chắc chắn. Nhìn ảnh camera rồi chốt trong 2 phút.</p>
      <div style={luoi}>
        {pending.map(p => {
          const daChuyenDi = p.residentStatus === 'MOVED_OUT';
          return <div key={p.pendingId} style={{ ...the, borderColor: daChuyenDi ? 'var(--danger-color)' : 'var(--surface-border)', background: daChuyenDi ? 'var(--danger-light)' : the.background }}>
            <AnhTrucTiep cameraId={p.cameraId} height={170} />
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', alignItems: 'baseline' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.35rem', alignItems: 'baseline', minWidth: 0 }}>
                <b style={{ wordBreak: 'break-word' }}>{p.subjectName ?? 'Không rõ tên'}</b>
                {daChuyenDi && <span className="badge badge-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: '.2rem' }}><AlertTriangle className="w-3 h-3" /> Đã chuyển đi</span>}
              </div>
              <span style={{ color: 'var(--warning-color)', fontWeight: 700, fontSize: '.85rem', flexShrink: 0 }}>{(p.similarity * 100).toFixed(0)}%</span>
            </div>
            <div style={{ fontSize: '.8rem', color: 'var(--text-secondary)' }}>
              {p.apartmentCode ? `Căn hộ ${p.apartmentCode}` : 'Chưa rõ căn hộ'} · Thật: {(p.liveness * 100).toFixed(0)}%
            </div>
            <small style={{ color: 'var(--text-muted)' }}>{p.cameraName ?? 'Camera'}{p.gate ? ` · ${p.gate}` : ''}{p.direction ? ` · ${p.direction === 'OUT' ? 'Ra' : 'Vào'}` : ''} · {timeText(p.taoLuc)}</small>
            <div style={{ display: 'flex', gap: '.5rem' }}>
              <button className="btn btn-primary" style={{ flex: 1 }} disabled={busy === p.pendingId} onClick={() => void chot(p, true)}><Check className="w-4 h-4" /> Cho vào</button>
              <button className="btn btn-secondary" style={{ flex: 1, color: 'var(--danger-color)' }} disabled={busy === p.pendingId} onClick={() => void chot(p, false)}><ShieldX className="w-4 h-4" /> Chặn</button>
            </div>
          </div>;
        })}
      </div>
    </section>}

    {choDuyet.length > 0 && <section className="glass-panel" style={panelStyle}>
      <h2 style={h2Style}><DoorClosed className="w-4 h-4" /> Cửa chờ duyệt</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', marginBottom: '1rem' }}>Thiết bị mới tự báo về. Bấm Mở thử để chắc đúng cửa, rồi đặt tên và duyệt.</p>
      <div style={luoi}>
        {choDuyet.map(d => <div key={d.id} style={the}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', flexWrap: 'wrap' }}>
            <b style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{d.deviceId}</b>
            <ChamTrucTuyen on={d.trucTuyen} />
          </div>
          {(d.ip || d.firmware) && <small style={{ color: 'var(--text-muted)' }}>{[d.ip, d.firmware && `FW ${d.firmware}`].filter(Boolean).join(' · ')}</small>}
          <button className="btn btn-secondary" disabled={busy === d.id || !d.trucTuyen} onClick={() => void moThu(d)}><LockOpen className="w-4 h-4" /> {choMo.has(d.id) ? 'Đã gửi lệnh...' : 'Mở thử'}</button>
          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
            <input className="form-input" style={{ flex: '1 1 150px' }} placeholder="Tên cửa, VD: Cửa sảnh A" maxLength={120} value={tenMoi[d.id] ?? ''} onChange={e => setTenMoi(t => ({ ...t, [d.id]: e.target.value }))} />
            <button className="btn btn-primary" disabled={busy === d.id} onClick={() => void duyet(d)}><Check className="w-4 h-4" /> Duyệt</button>
          </div>
        </div>)}
      </div>
    </section>}

    <section className="glass-panel" style={panelStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap' }}>
        <h2 style={{ ...h2Style, marginBottom: 0 }}><DoorOpen className="w-4 h-4" /> Các cửa</h2>
        <button className="btn btn-secondary" aria-expanded={moHuongDan} onClick={() => setMoHuongDan(v => !v)}>
          <Plus className="w-4 h-4" /> Thêm cửa
        </button>
      </div>
      <p style={{ color: 'var(--text-muted)', fontSize: '.85rem', margin: '.5rem 0 1rem' }}>Cửa tự mở khi camera ghép nhận đúng cư dân. Bảo vệ bấm Mở cửa là mở, có ghi nhật ký.</p>
      {moHuongDan && <HuongDanThemCua dangCho={choDuyet.length} />}
      {daTai && cacCua.length === 0 && <p style={{ color: loiTaiCua ? 'var(--danger-color)' : 'var(--text-muted)', fontSize: '.85rem' }}>{loiTaiCua ? 'Không tải được danh sách cửa. Bấm Làm mới để thử lại.' : 'Chưa có cửa nào được duyệt.'}</p>}
      <div style={luoi}>
        {cacCua.map(d => {
          const voHieu = d.trangThai === 'VO_HIEU';
          const cam = cameraCua(d.id);
          const dangMo = d.dangKhoa === false;
          return <div key={d.id} style={{ ...the, opacity: voHieu ? .65 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', flexWrap: 'wrap', alignItems: 'baseline' }}>
              <b style={{ wordBreak: 'break-word' }}>{tenCua(d)}</b>
              {voHieu ? <span className="badge badge-danger">Đã vô hiệu</span> : <ChamTrucTuyen on={d.trucTuyen} />}
            </div>
            {!voHieu && (cam ? <AnhTrucTiep cameraId={cam.id} /> : <div style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>Chưa ghép camera RTSP.</div>)}
            <div style={{ display: 'flex', gap: '.9rem', flexWrap: 'wrap', fontSize: '.82rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.3rem', color: dangMo ? 'var(--warning-color)' : 'var(--text-secondary)', fontWeight: dangMo ? 700 : 400 }}>
                {dangMo ? <LockOpen className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                {d.dangKhoa === null ? 'Chưa rõ khóa' : dangMo ? 'Đang mở' : 'Đang khóa'}
              </span>
              {d.cuaDangMo !== null && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.3rem', color: 'var(--text-secondary)' }}>
                {d.cuaDangMo ? <DoorOpen className="w-4 h-4" /> : <DoorClosed className="w-4 h-4" />}
                {d.cuaDangMo ? 'Cánh cửa mở' : 'Cánh cửa đóng'}
              </span>}
            </div>
            <small style={{ color: 'var(--text-muted)' }}>Camera: {d.cameras.length ? d.cameras.join(', ') : 'chưa ghép'}</small>
            {voHieu
              ? <button className="btn btn-secondary" disabled={busy === d.id} onClick={() => void kichHoatLai(d)}>Kích hoạt lại</button>
              : <div style={{ display: 'flex', gap: '.5rem' }}>
                <button className="btn btn-primary" style={{ flex: 1 }} disabled={busy === d.id || choMo.has(d.id) || !d.trucTuyen} onClick={() => void moNgay(d)}>
                  <LockOpen className="w-4 h-4" /> {choMo.has(d.id) ? 'Đã gửi lệnh...' : 'Mở cửa'}
                </button>
                <button className="btn btn-secondary" disabled={busy === d.id} onClick={() => moHopThoai(d)}>Vô hiệu</button>
              </div>}
          </div>;
        })}
      </div>
    </section>

    {hopThoai && <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={e => { if (e.target === e.currentTarget) setHopThoai(null); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="hop-thoai-cua" className="fade-in" style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: 420, padding: '1.25rem', display: 'grid', gap: '.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem' }}>
          <h3 id="hop-thoai-cua" style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
            {`Vô hiệu cửa "${tenCua(hopThoai.door)}"?`}
          </h3>
          <button className="btn-icon" aria-label="Đóng" onClick={() => setHopThoai(null)}><X className="w-4 h-4" /></button>
        </div>
        <p style={{ fontSize: '.875rem', color: 'var(--text-secondary)' }}>Cửa sẽ không nhận lệnh mở nữa, kể cả khi camera nhận đúng cư dân.</p>
        {loiHopThoai && <div role="alert" style={{ color: 'var(--danger-color)', fontSize: '.85rem' }}>{loiHopThoai}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.6rem' }}>
          <button className="btn btn-secondary" onClick={() => setHopThoai(null)}>Hủy</button>
          <button className="btn btn-primary" style={{ background: 'var(--danger-color)' }} disabled={busy === hopThoai.door.id} onClick={() => void xacNhanVoHieu()}>
            Vô hiệu
          </button>
        </div>
      </div>
    </div>}
  </>;
}
