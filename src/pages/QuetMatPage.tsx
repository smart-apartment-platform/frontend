import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ScanFace, Play, Square, CameraOff, AlertTriangle, CheckCircle2, XCircle,
  Clock, History, LogIn, LogOut, Check, Ban, Loader2,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { quetMatApi, type Direction, type FaceDecision, type FaceResult } from '../api/quetMat';
import { useToast } from '../hooks/useToast';

/** Nhịp gửi khung hình: 2 khung/giây, đúng nhịp backend thiết kế cho kiosk. */
const NHIP_MS = 500;

/**
 * Cạnh dài nhất của ảnh gửi lên. Webcam laptop thường 1280×720 nên hầu hết máy
 * gửi đúng độ phân giải gốc; chỉ máy quay 1080p/4K mới bị thu nhỏ. Thu nhỏ quá
 * tay thì khuôn mặt còn quá ít pixel và điểm đối chiếu tụt.
 */
const BE_RONG_TOI_DA = 1280;

/** Số dòng nhật ký giữ lại trên màn hình. */
const SO_DONG_NHAT_KY = 30;

const MAU: Record<FaceDecision, string> = {
  ALLOWED: '#10b981',
  PENDING: '#f59e0b',
  DENIED: '#f43f5e',
};

const NHAN: Record<FaceDecision, string> = {
  ALLOWED: 'CHO QUA',
  PENDING: 'CHỜ CHỐT',
  DENIED: 'TỪ CHỐI',
};

const CONG = ['CONG_CHINH', 'CONG_PHU', 'HAM_XE'];

interface DongNhatKy {
  stt: number;
  gio: string;
  decision: FaceDecision;
  similarity: number;
  residentId: string | null;
  reason: string | null;
}

/** Kết quả của khung hình mới nhất, kèm kích thước ẢNH đã gửi để quy đổi bbox. */
interface KhungKetQua {
  anhW: number;
  anhH: number;
  mats: FaceResult[];
}

const KHUNG_RONG: KhungKetQua = { anhW: 0, anhH: 0, mats: [] };

function moTaLoiCamera(e: unknown): string {
  const ten = e instanceof Error ? e.name : '';
  if (ten === 'NotAllowedError' || ten === 'SecurityError')
    return 'Trình duyệt đã chặn quyền dùng camera. Bấm biểu tượng camera trên thanh địa chỉ, chọn "Cho phép" rồi tải lại trang.';
  if (ten === 'NotFoundError' || ten === 'DevicesNotFoundError')
    return 'Không tìm thấy camera nào trên máy này. Cắm webcam vào rồi tải lại trang.';
  if (ten === 'NotReadableError')
    return 'Camera đang bị ứng dụng khác chiếm. Đóng Zoom/Meet/Teams rồi tải lại trang.';
  return 'Không mở được camera trên máy này.';
}

export function QuetMatPage() {
  const [gate, setGate] = useState('CONG_CHINH');
  const [direction, setDirection] = useState<Direction>('IN');
  const [dangQuet, setDangQuet] = useState(false);

  const [loiCamera, setLoiCamera] = useState<string | null>(null);
  /** Cảnh báo của vòng quét (503 ai-service chết, mất mạng...). */
  const [canhBao, setCanhBao] = useState<string | null>(null);
  const [loiChot, setLoiChot] = useState<string | null>(null);

  const [khungKetQua, setKhungKetQua] = useState<KhungKetQua>(KHUNG_RONG);
  const [dangCho, setDangCho] = useState<FaceResult[]>([]);
  const [nhatKy, setNhatKy] = useState<DongNhatKy[]>([]);
  const [dangChot, setDangChot] = useState<string | null>(null);

  const { toast, showToast } = useToast();

  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  /** Canvas ngoài DOM, chỉ dùng để chụp khung hình ra JPEG. */
  const canvasChupRef = useRef<HTMLCanvasElement | null>(null);
  /** Cờ "đang bay": nhịp mới bỏ qua khi nhịp trước chưa trả về, tránh dồn request. */
  const dangBayRef = useRef(false);
  const sttRef = useRef(0);

  /* ── Camera: mở khi vào trang, TẮT HẲN khi rời trang ── */
  useEffect(() => {
    let huy = false;
    let stream: MediaStream | null = null;

    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then(s => {
        // StrictMode gọi effect hai lần: lần dọn đầu tiên chạy trước khi promise này
        // về, nên phải tự tắt luồng vừa xin được thay vì gán vào thẻ video đã gỡ.
        if (huy) {
          s.getTracks().forEach(t => t.stop());
          return;
        }
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch((e: unknown) => {
        if (!huy) setLoiCamera(moTaLoiCamera(e));
      });

    return () => {
      huy = true;
      stream?.getTracks().forEach(t => t.stop());
    };
  }, []);

  /* ── Vẽ khung quanh mặt ── */
  const veKhung = useCallback(() => {
    const canvas = overlayRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    // Canvas phủ đúng hộp hiển thị của thẻ <video>.
    const rongHienThi = video.clientWidth;
    const caoHienThi = video.clientHeight;
    if (canvas.width !== rongHienThi) canvas.width = rongHienThi;
    if (canvas.height !== caoHienThi) canvas.height = caoHienThi;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, rongHienThi, caoHienThi);

    const { anhW, anhH, mats } = khungKetQua;
    if (!anhW || !anhH || !rongHienThi || !caoHienThi) return;

    // bbox tính theo pixel của ẢNH ĐÃ GỬI (anhW × anhH), còn ở đây là pixel của
    // hộp hiển thị. Thẻ <video> để `object-fit: contain` nên ảnh co vào giữa theo
    // MỘT tỉ lệ chung và chừa lề hai bên — quy đổi phải trừ đúng phần lề đó, nếu
    // không khung sẽ lệch mỗi khi tỉ lệ hộp khác tỉ lệ ảnh.
    const tiLe = Math.min(rongHienThi / anhW, caoHienThi / anhH);
    const leX = (rongHienThi - anhW * tiLe) / 2;
    const leY = (caoHienThi - anhH * tiLe) / 2;

    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    for (const mat of mats) {
      const [x, y, w, h] = mat.bbox;
      if (w === undefined || h === undefined) continue;

      const vx = leX + x * tiLe;
      const vy = leY + y * tiLe;
      const vw = w * tiLe;
      const vh = h * tiLe;
      const mau = MAU[mat.decision];

      ctx.strokeStyle = mau;
      ctx.lineWidth = 3;
      ctx.strokeRect(vx, vy, vw, vh);

      const diem = `${NHAN[mat.decision]} · ${(mat.similarity * 100).toFixed(0)}%`;
      const chu = mat.reason ? `${diem} · ${mat.reason}` : diem;
      const rongChu = ctx.measureText(chu).width + 12;
      // Nhãn nằm trên khung, tụt xuống trong khung khi mặt sát mép trên.
      const nhanY = vy - 22 >= 0 ? vy - 22 : vy + 2;

      ctx.fillStyle = mau;
      ctx.fillRect(vx, nhanY, rongChu, 20);
      ctx.fillStyle = '#0b0f14';
      ctx.fillText(chu, vx + 6, nhanY + 10);
    }
  }, [khungKetQua]);

  useEffect(() => {
    veKhung();
    window.addEventListener('resize', veKhung);
    return () => window.removeEventListener('resize', veKhung);
  }, [veKhung]);

  /* ── Chụp một khung hình ra JPEG ── */
  const chupKhung = useCallback(
    (): Promise<{ blob: Blob; w: number; h: number } | null> =>
      new Promise(resolve => {
        const video = videoRef.current;
        if (!video || !video.videoWidth || !video.videoHeight) return resolve(null);

        const tiLe = Math.min(1, BE_RONG_TOI_DA / video.videoWidth);
        const w = Math.round(video.videoWidth * tiLe);
        const h = Math.round(video.videoHeight * tiLe);

        const canvas = (canvasChupRef.current ??= document.createElement('canvas'));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(video, 0, 0, w, h);

        // toBlob thay vì toDataURL/createObjectURL: gửi thẳng Blob vào FormData nên
        // không sinh object URL nào phải thu hồi.
        canvas.toBlob(blob => resolve(blob ? { blob, w, h } : null), 'image/jpeg', 0.85);
      }),
    []
  );

  const themNhatKy = useCallback((mats: FaceResult[]) => {
    if (mats.length === 0) return;
    const gio = new Date().toLocaleTimeString('vi-VN');
    const dong = mats.map(m => ({
      stt: ++sttRef.current,
      gio,
      decision: m.decision,
      similarity: m.similarity,
      residentId: m.residentId,
      reason: m.reason,
    }));
    setNhatKy(cu => [...dong.reverse(), ...cu].slice(0, SO_DONG_NHAT_KY));
  }, []);

  /* ── Một nhịp quét ── */
  const motNhip = useCallback(async () => {
    if (dangBayRef.current) return;
    // Bật cờ TRƯỚC khi await bất cứ thứ gì, kể cả lúc chụp khung: nếu bật sau thì
    // hai nhịp liên tiếp cùng lọt qua cửa và request lại dồn đống.
    dangBayRef.current = true;
    try {
      const khung = await chupKhung();
      if (!khung) return;

      const mats = await quetMatApi.identify(khung.blob, gate, direction);
      setCanhBao(null);
      setKhungKetQua({ anhW: khung.w, anhH: khung.h, mats });
      themNhatKy(mats);

      // Khử trùng theo pendingId: cùng một người đứng trước camera sẽ rơi vào nhiều
      // khung hình liên tiếp, nhưng backend chỉ mở một lượt chờ cho mỗi lần.
      const moi = mats.filter(m => m.decision === 'PENDING' && m.pendingId);
      if (moi.length > 0) {
        setDangCho(cu => {
          const daCo = new Set(cu.map(p => p.pendingId));
          const them = moi.filter(m => !daCo.has(m.pendingId));
          return them.length > 0 ? [...them, ...cu] : cu;
        });
      }
    } catch (e) {
      setKhungKetQua(KHUNG_RONG);
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        // Hai lỗi này không tự khỏi, quét tiếp chỉ spam gateway.
        setDangQuet(false);
        setCanhBao(
          e.status === 401
            ? 'Phiên đăng nhập đã hết hạn. Tải lại trang và đăng nhập lại để quét tiếp.'
            : 'Tài khoản này không có quyền quét mặt tại cổng (cần vai trò SECURITY).'
        );
        return;
      }
      // 503 = ai-service chết. KHÔNG dừng vòng quét: dịch vụ có thể sống lại, và
      // bảo vệ cần thấy cảnh báo để chuyển sang kiểm tra tay chứ không phải màn im.
      setCanhBao(
        e instanceof ApiError ? e.detail : 'Không gọi được máy chủ — kiểm tra kết nối mạng.'
      );
    } finally {
      dangBayRef.current = false;
    }
  }, [chupKhung, gate, direction, themNhatKy]);

  /* ── Vòng quét: dừng hẳn khi tắt hoặc khi rời trang ── */
  useEffect(() => {
    if (!dangQuet) return;
    const id = setInterval(() => void motNhip(), NHIP_MS);
    return () => clearInterval(id);
  }, [dangQuet, motNhip]);

  const doiTrangThaiQuet = () => {
    setDangQuet(d => {
      if (d) {
        setKhungKetQua(KHUNG_RONG);
        setCanhBao(null);
      }
      return !d;
    });
  };

  /* ── Bảo vệ chốt một lượt chờ ── */
  const chot = async (pendingId: string, allow: boolean) => {
    setDangChot(pendingId);
    setLoiChot(null);
    try {
      const kq = await quetMatApi.confirm(pendingId, allow);
      setDangCho(cu => cu.filter(p => p.pendingId !== pendingId));
      themNhatKy([kq]);
      showToast(allow ? 'Đã cho vào và ghi nhật ký.' : 'Đã từ chối và ghi nhật ký.');
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        // Lượt chờ đã được chốt rồi (hoặc hết hạn) — bỏ khỏi danh sách để bảo vệ
        // không bấm lại mãi, vì một pendingId chỉ dùng được một lần.
        setDangCho(cu => cu.filter(p => p.pendingId !== pendingId));
        setLoiChot('Lượt chờ này đã được chốt trước đó hoặc đã hết hạn.');
      } else {
        setLoiChot(e instanceof ApiError ? e.detail : 'Không chốt được lượt chờ này.');
      }
    } finally {
      setDangChot(null);
    }
  };

  const demTheoQuyetDinh = (d: FaceDecision) => nhatKy.filter(n => n.decision === d).length;

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {toast && (
        <div className="fade-in" style={{ position: 'fixed', bottom: '2rem', right: '2rem', background: 'var(--surface-solid)', border: '1px solid var(--success-color)', color: 'var(--success-color)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', zIndex: 9999, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500 }}>
          <CheckCircle2 className="w-4 h-4" /> {toast}
        </div>
      )}

      {/* Tiêu đề + điều khiển */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Quét mặt tại cổng</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>
            Hướng camera vào người ra vào. Máy gửi 2 khung hình mỗi giây; lượt nào máy chưa chắc thì bảo vệ tự chốt.
          </p>
        </div>
        <button
          className={`btn ${dangQuet ? 'btn-secondary' : 'btn-primary'}`}
          style={{ padding: '0.625rem 1.25rem', fontSize: '0.9rem' }}
          onClick={doiTrangThaiQuet}
          disabled={!!loiCamera}
        >
          {dangQuet ? <><Square className="w-4 h-4" /> Dừng quét</> : <><Play className="w-4 h-4" /> Bắt đầu quét</>}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(320px, 1fr)', gap: '1.25rem', alignItems: 'start' }}>
        {/* ── Cột trái: khung hình ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
            {/* Cổng + chiều */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.875rem', flexWrap: 'wrap' }}>
              <div className="form-group" style={{ marginBottom: 0, minWidth: 180 }}>
                <label className="form-label" htmlFor="quetmat-gate">Cổng</label>
                <select
                  id="quetmat-gate"
                  className="form-input"
                  value={gate}
                  onChange={e => setGate(e.target.value)}
                >
                  {CONG.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Chiều</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {([['IN', 'Vào', LogIn], ['OUT', 'Ra', LogOut]] as const).map(([v, nhan, Icon]) => (
                    <button
                      key={v}
                      type="button"
                      className={`btn ${direction === v ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.5rem 1rem', fontSize: '0.825rem' }}
                      onClick={() => setDirection(v)}
                    >
                      <Icon className="w-4 h-4" /> {nhan}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.825rem', color: dangQuet ? '#10b981' : 'var(--text-muted)', fontWeight: 600 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: dangQuet ? '#10b981' : 'var(--text-muted)', display: 'inline-block' }} />
                {dangQuet ? 'Đang quét' : 'Đã dừng'}
              </div>
            </div>

            {/* Khung hình + lớp vẽ */}
            <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', background: '#0b0f14', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--surface-border)' }}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
              <canvas
                ref={overlayRef}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
              />
              {loiCamera && (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', padding: '2rem', textAlign: 'center', background: 'rgba(11,15,20,0.92)' }}>
                  <CameraOff className="w-10 h-10" style={{ color: '#f43f5e' }} />
                  <div style={{ color: '#f8fafc', fontSize: '0.9rem', fontWeight: 600, maxWidth: 420 }}>{loiCamera}</div>
                </div>
              )}
            </div>

            {canhBao && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.625rem', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', background: 'rgba(244,63,94,0.10)', border: '1px solid #f43f5e', color: '#f43f5e', fontSize: '0.85rem', fontWeight: 600 }}>
                <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{canhBao}</span>
              </div>
            )}

            {/* Chú giải màu */}
            <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {(Object.keys(MAU) as FaceDecision[]).map(d => (
                <span key={d} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: MAU[d], display: 'inline-block' }} />
                  {NHAN[d]}
                </span>
              ))}
              <span style={{ marginLeft: 'auto' }}>
                Lượt gần đây: {demTheoQuyetDinh('ALLOWED')} cho qua · {demTheoQuyetDinh('PENDING')} chờ chốt · {demTheoQuyetDinh('DENIED')} từ chối
              </span>
            </div>
          </div>
        </div>

        {/* ── Cột phải: chờ chốt + nhật ký ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Đang chờ bảo vệ chốt */}
          <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.875rem 1rem', borderBottom: '1px solid var(--surface-border)', fontWeight: 700, fontSize: '0.9rem' }}>
              <Clock className="w-4 h-4" style={{ color: MAU.PENDING }} />
              Đang chờ bảo vệ chốt
              <span className="badge badge-warning" style={{ marginLeft: 'auto' }}>{dangCho.length}</span>
            </div>

            {loiChot && (
              <div style={{ padding: '0.625rem 1rem', color: '#f43f5e', fontSize: '0.8rem', borderBottom: '1px solid var(--surface-border)' }}>
                {loiChot}
              </div>
            )}

            {dangCho.length === 0 ? (
              <div style={{ padding: '1.25rem 1rem', color: 'var(--text-muted)', fontSize: '0.825rem' }}>
                Chưa có lượt nào cần bảo vệ quyết định.
              </div>
            ) : (
              <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                {dangCho.map(p => (
                  <div key={p.pendingId} style={{ padding: '0.875rem 1rem', borderBottom: '1px solid var(--surface-border)', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.825rem', fontWeight: 600, fontFamily: 'monospace' }}>
                        {p.residentId ? p.residentId.slice(0, 8) : 'Không rõ cư dân'}
                      </span>
                      <span style={{ fontSize: '0.8rem', color: MAU.PENDING, fontWeight: 700 }}>
                        {(p.similarity * 100).toFixed(0)}%
                      </span>
                    </div>
                    {p.reason && (
                      <div style={{ fontSize: '0.775rem', color: 'var(--text-muted)' }}>{p.reason}</div>
                    )}
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        className="btn btn-primary"
                        style={{ flex: 1, padding: '0.45rem 0.75rem', fontSize: '0.8rem' }}
                        disabled={dangChot === p.pendingId}
                        onClick={() => void chot(p.pendingId!, true)}
                      >
                        {dangChot === p.pendingId ? <Loader2 className="w-4 h-4 spin" /> : <Check className="w-4 h-4" />} Cho vào
                      </button>
                      <button
                        className="btn btn-secondary"
                        style={{ flex: 1, padding: '0.45rem 0.75rem', fontSize: '0.8rem', color: '#f43f5e' }}
                        disabled={dangChot === p.pendingId}
                        onClick={() => void chot(p.pendingId!, false)}
                      >
                        <Ban className="w-4 h-4" /> Từ chối
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Nhật ký */}
          <div style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.875rem 1rem', borderBottom: '1px solid var(--surface-border)', fontWeight: 700, fontSize: '0.9rem' }}>
              <History className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              Nhật ký lượt quét
            </div>
            {nhatKy.length === 0 ? (
              <div style={{ padding: '1.25rem 1rem', color: 'var(--text-muted)', fontSize: '0.825rem' }}>
                Chưa có lượt quét nào.
              </div>
            ) : (
              <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                {nhatKy.map(n => (
                  <div key={n.stt} style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', padding: '0.55rem 1rem', borderBottom: '1px solid var(--surface-border)', fontSize: '0.8rem' }}>
                    {n.decision === 'ALLOWED' && <CheckCircle2 className="w-4 h-4" style={{ color: MAU.ALLOWED, flexShrink: 0 }} />}
                    {n.decision === 'PENDING' && <Clock className="w-4 h-4" style={{ color: MAU.PENDING, flexShrink: 0 }} />}
                    {n.decision === 'DENIED' && <XCircle className="w-4 h-4" style={{ color: MAU.DENIED, flexShrink: 0 }} />}
                    <span style={{ color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{n.gio}</span>
                    <span style={{ fontWeight: 700, color: MAU[n.decision] }}>{NHAN[n.decision]}</span>
                    <span style={{ marginLeft: 'auto', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      {(n.similarity * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.775rem', color: 'var(--text-muted)' }}>
            <ScanFace className="w-4 h-4" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>Mỗi lượt vào/ra được máy chủ ghi một lần trong 30 giây, nên cùng một người đứng lâu trước camera cũng chỉ vào sổ một dòng.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
