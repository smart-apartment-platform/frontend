import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Cctv, Check, DoorClosed, DoorOpen, Lock, LockOpen, Pencil, Plus, ScanFace, ShieldX, Trash2, Webcam, X } from 'lucide-react';
import { doorsApi, type Door } from '../../api/doors';
import { gatesApi, type Gate } from '../../api/gates';
import { quetMatApi, type FaceDecided, type FacePending } from '../../api/quetMat';
import { ApiError } from '../../api/client';
import { REALTIME_DOOR_STATE, REALTIME_FACE_DECIDED, REALTIME_FACE_PENDING } from '../../realtime/realtime';
import { useRealtime } from '../../realtime/useRealtime';
import { AnhTrucTiep } from '../../components/camera/AnhTrucTiep';
import { CongForm } from './CongForm';
import { errorText, h2Style, panelStyle, timeText, useSecurityOutlet } from './shared';

/** Backend giữ lượt chờ 120 giây (face.pending-ttl-seconds) — quá hạn thì chốt cũng nhận 404. */
const HAN_CHO_MS = 120_000;
/** Đã gửi lệnh mở mà chưa thấy door.state báo mở khóa sau ngần này thì thôi chờ. */
const CHO_LENH_MS = 10_000;

const luoi = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: '.9rem' } as const;
const the = { padding: '.85rem', background: 'var(--surface-color)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', display: 'grid', gap: '.6rem', minWidth: 0 } as const;
const phuDe = { color: 'var(--text-muted)', fontSize: '.85rem', margin: '.5rem 0 1rem' } as const;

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

/**
 * Cửa không tạo bằng tay: ESP32 tự báo về qua MQTT rồi nằm ở "Thiết bị cửa chưa gắn cổng".
 * Mở web bằng localhost thì không đoán được IP LAN của máy chủ — khi đó nói rõ phải dùng IP LAN.
 */
function HuongDanKetNoi({ soThietBi }: { soThietBi: number }) {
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
      <li>Trong vài giây, thiết bị hiện ở mục này với mã <code>ESP32-xxxxxx</code>. Bấm <b>Mở thử</b> để chắc đúng cửa.</li>
      <li>Bấm <b>Tạo cổng với cửa này</b>, đặt tên cổng và thêm camera quét mặt.</li>
    </ol>
    <small style={{ color: soThietBi > 0 ? 'var(--success-color)' : 'var(--text-muted)' }}>
      {soThietBi > 0 ? `Có ${soThietBi} thiết bị đang chờ gắn cổng.` : 'Đang chờ thiết bị kết nối…'}
    </small>
  </div>;
}

type Form = { gate?: Gate; doorIdSan?: string };

/**
 * Cổng ra vào (plan 2026-10-19 cổng ra vào): lượt quét chờ bảo vệ chốt, các cổng (bộ cửa +
 * camera quét mặt) và thiết bị cửa chưa gắn cổng. Trạng thái cửa chỉ đổi theo WS `door.state`
 * — response của lệnh mở chỉ nghĩa là lệnh đã gửi.
 */
export function CuaTab() {
  const { refreshKey, notify } = useSecurityOutlet();
  const [gates, setGates] = useState<Gate[]>([]);
  const [doors, setDoors] = useState<Door[]>([]);
  const [pending, setPending] = useState<FacePending[]>([]);
  const [daTai, setDaTai] = useState(false);
  const [loiTaiCong, setLoiTaiCong] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [choMo, setChoMo] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<Form | null>(null);
  const [xoa, setXoa] = useState<Gate | null>(null);
  const [loiXoa, setLoiXoa] = useState('');
  const [moHuongDan, setMoHuongDan] = useState(false);

  const load = useCallback(async () => {
    const [g, d, p] = await Promise.allSettled([gatesApi.list(), doorsApi.list(), quetMatApi.pending()]);
    if (g.status === 'fulfilled') setGates(g.value);
    setLoiTaiCong(g.status === 'rejected');
    if (d.status === 'fulfilled') setDoors(d.value);
    if (p.status === 'fulfilled') setPending(p.value.filter(x => conHan(x)));
    const loi = [g, d, p].find(r => r.status === 'rejected');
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
    setGates(cur => cur.map(g => g.door?.id === d.id ? { ...g, door: d } : g));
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

  /** Bảo vệ bấm là mở — không hỏi lại. Nhật ký vẫn ghi người bấm (MANUAL_OPEN). */
  async function moCua(d: Door, lyDo: string, thongBao: string) {
    setBusy(d.id);
    try {
      await doorsApi.open(d.id, lyDo);
      guiLenhMo(d.id);
      notify(thongBao);
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setBusy(null); }
  }

  async function kichHoatLai(d: Door) {
    setBusy(d.id);
    try {
      const moi = await doorsApi.update(d.id, d.ten, 'HOAT_DONG');
      setDoors(cur => cur.map(x => x.id === moi.id ? moi : x));
      setGates(cur => cur.map(g => g.door?.id === moi.id ? { ...g, door: moi } : g));
      notify(`Đã kích hoạt lại cửa "${tenCua(d)}".`);
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setBusy(null); }
  }

  function daLuu(g: Gate) {
    const laMoi = !gates.some(x => x.id === g.id);
    setForm(null);
    notify(laMoi ? `Đã tạo cổng "${g.ten}".` : `Đã lưu cổng "${g.ten}".`);
    // Cửa vừa gắn đã được duyệt và đổi tên ở backend — nạp lại để danh sách thiết bị khớp.
    void load();
  }

  async function xacNhanXoa() {
    if (!xoa) return;
    setBusy(xoa.id);
    setLoiXoa('');
    try {
      await gatesApi.remove(xoa.id);
      setGates(cur => cur.filter(x => x.id !== xoa.id));
      notify(`Đã xóa cổng "${xoa.ten}".`);
      setXoa(null);
      void load();
    } catch (err) { setLoiXoa(errorText(err)); }
    finally { setBusy(null); }
  }

  useEffect(() => {
    if (!xoa) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setXoa(null); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [xoa]);

  const daGan = new Set(gates.flatMap(g => g.door ? [g.door.id] : []));
  // Chưa tải được cổng thì không biết cửa nào đã gắn — đừng liệt kê nhầm.
  const tuDo = loiTaiCong ? [] : doors.filter(d => d.trangThai !== 'VO_HIEU' && !daGan.has(d.id))
    .sort((a, b) => (a.trangThai === 'CHO_DUYET' ? 0 : 1) - (b.trangThai === 'CHO_DUYET' ? 0 : 1) || tenCua(a).localeCompare(tenCua(b), 'vi'));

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

    <section className="glass-panel" style={panelStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap' }}>
        <h2 style={{ ...h2Style, marginBottom: 0 }}><DoorOpen className="w-4 h-4" /> Các cổng</h2>
        <button className="btn btn-primary" disabled={loiTaiCong} onClick={() => setForm({})}><Plus className="w-4 h-4" /> Thêm cổng</button>
      </div>
      <p style={phuDe}>Mỗi cổng gồm bộ cửa và các camera quét mặt. Camera nhận đúng cư dân thì cửa của cổng tự mở.</p>
      {daTai && loiTaiCong && <p role="alert" style={{ color: 'var(--danger-color)', fontSize: '.85rem' }}>Không tải được danh sách cổng. Bấm Làm mới để thử lại.</p>}
      {daTai && !loiTaiCong && gates.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Chưa có cổng nào. Bấm <b>Thêm cổng</b> để bắt đầu.</p>}
      <div style={luoi}>
        {gates.map(g => {
          const d = g.door;
          const camIp = g.cameras.find(c => c.loai === 'RTSP');
          const dangMo = d?.dangKhoa === false;
          const voHieu = d?.trangThai === 'VO_HIEU';
          return <div key={g.id} style={{ ...the, alignContent: 'start' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', flexWrap: 'wrap', alignItems: 'baseline' }}>
              <div style={{ minWidth: 0 }}>
                <b style={{ wordBreak: 'break-word' }}>{g.ten}</b>
                <code style={{ marginLeft: '.4rem', fontSize: '.72rem', color: 'var(--text-muted)' }}>{g.ma}</code>
              </div>
              {d && (voHieu ? <span className="badge badge-danger">Cửa đã vô hiệu</span> : <ChamTrucTuyen on={d.trucTuyen} />)}
            </div>

            {camIp && <AnhTrucTiep cameraId={camIp.id} />}

            {d ? <div style={{ display: 'flex', gap: '.9rem', flexWrap: 'wrap', fontSize: '.82rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.3rem', color: dangMo ? 'var(--warning-color)' : 'var(--text-secondary)', fontWeight: dangMo ? 700 : 400 }}>
                {dangMo ? <LockOpen className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                {d.dangKhoa === null ? 'Chưa rõ khóa' : dangMo ? 'Đang mở' : 'Đang khóa'}
              </span>
              {d.cuaDangMo !== null && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '.3rem', color: 'var(--text-secondary)' }}>
                {d.cuaDangMo ? <DoorOpen className="w-4 h-4" /> : <DoorClosed className="w-4 h-4" />}
                {d.cuaDangMo ? 'Cánh cửa mở' : 'Cánh cửa đóng'}
              </span>}
              <span style={{ color: 'var(--text-muted)', fontFamily: 'monospace', fontSize: '.75rem' }}>{d.deviceId}</span>
            </div> : <div style={{ fontSize: '.82rem', color: 'var(--text-muted)' }}>Chưa có bộ cửa — chỉ ghi nhật ký, không tự mở.</div>}

            {g.cameras.length === 0
              ? <div style={{ fontSize: '.82rem', color: 'var(--text-muted)' }}>Chưa có camera quét mặt.</div>
              : <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: '.3rem', fontSize: '.82rem' }}>
                {g.cameras.map(c => <li key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '.4rem', minWidth: 0, color: 'var(--text-secondary)' }}>
                  {c.loai === 'RTSP' ? <Cctv className="w-4 h-4" style={{ flexShrink: 0 }} /> : <Webcam className="w-4 h-4" style={{ flexShrink: 0 }} />}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-primary)' }}>{c.ten}</span>
                  <span style={{ whiteSpace: 'nowrap' }}>· {c.loai === 'RTSP' ? 'Camera IP' : 'Webcam'} · {c.direction === 'OUT' ? 'Ra' : 'Vào'}</span>
                  {c.loai === 'RTSP' && <span title={c.trucTuyen ? 'Đang nhận hình' : 'Không nhận được hình'} aria-label={c.trucTuyen ? 'Đang nhận hình' : 'Không nhận được hình'}
                    style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: c.trucTuyen ? 'var(--success-color)' : 'var(--danger-color)' }} />}
                </li>)}
              </ul>}

            <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
              {d && !voHieu && <button className="btn btn-primary" style={{ flex: '1 1 120px' }} disabled={busy === d.id || choMo.has(d.id) || !d.trucTuyen}
                onClick={() => void moCua(d, 'Bảo vệ mở tay', `Đã gửi lệnh mở cửa "${g.ten}".`)}>
                <LockOpen className="w-4 h-4" /> {choMo.has(d.id) ? 'Đã gửi lệnh...' : 'Mở cửa'}
              </button>}
              {d && voHieu && <button className="btn btn-secondary" style={{ flex: '1 1 120px' }} disabled={busy === d.id} onClick={() => void kichHoatLai(d)}>Kích hoạt lại cửa</button>}
              <div style={{ display: 'flex', gap: '.5rem', flex: '1 1 auto' }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setForm({ gate: g })}><Pencil className="w-4 h-4" /> Sửa</button>
                <button className="btn btn-secondary" style={{ flex: 1, color: 'var(--danger-color)' }} onClick={() => { setXoa(g); setLoiXoa(''); }}><Trash2 className="w-4 h-4" /> Xóa</button>
              </div>
            </div>
          </div>;
        })}
      </div>
    </section>

    <section className="glass-panel" style={panelStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap' }}>
        <h2 style={{ ...h2Style, marginBottom: 0 }}><DoorClosed className="w-4 h-4" /> Thiết bị cửa chưa gắn cổng</h2>
        <button className="btn btn-secondary" aria-expanded={moHuongDan} onClick={() => setMoHuongDan(v => !v)}>Cách kết nối bộ cửa</button>
      </div>
      <p style={phuDe}>Bộ cửa ESP32 tự báo về đây. Bấm Mở thử để chắc đúng cửa, rồi tạo cổng với cửa đó.</p>
      {moHuongDan && <HuongDanKetNoi soThietBi={tuDo.length} />}
      {daTai && tuDo.length === 0 && !loiTaiCong && <p style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Không có thiết bị nào đang chờ.</p>}
      <div style={luoi}>
        {tuDo.map(d => <div key={d.id} style={the}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', flexWrap: 'wrap' }}>
            <b style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{d.deviceId}</b>
            <ChamTrucTuyen on={d.trucTuyen} />
          </div>
          <small style={{ color: 'var(--text-muted)' }}>
            {[d.trangThai === 'CHO_DUYET' ? 'Mới báo về' : d.ten?.trim() ? `Tên cũ: ${d.ten}` : 'Đã duyệt', d.ip, d.firmware && `FW ${d.firmware}`].filter(Boolean).join(' · ')}
          </small>
          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" style={{ flex: '1 1 110px' }} disabled={busy === d.id || !d.trucTuyen}
              onClick={() => void moCua(d, 'Mở thử trước khi gắn cổng', `Đã gửi lệnh mở thử tới ${d.deviceId}. Xem cửa có nhả khóa không.`)}>
              <LockOpen className="w-4 h-4" /> {choMo.has(d.id) ? 'Đã gửi lệnh...' : 'Mở thử'}
            </button>
            <button className="btn btn-primary" style={{ flex: '1 1 160px' }} onClick={() => setForm({ doorIdSan: d.id })}><Plus className="w-4 h-4" /> Tạo cổng với cửa này</button>
          </div>
        </div>)}
      </div>
    </section>

    {form && <CongForm gate={form.gate} doorIdSan={form.doorIdSan} doorsTuDo={tuDo} onClose={() => setForm(null)} onSaved={daLuu} />}

    {xoa && <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={e => { if (e.target === e.currentTarget) setXoa(null); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="hop-thoai-xoa-cong" className="fade-in" style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: 420, padding: '1.25rem', display: 'grid', gap: '.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem' }}>
          <h3 id="hop-thoai-xoa-cong" style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{`Xóa cổng "${xoa.ten}"?`}</h3>
          <button className="btn-icon" aria-label="Đóng" onClick={() => setXoa(null)}><X className="w-4 h-4" /></button>
        </div>
        <p style={{ fontSize: '.875rem', color: 'var(--text-secondary)' }}>
          {xoa.cameras.length > 0 ? `${xoa.cameras.length} camera quét mặt của cổng bị xóa theo. ` : ''}
          {xoa.door ? 'Bộ cửa giữ nguyên, chuyển về mục Thiết bị cửa chưa gắn cổng.' : 'Nhật ký cũ vẫn giữ.'}
        </p>
        {loiXoa && <div role="alert" style={{ color: 'var(--danger-color)', fontSize: '.85rem' }}>{loiXoa}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.6rem' }}>
          <button className="btn btn-secondary" onClick={() => setXoa(null)}>Hủy</button>
          <button className="btn btn-primary" style={{ background: 'var(--danger-color)' }} disabled={busy === xoa.id} onClick={() => void xacNhanXoa()}>
            <Trash2 className="w-4 h-4" /> Xóa cổng
          </button>
        </div>
      </div>
    </div>}
  </>;
}
