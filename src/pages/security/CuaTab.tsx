import { useCallback, useEffect, useState } from 'react';
import { Cctv, Check, DoorClosed, DoorOpen, Lock, LockOpen, Pencil, Plus, ScanFace, ShieldX, Trash2, Webcam } from 'lucide-react';
import { doorsApi, type Door } from '../../api/doors';
import { gatesApi, type Gate } from '../../api/gates';
import { accessApi } from '../../api/access';
import { CANH_BAO_ANH_GIA, laNguyCoAnhGia, quetMatApi, type FaceDecided, type FacePending } from '../../api/quetMat';
import { ApiError } from '../../api/client';
import { REALTIME_DOOR_STATE, REALTIME_FACE_DECIDED, REALTIME_FACE_PENDING } from '../../realtime/realtime';
import { useRealtime } from '../../realtime/useRealtime';
import { AnhTrucTiep } from '../../components/camera/AnhTrucTiep';
import { CongForm } from './CongForm';
import { Alert, Badge, EmptyState, Modal, Panel, Skeleton } from '../../components/ui';
import { useAuth } from '../../auth/useAuth';
import { useQuyen } from '../../auth/useQuyen';
import { errorText, timeText, useSecurityOutlet } from './shared';
import { Verdict } from './Verdict';

/** Backend giữ lượt chờ 120 giây (face.pending-ttl-seconds) — quá hạn thì chốt cũng nhận 404. */
const HAN_CHO_MS = 120_000;
/** Đã gửi lệnh mở mà chưa thấy door.state báo mở khóa sau ngần này thì thôi chờ. */
const CHO_LENH_MS = 10_000;

function conHan(p: FacePending, now = Date.now()) {
  const t = Date.parse(p.taoLuc);
  return Number.isNaN(t) || now - t < HAN_CHO_MS;
}
function tenCua(d: Door) { return d.ten?.trim() || d.deviceId; }

function ChamTrucTuyen({ on }: { on: boolean }) {
  return <span className={`status-dot ${on ? 'on' : 'off'}`}>{on ? 'Trực tuyến' : 'Mất kết nối'}</span>;
}

/**
 * Cửa không tạo bằng tay: ESP32 tự báo về qua MQTT rồi nằm ở "Thiết bị cửa chưa gắn cổng".
 * Mở web bằng localhost thì không đoán được IP LAN của máy chủ — khi đó nói rõ phải dùng IP LAN.
 */
function HuongDanKetNoi({ soThietBi }: { soThietBi: number }) {
  const host = window.location.hostname;
  const laLocal = host === 'localhost' || host === '127.0.0.1';
  return <div className="sec-card mb-4">
    <b>Kết nối một bộ cửa mới (ESP32)</b>
    <ol className="sec-steps stack-sm text-sm text-secondary m-0">
      <li>Cắm điện bộ cửa đã nạp firmware <code>door-esp32</code>.</li>
      <li>
        Dùng điện thoại kết nối WiFi <b>SRP-Door-Setup</b>, trang cấu hình tự mở. Nhập:
        <span className="sec-sub text-sm">• WiFi của tòa nhà (băng tần 2.4GHz) và mật khẩu</span>
        <span className="sec-sub text-sm">• Địa chỉ máy chủ: {laLocal ? <><b>IP LAN của máy chạy hệ thống</b> (vd 192.168.1.10), không dùng localhost</> : <b>{host}</b>}</span>
        <span className="sec-sub text-sm">• Mật khẩu thiết bị: quản trị cung cấp (biến <code>MQTT_DOOR_PASSWORD</code>)</span>
      </li>
      <li>Trong vài giây, thiết bị hiện ở mục này với mã <code>ESP32-xxxxxx</code>. Bấm <b>Mở thử</b> để chắc đúng cửa.</li>
      <li>Bấm <b>Tạo cổng với cửa này</b>, đặt tên cổng và chọn camera quét mặt.</li>
    </ol>
    <small className={soThietBi > 0 ? 'text-success' : 'text-muted'}>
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
  const { refreshKey, notify, ngoaiCa } = useSecurityOutlet();
  const { co } = useQuyen();
  const roles = useAuth().user?.roles ?? [];
  // Chốt lượt quét mặt là việc của bảo vệ (ADMIN gồm cả SECURITY); không thuộc quyền nào cấp thêm.
  const baoVe = roles.includes('SECURITY') || roles.includes('ADMIN');
  // Quản lý được cấp DOOR_CONTROL/CAMERA_MANAGE: chỉ hiện nút của quyền mình có, không bị khóa theo ca.
  const coMoCua = co('DOOR_CONTROL');
  const coSuaCong = co('CAMERA_MANAGE');
  const khoaMo = ngoaiCa || !coMoCua;
  const khoaSua = ngoaiCa || !coSuaCong;
  const khoaChot = ngoaiCa || !baoVe;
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
    // Không gọi API ngoài quyền: /doors cần DOOR_CONTROL, lượt quét chờ chỉ bảo vệ.
    const [g, d, p] = await Promise.allSettled([
      gatesApi.list(),
      coMoCua ? doorsApi.list() : Promise.resolve<Door[]>([]),
      baoVe ? quetMatApi.pending() : Promise.resolve<FacePending[]>([]),
    ]);
    if (g.status === 'fulfilled') setGates(g.value);
    setLoiTaiCong(g.status === 'rejected');
    if (d.status === 'fulfilled') setDoors(d.value);
    if (p.status === 'fulfilled') setPending(p.value.filter(x => conHan(x)));
    const loi = [g, d, p].find(r => r.status === 'rejected');
    if (loi) notify(errorText(loi.reason), 'error');
    setDaTai(true);
  }, [notify, coMoCua, baoVe]);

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

  // Cổng vừa có ảnh giả (máy chủ tự quét camera): mã cổng -> lúc phát hiện gần nhất, 30 giây gần đây.
  // Tab này chỉ có thẻ chờ chốt, nên lượt máy chủ tự TỪ CHỐI vì ảnh giả trước đây không hiện ở đâu.
  const [anhGia, setAnhGia] = useState<Record<string, string>>({});
  useEffect(() => {
    let huy = false;
    const tai = async () => {
      try {
        const ds = await accessApi.eventsTuChoiTu(new Date(Date.now() - 30_000).toISOString());
        const moi: Record<string, string> = {};
        for (const e of ds) {
          if (e.gate && laNguyCoAnhGia(e.note) && !(e.gate in moi)) moi[e.gate] = e.occurredAt;
        }
        if (!huy) setAnhGia(moi);
      } catch { /* lỗi thoáng qua: giữ trạng thái cũ, nhịp sau hỏi lại */ }
    };
    void tai();
    const t = window.setInterval(() => void tai(), 5_000);
    return () => { huy = true; window.clearInterval(t); };
  }, []);

  // [PL2 T08 - Trần Đoàn Khỏe] Theo dõi phản hồi của cửa ESP32 qua door.state.
  useRealtime(REALTIME_DOOR_STATE, (data) => {
    const d = data as Door;
    // Cùng một cửa xuất hiện ở danh sách thiết bị và trong thông tin cổng. Cập nhật cả hai theo ID cửa.
    setDoors(cur => cur.some(x => x.id === d.id) ? cur.map(x => x.id === d.id ? d : x) : [...cur, d]);
    setGates(cur => cur.map(g => g.door?.id === d.id ? { ...g, door: d } : g));
    // Chỉ khi thiết bị báo dangKhoa bằng false mới bỏ trạng thái chờ ở đây. Nếu thiếu dữ liệu thì vẫn chờ.
    if (d.dangKhoa === false) setChoMo(cur => { if (!cur.has(d.id)) return cur; const n = new Set(cur); n.delete(d.id); return n; });
  }, () => void load());
  useRealtime(REALTIME_FACE_PENDING, (data) => {
    const p = data as FacePending;
    // Chỉ đưa lượt còn hạn vào hàng chờ của bảo vệ. Nhiều sự kiện cùng pendingId chỉ tạo một thẻ.
    if (!baoVe || !conHan(p)) return;
    setPending(cur => cur.some(x => x.pendingId === p.pendingId) ? cur : [p, ...cur]);
  });
  useRealtime(REALTIME_FACE_DECIDED, (data) => {
    const { pendingId } = data as FaceDecided;
    // Gỡ thẻ cả khi một bảo vệ khác đã xử lý lượt này trên màn hình của họ.
    setPending(cur => cur.filter(x => x.pendingId !== pendingId));
  });

  // [PL2 T07 - Trần Đoàn Khỏe] Bảo vệ xác nhận lượt chờ nhận qua WebSocket.
  async function chot(p: FacePending, allow: boolean) {
    // Gắn trạng thái đang xử lý với pendingId để phân biệt thẻ vừa chọn với các thẻ khác.
    setBusy(p.pendingId);
    try {
      await quetMatApi.confirm(p.pendingId, allow);
      setPending(cur => cur.filter(x => x.pendingId !== p.pendingId));
      notify(allow ? 'Đã cho vào và ghi nhật ký.' : 'Đã chặn và ghi nhật ký.');
    } catch (err) {
      // Nếu lượt đã hết hạn hoặc đã có người xử lý, gỡ thẻ để tránh gửi lại quyết định cho lượt cũ.
      if (err instanceof ApiError && err.status === 404) {
        setPending(cur => cur.filter(x => x.pendingId !== p.pendingId));
        notify('Lượt này đã được chốt hoặc đã hết hạn.', 'error');
      } else notify(errorText(err), 'error');
    } finally { setBusy(null); }
  }

  function guiLenhMo(id: string) {
    setChoMo(cur => new Set(cur).add(id));
    // Hết thời gian chờ thì bỏ chỉ báo trên giao diện. Việc hết giờ không xác nhận khóa đã mở.
    window.setTimeout(() => setChoMo(cur => { if (!cur.has(id)) return cur; const n = new Set(cur); n.delete(id); return n; }), CHO_LENH_MS);
  }

  /** Bảo vệ bấm là mở — không hỏi lại. Nhật ký vẫn ghi người bấm (MANUAL_OPEN). */
  async function moCua(d: Door, lyDo: string, thongBao: string) {
    setBusy(d.id);
    try {
      await doorsApi.open(d.id, lyDo);
      // API đã nhận lệnh mở. Giao diện tiếp tục chờ thiết bị báo trạng thái qua door.state.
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

  const daGan = new Set(gates.flatMap(g => g.door ? [g.door.id] : []));
  // Chưa tải được cổng thì không biết cửa nào đã gắn — đừng liệt kê nhầm.
  const tuDo = loiTaiCong ? [] : doors.filter(d => d.trangThai !== 'VO_HIEU' && !daGan.has(d.id))
    .sort((a, b) => (a.trangThai === 'CHO_DUYET' ? 0 : 1) - (b.trangThai === 'CHO_DUYET' ? 0 : 1) || tenCua(a).localeCompare(tenCua(b), 'vi'));

  return <div className="stack-lg">
    {pending.length > 0 && <Panel className="is-urgent" title={`Chờ bảo vệ chốt (${pending.length})`} icon={<ScanFace className="w-4 h-4 text-warning" />}>
      <p className="text-sm text-muted mb-4">Máy chưa đủ chắc chắn. Nhìn ảnh camera rồi chốt trong 2 phút.</p>
      <div className="sec-grid">
        {pending.map(p => {
          const daChuyenDi = p.residentStatus === 'MOVED_OUT';
          return <div key={p.pendingId} className="stack-sm">
            <AnhTrucTiep cameraId={p.cameraId} height={170} />
            <Verdict tone={daChuyenDi ? 'deny' : 'pending'} compact
              title={daChuyenDi ? 'ĐÃ CHUYỂN ĐI' : 'CHỜ CHỐT'}
              name={p.subjectName ?? 'Không rõ tên'}
              meta={`${p.apartmentCode ? `Căn hộ ${p.apartmentCode}` : 'Chưa rõ căn hộ'} · Thật: ${(p.liveness * 100).toFixed(0)}%`}
              score={p.similarity}
              actions={<>
                <button className="btn btn-success btn-lg" disabled={busy === p.pendingId || khoaChot} onClick={() => void chot(p, true)}><Check className="w-5 h-5" /> Cho vào</button>
                <button className="btn btn-danger btn-lg" disabled={busy === p.pendingId || khoaChot} onClick={() => void chot(p, false)}><ShieldX className="w-5 h-5" /> Chặn</button>
              </>}>
              {laNguyCoAnhGia(p.lyDo) && <span className="verdict-meta text-danger font-bold">⚠ {CANH_BAO_ANH_GIA}</span>}
              <span className="verdict-meta">{p.cameraName ?? 'Camera'}{p.gate ? ` · ${p.gate}` : ''}{p.direction ? ` · ${p.direction === 'OUT' ? 'Ra' : 'Vào'}` : ''} · {timeText(p.taoLuc)}</span>
            </Verdict>
          </div>;
        })}
      </div>
    </Panel>}

    <Panel title="Các cổng" icon={<DoorOpen className="w-4 h-4 text-accent" />} actions={coSuaCong && <button className="btn btn-primary" disabled={loiTaiCong || khoaSua} onClick={() => setForm({})}><Plus className="w-4 h-4" /> Thêm cổng</button>}>
      <p className="text-sm text-muted mb-4">Mỗi cổng gồm một bộ cửa và một camera quét mặt. Camera nhận đúng cư dân thì cửa của cổng tự mở.</p>
      {!daTai ? <Skeleton height={180} />
        : loiTaiCong ? <Alert tone="danger" title="Không tải được danh sách cổng" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>Kiểm tra kết nối rồi thử lại.</Alert>
        : gates.length === 0 ? <EmptyState icon={<DoorOpen className="w-5 h-5" />} title="Chưa có cổng nào" description="Tạo cổng rồi gắn bộ cửa và camera quét mặt." action={coSuaCong && <button className="btn btn-primary" disabled={khoaSua} onClick={() => setForm({})}><Plus className="w-4 h-4" /> Thêm cổng</button>} />
        : <div className="sec-grid">
        {gates.map(g => {
          const d = g.door;
          const c = g.camera;
          const dangMo = d?.dangKhoa === false;
          const voHieu = d?.trangThai === 'VO_HIEU';
          return <div key={g.id} className="sec-card">
            <div className="row justify-between items-start">
              <div className="flex-1">
                <b>{g.ten}</b> <code className="text-xs text-muted">{g.ma}</code>
              </div>
              {d && (voHieu ? <Badge tone="danger">Cửa đã vô hiệu</Badge> : <ChamTrucTuyen on={d.trucTuyen} />)}
            </div>

            {c?.loai === 'RTSP' && <AnhTrucTiep cameraId={c.id} />}
            {anhGia[g.ma] && <div className="text-sm text-danger font-bold" role="alert">
              ⚠ Phát hiện ảnh giả lúc {new Date(anhGia[g.ma]).toLocaleTimeString('vi-VN')} — {CANH_BAO_ANH_GIA}
            </div>}

            {d ? <div className="row text-sm">
              <span className={`row sec-tight nowrap ${dangMo ? 'text-warning font-bold' : 'text-secondary'}`}>
                {dangMo ? <LockOpen className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                {d.dangKhoa === null ? 'Chưa rõ khóa' : dangMo ? 'Đang mở' : 'Đang khóa'}
              </span>
              {d.cuaDangMo !== null && <span className="row sec-tight nowrap text-secondary">
                {d.cuaDangMo ? <DoorOpen className="w-4 h-4" /> : <DoorClosed className="w-4 h-4" />}
                {d.cuaDangMo ? 'Cánh cửa mở' : 'Cánh cửa đóng'}
              </span>}
              <span className="mono text-xs text-muted">{d.deviceId}</span>
            </div> : <div className="text-sm text-muted">Chưa có bộ cửa — chỉ ghi nhật ký, không tự mở.</div>}

            {!c
              ? <div className="text-sm text-muted">Chưa có camera quét mặt.</div>
              : <div className="row sec-tight nowrap text-sm text-secondary">
                {c.loai === 'RTSP' ? <Cctv className="w-4 h-4" /> : <Webcam className="w-4 h-4" />}
                <span className="truncate text-primary">{c.ten}</span>
                <span className="text-muted nowrap">· {c.loai === 'RTSP' ? 'Camera IP' : 'Webcam'} · {c.direction === 'OUT' ? 'Ra' : 'Vào'}</span>
                {c.loai === 'RTSP' && <span className={`status-dot ${c.trucTuyen ? 'on' : 'off'}`} title={c.trucTuyen ? 'Đang nhận hình' : 'Không nhận được hình'} aria-label={c.trucTuyen ? 'Đang nhận hình' : 'Không nhận được hình'} />}
              </div>}

            <div className="row sec-tight">
              {coMoCua && d && !voHieu && <button className="btn btn-primary btn-lg flex-1" disabled={busy === d.id || choMo.has(d.id) || !d.trucTuyen || khoaMo}
                onClick={() => void moCua(d, 'Bảo vệ mở tay', `Đã gửi lệnh mở cửa "${g.ten}".`)}>
                <LockOpen className="w-5 h-5" /> {choMo.has(d.id) ? 'Đã gửi lệnh...' : 'Mở cửa'}
              </button>}
              {coMoCua && d && voHieu && <button className="btn btn-secondary flex-1" disabled={busy === d.id || khoaMo} onClick={() => void kichHoatLai(d)}>Kích hoạt lại cửa</button>}
              {coSuaCong && <>
                <button className="btn btn-secondary" disabled={khoaSua} onClick={() => setForm({ gate: g })}><Pencil className="w-4 h-4" /> Sửa</button>
                <button className="btn btn-outline-danger" disabled={khoaSua} onClick={() => { setXoa(g); setLoiXoa(''); }}><Trash2 className="w-4 h-4" /> Xóa</button>
              </>}
            </div>
          </div>;
        })}
      </div>}
    </Panel>

    {coMoCua && <Panel title="Thiết bị cửa chưa gắn cổng" icon={<DoorClosed className="w-4 h-4 text-accent" />} actions={<button className="btn btn-secondary" aria-expanded={moHuongDan} onClick={() => setMoHuongDan(v => !v)}>Cách kết nối bộ cửa</button>}>
      <p className="text-sm text-muted mb-4">Bộ cửa ESP32 tự báo về đây. Bấm Mở thử để chắc đúng cửa, rồi tạo cổng với cửa đó.</p>
      {moHuongDan && <HuongDanKetNoi soThietBi={tuDo.length} />}
      {!daTai ? <Skeleton lines={2} />
        : tuDo.length === 0 ? !loiTaiCong && <EmptyState icon={<DoorClosed className="w-5 h-5" />} title="Không có thiết bị nào đang chờ" description="Cắm điện bộ cửa ESP32 đã cấu hình WiFi, thiết bị sẽ tự hiện ở đây." />
        : <div className="sec-grid">
        {tuDo.map(d => <div key={d.id} className="sec-card">
          <div className="row justify-between">
            <b className="mono sec-break">{d.deviceId}</b>
            <ChamTrucTuyen on={d.trucTuyen} />
          </div>
          <small className="text-muted">
            {[d.trangThai === 'CHO_DUYET' ? 'Mới báo về' : d.ten?.trim() ? `Tên cũ: ${d.ten}` : 'Đã duyệt', d.ip, d.firmware && `FW ${d.firmware}`].filter(Boolean).join(' · ')}
          </small>
          <div className="row sec-tight">
            <button className="btn btn-secondary flex-1" disabled={busy === d.id || !d.trucTuyen || khoaMo}
              onClick={() => void moCua(d, 'Mở thử trước khi gắn cổng', `Đã gửi lệnh mở thử tới ${d.deviceId}. Xem cửa có nhả khóa không.`)}>
              <LockOpen className="w-4 h-4" /> {choMo.has(d.id) ? 'Đã gửi lệnh...' : 'Mở thử'}
            </button>
            {coSuaCong && <button className="btn btn-primary flex-1" disabled={khoaSua} onClick={() => setForm({ doorIdSan: d.id })}><Plus className="w-4 h-4" /> Tạo cổng với cửa này</button>}
          </div>
        </div>)}
      </div>}
    </Panel>}

    {form && <CongForm gate={form.gate} doorIdSan={form.doorIdSan} doorsTuDo={tuDo} onClose={() => setForm(null)} onSaved={daLuu} />}

    {xoa && <Modal title={`Xóa cổng "${xoa.ten}"?`} icon={<Trash2 className="w-5 h-5 text-danger" />} width={420} onClose={() => setXoa(null)}
      footer={<>
        <button className="btn btn-secondary" onClick={() => setXoa(null)}>Hủy</button>
        <button className="btn btn-danger" disabled={busy === xoa.id || khoaSua} onClick={() => void xacNhanXoa()}><Trash2 className="w-4 h-4" /> Xóa cổng</button>
      </>}>
      <div className="stack-sm">
        <p className="text-sm text-secondary m-0">
          {xoa.camera ? `Camera "${xoa.camera.ten}" của cổng bị xóa theo. ` : ''}
          {xoa.door ? 'Bộ cửa giữ nguyên, chuyển về mục Thiết bị cửa chưa gắn cổng.' : 'Nhật ký cũ vẫn giữ.'}
        </p>
        {loiXoa && <Alert tone="danger">{loiXoa}</Alert>}
      </div>
    </Modal>}
  </div>;
}
