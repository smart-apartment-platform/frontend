import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ScanFace, Play, Square, CameraOff, AlertTriangle, CheckCircle2, XCircle,
  Clock, History, LogIn, LogOut, Check, Ban, Loader2, UserX,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { CANH_BAO_ANH_GIA, laNguyCoAnhGia, quetMatApi, type Direction, type FaceDecision, type FaceResult } from '../api/quetMat';
import { Alert, Badge, EmptyState, PageHeader, Panel, useToast } from '../components/ui';
import { Verdict, type VerdictTone } from './security/Verdict';
import { useTrongCa } from '../auth/useTrongCa';
import { NgoaiCaBanner } from '../components/NgoaiCaBanner';
import { BangMoCua } from '../components/door/BangMoCua';
import { gatesApi, type Gate } from '../api/gates';
import { accessApi, type AccessEvent } from '../api/access';
import { phatGo2rtc } from '../components/camera/phatGo2rtc';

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

/** Cổng camera IP: nhịp tải lại nhật ký từ máy chủ. */
const NHIP_NHAT_KY_MS = 3000;

/**
 * Nới biên quanh bbox trước khi cắt. Cắt sát viền mặt thì mất tóc và cằm, bảo vệ
 * rất khó đối chiếu với người đang đứng trước mặt.
 */
const NOI_BIEN = 0.25;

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

/** Đã cho vào trong thời gian nghỉ: không báo xanh lại, cửa không mở lại. */
const MAU_DA_CHO_QUA = '#64748b';
const NHAN_DA_CHO_QUA = 'ĐÃ CHO QUA';

const laKhungLapChoQua = (m: FaceResult) => m.decision === 'ALLOWED' && m.recorded === false;

const TONE: Record<FaceDecision, VerdictTone> = { ALLOWED: 'allow', PENDING: 'pending', DENIED: 'deny' };

/** Mặt to nhất trong khung = người đứng gần camera nhất, là người bảo vệ đang nhìn. */
function matChinh(mats: FaceResult[]): FaceResult | null {
  let tot: FaceResult | null = null;
  for (const m of mats) {
    const dt = (m.bbox[2] ?? 0) * (m.bbox[3] ?? 0);
    if (!tot || dt > (tot.bbox[2] ?? 0) * (tot.bbox[3] ?? 0)) tot = m;
  }
  return tot;
}

interface DongNhatKy {
  stt: number;
  gio: string;
  decision: FaceDecision;
  similarity: number;
  residentId: string | null;
  reason: string | null;
}

/** Tên, căn hộ và trạng thái đã tra được của một cư dân, nhớ lại để dùng về sau. */
interface TenCuDan {
  ten: string | null;
  canHo: string | null;
  trangThai: 'ACTIVE' | 'MOVED_OUT' | null;
}

/** Một lượt chờ bảo vệ chốt, kèm ảnh khuôn mặt cắt từ ĐÚNG khung hình đã gửi. */
interface MucChoChot {
  pendingId: string;
  ket: FaceResult;
  /** Data URL (không phải object URL) nên không có gì phải thu hồi khi bỏ mục. */
  anhMat: string | null;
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

/**
 * Cắt khuôn mặt ra khỏi canvas đang giữ khung hình vừa gửi lên.
 *
 * bbox tính theo PIXEL CỦA ẢNH ĐÃ GỬI, mà canvas này chính là ảnh đó, nên cắt
 * thẳng theo pixel — không phải quy đổi tỉ lệ như lúc vẽ khung lên lớp phủ.
 *
 * Trả data URL để mục chờ chốt giữ được ảnh mà không phải thu hồi object URL,
 * null khi bbox hỏng hoặc nằm trọn ngoài ảnh.
 */
function catMat(nguon: HTMLCanvasElement, bbox: number[]): string | null {
  const [x, y, w, h] = bbox;
  if (x === undefined || y === undefined || w === undefined || h === undefined) return null;
  if (w <= 0 || h <= 0) return null;

  // Kẹp trong biên ảnh: mặt sát mép khung thì phần nới thêm rơi ra ngoài, để
  // toạ độ âm thì drawImage cho ra ảnh lệch chứ không báo lỗi.
  const x0 = Math.max(0, Math.round(x - w * NOI_BIEN));
  const y0 = Math.max(0, Math.round(y - h * NOI_BIEN));
  const x1 = Math.min(nguon.width, Math.round(x + w * (1 + NOI_BIEN)));
  const y1 = Math.min(nguon.height, Math.round(y + h * (1 + NOI_BIEN)));
  const rong = x1 - x0;
  const cao = y1 - y0;
  if (rong <= 0 || cao <= 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = rong;
  canvas.height = cao;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(nguon, x0, y0, rong, cao, 0, 0, rong, cao);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export function QuetMatPage() {
  const { chiXem } = useTrongCa();
  const [gate, setGate] = useState('CONG_CHINH');
  const [direction, setDirection] = useState<Direction>('IN');
  /**
   * Chọn CỔNG là xong: cổng có webcam (KIOSK) thì quét bằng `ma` + chiều của webcam đó. Cổng
   * dùng camera IP (máy chủ tự quét) hoặc chưa có camera thì không quét ở đây, chỉ còn nút mở
   * cửa của cổng. congChon '' = cổng nhập tay: gõ mã cổng + chọn chiều bằng tay như trước.
   */
  const [gates, setGates] = useState<Gate[]>([]);
  const [congChon, setCongChon] = useState('');
  const camCong = gates.find(g => g.id === congChon)?.camera ?? null;
  const doorCong = gates.find(g => g.id === congChon)?.door ?? null;
  /** Camera IP: phát luồng go2rtc vào khung quét, trình duyệt chụp khung gửi lên như webcam. */
  const camIp = camCong?.loai === 'RTSP' ? camCong : null;
  const quetDuoc = !congChon || !!camCong;

  function chonCong(id: string, gs = gates) {
    setCongChon(id);
    const g = gs.find(x => x.id === id);
    if (!g) return;
    setGate(g.ma);
    setDangQuet(false);
    if (g.camera) setDirection(g.camera.direction);
  }

  useEffect(() => {
    gatesApi.list().then(gs => {
      setGates(gs);
      // Ưu tiên cổng đã có webcam — mở trang là quét được ngay.
      const dau = gs.find(g => g.camera?.loai === 'KIOSK') ?? gs[0];
      if (dau) chonCong(dau.id, gs);
    }).catch(() => { /* không tải được thì vẫn dùng cổng nhập tay */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ nạp một lần khi mở trang
  }, []);
  const [dangQuet, setDangQuet] = useState(false);

  const [loiCamera, setLoiCamera] = useState<string | null>(null);
  /** Cảnh báo của vòng quét (503 ai-service chết, mất mạng...). */
  const [canhBao, setCanhBao] = useState<string | null>(null);
  const [loiChot, setLoiChot] = useState<string | null>(null);

  const [khungKetQua, setKhungKetQua] = useState<KhungKetQua>(KHUNG_RONG);
  const [dangCho, setDangCho] = useState<MucChoChot[]>([]);
  /**
   * Tên đã tra được, nhớ theo residentId. Backend cố ý KHÔNG tra tên cho
   * ALLOWED/DENIED, nên đây là đường duy nhất để nhật ký hiện tên người.
   */
  const [tenDaBiet, setTenDaBiet] = useState<Record<string, TenCuDan>>({});
  const [nhatKy, setNhatKy] = useState<DongNhatKy[]>([]);
  const [dangChot, setDangChot] = useState<string | null>(null);

  const toast = useToast();

  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  /** Canvas ngoài DOM, chỉ dùng để chụp khung hình ra JPEG. */
  const canvasChupRef = useRef<HTMLCanvasElement | null>(null);
  /** Cờ "đang bay": nhịp mới bỏ qua khi nhịp trước chưa trả về, tránh dồn request. */
  const dangBayRef = useRef(false);
  const sttRef = useRef(0);
  /** pendingId đã có dòng nhật ký — một lượt chờ chốt chỉ lên nhật ký một lần. */
  const choDaGhiRef = useRef(new Set<string>());

  /* ── Camera: mở khi vào trang, TẮT HẲN khi rời trang ── */
  // Cổng dùng camera IP / chưa có camera: không xin webcam của máy này — khung giữa hiện
  // ảnh camera của cổng (hoặc thông báo), mở webcam chỉ làm người dùng tưởng đó là camera cổng.
  useEffect(() => {
    if (!quetDuoc || camIp) { setLoiCamera(null); return; }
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
  }, [quetDuoc, camIp]);

  /* ── Camera IP: mất luồng (go2rtc/máy chủ khởi động lại, camera rớt) thì 3 giây sau tự nối lại ── */
  // Đổi key của thẻ <video> = mở kết nối mới tới go2rtc.
  const [lanVideo, setLanVideo] = useState(0);
  useEffect(() => {
    if (!camIp || !loiCamera) return;
    const t = window.setTimeout(() => { setLoiCamera(null); setLanVideo(n => n + 1); }, 3000);
    return () => window.clearTimeout(t);
  }, [camIp, loiCamera]);
  // Luồng MP4 ngừng đổ dữ liệu thì thẻ <video> chỉ đứng hình, không báo lỗi: đứng quá 5 giây = mất luồng.
  useEffect(() => {
    if (!camIp || loiCamera) return;
    let truoc = -1;
    let dungTu = Date.now();
    const t = window.setInterval(() => {
      const v = videoRef.current;
      if (!v) return;
      if (v.currentTime !== truoc) { truoc = v.currentTime; dungTu = Date.now(); return; }
      if (Date.now() - dungTu > 5000) setLoiCamera('Mất hình từ camera IP — đang kết nối lại...');
    }, 1000);
    return () => window.clearInterval(t);
  }, [camIp, loiCamera, lanVideo]);
  // Nối luồng qua WebSocket (không chiếm 6 kết nối HTTP/origin của trình duyệt — xem phatGo2rtc).
  useEffect(() => {
    const v = videoRef.current;
    if (!camIp || !v) return;
    return phatGo2rtc(v, camIp.id, () => setLoiCamera('Không nhận được hình từ camera IP — đang thử lại...'));
  }, [camIp, lanVideo]);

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
      const lap = laKhungLapChoQua(mat);
      const mau = lap ? MAU_DA_CHO_QUA : MAU[mat.decision];

      ctx.strokeStyle = mau;
      ctx.lineWidth = 3;
      ctx.strokeRect(vx, vy, vw, vh);

      const diem = `${lap ? NHAN_DA_CHO_QUA : NHAN[mat.decision]} · ${(mat.similarity * 100).toFixed(0)}%`;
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

  /** Nhớ tên vừa tra được để các dòng nhật ký của cùng người hiện tên, không hiện id. */
  const ghiNhoTen = useCallback((mats: FaceResult[]) => {
    const them: Record<string, TenCuDan> = {};
    for (const m of mats) {
      if (!m.residentId) continue;
      if (!m.subjectName && !m.apartmentCode && !m.residentStatus) continue;
      them[m.residentId] = {
        ten: m.subjectName ?? null,
        canHo: m.apartmentCode ?? null,
        trangThai: m.residentStatus ?? null,
      };
    }
    if (Object.keys(them).length > 0) setTenDaBiet(cu => ({ ...cu, ...them }));
  }, []);

  const themNhatKy = useCallback((mats: FaceResult[]) => {
    // Chỉ thêm dòng khi khung thật sự là một sự kiện mới: backend đã ghi (recorded),
    // hoặc một lượt chờ chốt mới. Kiosk bắn 2 khung/giây, thêm mọi khung là spam.
    const moi = mats.filter(m => {
      if (m.decision === 'PENDING') {
        if (!m.pendingId || choDaGhiRef.current.has(m.pendingId)) return false;
        choDaGhiRef.current.add(m.pendingId);
        return true;
      }
      return m.recorded !== false;
    });
    if (moi.length === 0) return;
    const gio = new Date().toLocaleTimeString('vi-VN');
    const dong = moi.map(m => ({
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

      // [PL2 T06 - Trần Đoàn Khỏe] Nhận diện khuôn mặt tại cổng và hiển thị kết quả.
      // Gửi ảnh kèm chiều vào hoặc ra. Nếu bỏ trống cổng, hệ thống dùng mã CONG_CHINH.
      const mats = await quetMatApi.identify(khung.blob, gate.trim() || 'CONG_CHINH', direction);
      setCanhBao(null);
      // Lưu kích thước ảnh đã gửi để quy đổi tọa độ khung mặt khi video hiển thị ở kích thước khác.
      setKhungKetQua({ anhW: khung.w, anhH: khung.h, mats });
      themNhatKy(mats);
      ghiNhoTen(mats);

      // Chỉ cắt ảnh khi thật sự có lượt chờ — cắt mọi khung thì nặng vô ích.
      // Canvas chụp vẫn đang giữ ĐÚNG khung hình vừa gửi (cờ "đang bay" chặn nhịp
      // sau chụp đè lên), nên không chụp lại: người đã cử động thì ảnh mới không
      // còn là ảnh đã sinh ra điểm số này.
      const nguon = canvasChupRef.current;
      const moi: MucChoChot[] = [];
      for (const m of mats) {
        // Chỉ tạo thẻ khi máy chủ yêu cầu xác nhận và cấp pendingId để bảo vệ trả lời đúng lượt.
        if (m.decision !== 'PENDING' || !m.pendingId) continue;
        moi.push({ pendingId: m.pendingId, ket: m, anhMat: nguon ? catMat(nguon, m.bbox) : null });
      }

      // Khử trùng theo pendingId: cùng một người đứng trước camera sẽ rơi vào nhiều
      // khung hình liên tiếp, nhưng backend chỉ mở một lượt chờ cho mỗi lần.
      if (moi.length > 0) {
        setDangCho(cu => {
          const daCo = new Set(cu.map(p => p.pendingId));
          const them = moi.filter(m => !daCo.has(m.pendingId));
          return them.length > 0 ? [...them, ...cu] : cu;
        });
      }

      // ALLOWED cho biết lượt này đã được cấp quyền, nên có thể gỡ thẻ chờ của cùng cư dân.
      // Muốn biết thiết bị đã nhả khóa hay chưa, xem phản hồi door.state trong CuaTab.
      const daChoQua = new Set(
        mats.filter(m => m.decision === 'ALLOWED' && m.residentId).map(m => m.residentId)
      );
      if (daChoQua.size > 0) {
        setDangCho(cu => {
          const con = cu.filter(p => !p.ket.residentId || !daChoQua.has(p.ket.residentId));
          return con.length === cu.length ? cu : con;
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
            : e.detail || 'Tài khoản này không có quyền quét mặt tại cổng (cần vai trò SECURITY).'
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
  }, [chupKhung, gate, direction, themNhatKy, ghiNhoTen]);

  /* ── Vòng quét: dừng hẳn khi tắt hoặc khi rời trang ── */
  useEffect(() => {
    if (!dangQuet) return;
    let huy = false;
    let id: number | undefined;

    // Lên lịch sau khi nhịp trước kết thúc. setInterval cũ tạo các nhịp bị bỏ
    // khi request trước còn đang chờ, làm kết quả nhìn như chỉ cập nhật 1–2 lần.
    const lap = async () => {
      if (huy) return;
      await motNhip();
      if (!huy) id = window.setTimeout(lap, NHIP_MS);
    };

    void lap();
    return () => {
      huy = true;
      if (id !== undefined) window.clearTimeout(id);
    };
  }, [dangQuet, motNhip]);

  /* ── Cổng camera IP: máy chủ tự quét, nhật ký lấy từ máy chủ (gồm cả lượt mở tay) ── */
  const [nhatKyMayChu, setNhatKyMayChu] = useState<AccessEvent[]>([]);
  useEffect(() => {
    if (!camIp || !gate) { setNhatKyMayChu([]); return; }
    let huy = false;
    let id: number | undefined;
    const tai = async () => {
      try {
        const ds = await accessApi.eventsCuaCong(gate);
        if (!huy) setNhatKyMayChu(ds.slice(0, SO_DONG_NHAT_KY));
      } catch { /* lỗi mạng thoáng qua: giữ danh sách cũ, nhịp sau thử lại */ }
      if (!huy) id = window.setTimeout(tai, NHIP_NHAT_KY_MS);
    };
    void tai();
    return () => {
      huy = true;
      if (id !== undefined) window.clearTimeout(id);
    };
  }, [camIp, gate]);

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
  // [PL2 T07 - Trần Đoàn Khỏe] Bảo vệ quyết định ngay tại màn hình quét mặt.
  const chot = async (pendingId: string, allow: boolean) => {
    setDangChot(pendingId);
    setLoiChot(null);
    try {
      // Gửi mã lượt chờ cùng lựa chọn cho qua hoặc từ chối. Máy chủ đã có kết quả nhận diện của lượt này.
      const kq = await quetMatApi.confirm(pendingId, allow);
      setDangCho(cu => cu.filter(p => p.pendingId !== pendingId));
      // Ghi kết quả máy chủ vừa trả về để nhật ký phản ánh quyết định cuối cùng của lượt chờ.
      themNhatKy([kq]);
      ghiNhoTen([kq]);
      toast.success(allow ? 'Đã cho vào và ghi nhật ký.' : 'Đã từ chối và ghi nhật ký.');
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

  // Kết quả lớn của khung hình mới nhất — chỉ hiển thị, không ảnh hưởng vòng quét.
  const chinh = matChinh(khungKetQua.mats);
  const tenChinh = chinh ? (chinh.subjectName ?? (chinh.residentId ? tenDaBiet[chinh.residentId]?.ten : null) ?? null) : null;
  const canHoChinh = chinh ? (chinh.apartmentCode ?? (chinh.residentId ? tenDaBiet[chinh.residentId]?.canHo : null) ?? null) : null;
  const lapChinh = chinh ? laKhungLapChoQua(chinh) : false;

  return (
    <div className="fade-in stack-lg">
      <PageHeader
        icon={<ScanFace className="w-5 h-5" />}
        title="Quét mặt tại cổng"
        subtitle="Hướng camera vào người ra vào. Máy gửi 2 khung hình mỗi giây; lượt nào máy chưa chắc thì bảo vệ tự chốt."
        actions={
          <button
            className={`btn btn-lg ${dangQuet ? 'btn-secondary' : 'btn-primary'}`}
            onClick={doiTrangThaiQuet}
            disabled={(!!loiCamera && !dangQuet) || !quetDuoc || (chiXem && !dangQuet)}
          >
            {dangQuet ? <><Square className="w-5 h-5" /> Dừng quét</> : <><Play className="w-5 h-5" /> Bắt đầu quét</>}
          </button>
        }
      />

      {chiXem && <NgoaiCaBanner />}

      <div className="grid-main-side">
        {/* ── Cột trái: khung hình ── */}
        <Panel>
          <div className="stack">
            {/* Cổng + chiều */}
            <div className="row items-end">
              {gates.length > 0 && (
                <div className="form-group m-0">
                  <label className="form-label" htmlFor="quetmat-cong">Cổng</label>
                  <select id="quetmat-cong" className="form-input" value={congChon} onChange={e => chonCong(e.target.value)}>
                    {gates.map(g => <option key={g.id} value={g.id}>{g.ten}</option>)}
                    <option value="">Cổng khác (nhập tay)</option>
                  </select>
                </div>
              )}

              {congChon && (
                <div className={`text-sm ${quetDuoc ? 'text-secondary' : 'text-muted'}`}>
                  {camCong
                    ? <>{camIp ? 'Camera IP' : 'Webcam'}: <b>{camCong.ten}</b> · {camCong.direction === 'OUT' ? 'Ra' : 'Vào'}</>
                    : 'Cổng này chưa có camera.'}
                </div>
              )}

              {!congChon && (
                <div className="form-group m-0">
                  <label className="form-label" htmlFor="quetmat-gate">Mã cổng</label>
                  <input
                    id="quetmat-gate"
                    className="form-input"
                    placeholder="CONG_CHINH"
                    maxLength={50}
                    value={gate}
                    onChange={e => setGate(e.target.value.toUpperCase())}
                  />
                </div>
              )}

              {!congChon && (
                <div className="form-group m-0">
                  <span className="form-label" id="quetmat-chieu">Chiều</span>
                  <div className="row sec-tight nowrap" role="group" aria-labelledby="quetmat-chieu">
                    {([['IN', 'Vào', LogIn], ['OUT', 'Ra', LogOut]] as const).map(([v, nhan, Icon]) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={direction === v}
                        className={`btn ${direction === v ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setDirection(v)}
                      >
                        <Icon className="w-4 h-4" /> {nhan}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <span className={`status-dot ml-auto ${dangQuet ? 'on' : 'idle'}`}>{dangQuet ? 'Đang quét' : 'Đã dừng'}</span>
            </div>

            {/* Khung hình + lớp vẽ */}
            {!quetDuoc ? (
              <div className="camera-stage">
                <div className="camera-overlay" role="status">
                  <CameraOff className="w-10 h-10" />
                  <div>Cổng này chưa có camera.</div>
                </div>
              </div>
            ) : <div className="camera-stage">
              {camIp ? (
                <video key={`${camIp.id}-${lanVideo}`} ref={videoRef}
                  autoPlay playsInline muted aria-label="Video trực tiếp từ camera IP"
                  onCanPlay={e => { e.currentTarget.muted = true; void e.currentTarget.play().catch(() => {}); }}
                  // Luồng trực tiếp: trễ quá 1,5 giây thì phát nhanh 15% cho đuổi kịp (như AnhTrucTiep).
                  onTimeUpdate={e => {
                    const v = e.currentTarget;
                    const tre = (v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0) - v.currentTime;
                    if (tre > 1.5) v.playbackRate = 1.15;
                    else if (tre < 0.6) v.playbackRate = 1;
                  }}
                  onError={() => setLoiCamera('Không nhận được hình từ camera IP — đang thử lại...')}
                  onPlaying={() => setLoiCamera(null)}
                />
              ) : <video ref={videoRef} autoPlay playsInline muted />}
              <canvas ref={overlayRef} />
              {loiCamera && (
                <div className="camera-overlay is-error" role="alert">
                  <CameraOff className="w-10 h-10" />
                  <div>{loiCamera}</div>
                </div>
              )}
            </div>}

            {canhBao && <Alert tone="danger">{canhBao}</Alert>}

            {/* Ảnh giả: khung đang xem, lượt đang chờ chốt, hoặc nhật ký máy chủ trong 30 giây gần nhất */}
            {(khungKetQua.mats.some(m => laNguyCoAnhGia(m.reason))
              || dangCho.some(p => laNguyCoAnhGia(p.ket.reason))
              || nhatKyMayChu.some(e => laNguyCoAnhGia(e.note) && Date.now() - new Date(e.occurredAt).getTime() < 30_000))
              && <Alert tone="danger"><AlertTriangle className="w-4 h-4" /> {CANH_BAO_ANH_GIA}</Alert>}

            {/* Kết quả lớn của người đang đứng trước camera */}
            {chinh ? (
              <Verdict
                tone={lapChinh ? 'neutral' : TONE[chinh.decision]}
                icon={chinh.decision === 'DENIED' ? <XCircle aria-hidden /> : undefined}
                title={lapChinh ? NHAN_DA_CHO_QUA : NHAN[chinh.decision]}
                name={tenChinh ?? (chinh.residentId ? 'Cư dân (chưa tra được tên)' : 'Không rõ cư dân')}
                meta={[canHoChinh && `Căn hộ ${canHoChinh}`, lapChinh ? 'Vừa cho vào — không ghi lại, cửa không mở lại' : chinh.reason].filter(Boolean).join(' · ') || undefined}
                score={chinh.similarity}
              >
                {khungKetQua.mats.length > 1 && <span className="verdict-meta">Khung hình có {khungKetQua.mats.length} khuôn mặt — đang hiện người gần camera nhất.</span>}
              </Verdict>
            ) : dangQuet && !canhBao ? (
              <Verdict tone="neutral" compact icon={<UserX aria-hidden />} title="Chưa thấy khuôn mặt" meta="Đứng thẳng, nhìn vào camera." />
            ) : null}

            {/* Chú giải màu */}
            <div className="sec-legend">
              {(Object.keys(MAU) as FaceDecision[]).map(d => (
                <span key={d}><span className="sec-legend-swatch" style={{ background: MAU[d] }} />{NHAN[d]}</span>
              ))}
              <span className="ml-auto tabular">
                Lượt gần đây: {demTheoQuyetDinh('ALLOWED')} cho qua · {demTheoQuyetDinh('PENDING')} chờ chốt · {demTheoQuyetDinh('DENIED')} từ chối
              </span>
            </div>
          </div>
        </Panel>

        {/* ── Cột phải: chờ chốt + nhật ký ── */}
        <div className="stack-lg">
          {/* Nút mở cửa tay: mỗi cửa một nút, bấm là mở */}
          <BangMoCua doorId={congChon ? (doorCong?.id ?? null) : undefined} chiXem={chiXem} />

          {/* Đang chờ bảo vệ chốt */}
          <Panel
            flush
            className={dangCho.length > 0 ? 'is-urgent' : ''}
            title="Đang chờ bảo vệ chốt"
            icon={<Clock className="w-4 h-4 text-warning" />}
            actions={<Badge tone={dangCho.length > 0 ? 'warning' : 'neutral'}>{dangCho.length}</Badge>}
          >
            {loiChot && <div className="panel-note"><Alert tone="danger">{loiChot}</Alert></div>}

            {dangCho.length === 0 ? (
              <EmptyState icon={<CheckCircle2 className="w-5 h-5" />} title="Không có lượt cần chốt" description="Lượt nào máy chưa đủ chắc chắn sẽ hiện ở đây kèm ảnh khuôn mặt." />
            ) : (
              // Thẻ cao hơn hẳn từ khi có ảnh mặt: giữ 300px thì không thấy trọn một thẻ.
              <div className="scroll-list padded stack">
                {dangCho.map(p => {
                  // Tên của chính lượt này; thiếu thì lấy tên đã tra được lần trước
                  // của cùng cư dân — backend fail-soft nên lần này có thể trả null.
                  const daNho = p.ket.residentId ? tenDaBiet[p.ket.residentId] : undefined;
                  const ten = p.ket.subjectName ?? daNho?.ten ?? null;
                  const canHo = p.ket.apartmentCode ?? daNho?.canHo ?? null;
                  const daChuyenDi = (p.ket.residentStatus ?? daNho?.trangThai ?? null) === 'MOVED_OUT';
                  const dangXuLy = dangChot === p.pendingId;
                  return (
                    <Verdict
                      key={p.pendingId}
                      compact
                      tone={daChuyenDi ? 'deny' : 'pending'}
                      // Khung dọc + contain: mặt cao hơn rộng, để `cover` trong ô
                      // vuông thì đúng phần biên vừa nới ra lại bị cắt mất.
                      icon={p.anhMat
                        ? <img src={p.anhMat} alt="Khuôn mặt máy vừa bắt được" className="face-crop" />
                        : <div className="face-crop is-empty"><ScanFace />Không giữ được ảnh</div>}
                      title={daChuyenDi ? <><AlertTriangle className="w-4 h-4" /> ĐÃ CHUYỂN ĐI</> : 'CHỜ CHỐT'}
                      name={<span title={p.ket.residentId ?? undefined} className={ten ? undefined : 'mono'}>{ten ?? (p.ket.residentId ? p.ket.residentId.slice(0, 8) : 'Không rõ cư dân')}</span>}
                      meta={canHo ? `Căn hộ ${canHo}` : undefined}
                      score={p.ket.similarity}
                      actions={<>
                        <button className="btn btn-success btn-lg" disabled={dangXuLy || chiXem} onClick={() => void chot(p.pendingId, true)}>
                          {dangXuLy ? <Loader2 className="w-5 h-5 spin" /> : <Check className="w-5 h-5" />} Cho vào
                        </button>
                        <button className="btn btn-danger btn-lg" disabled={dangXuLy || chiXem} onClick={() => void chot(p.pendingId, false)}>
                          <Ban className="w-5 h-5" /> Từ chối
                        </button>
                      </>}
                    >
                      {!ten && (
                        <span className="verdict-meta">
                          {p.ket.residentId ? 'Chưa tra được tên — đối chiếu bằng ảnh bên cạnh.' : 'Máy chưa khớp được với cư dân nào.'}
                        </span>
                      )}
                      {p.ket.reason && <span className="verdict-meta">{p.ket.reason}</span>}
                    </Verdict>
                  );
                })}
              </div>
            )}
          </Panel>

          {/* Nhật ký */}
          <Panel flush title="Nhật ký lượt quét" icon={<History className="w-4 h-4 text-muted" />}>
            {camIp ? (
              nhatKyMayChu.length === 0 ? (
                <EmptyState icon={<History className="w-5 h-5" />} title="Chưa có lượt nào ở cổng này" description="Lượt quét mặt và lượt mở tay của cổng sẽ hiện ở đây." />
              ) : (
                <div className="scroll-list short">
                  {nhatKyMayChu.map(e => {
                    const moTay = e.accessMethod === 'MANUAL_OPEN';
                    const choQua = e.decision === 'ALLOWED';
                    return (
                      <div key={e.id} className="log-row">
                        {choQua ? <CheckCircle2 className="w-4 h-4 text-success" /> : <XCircle className="w-4 h-4 text-danger" />}
                        <span className="text-muted tabular">{new Date(e.occurredAt).toLocaleTimeString('vi-VN')}</span>
                        <span className={`font-bold nowrap ${choQua ? 'text-success' : 'text-danger'}`}>{moTay ? 'MỞ TAY' : laNguyCoAnhGia(e.note) ? 'ẢNH GIẢ?' : NHAN[e.decision]}</span>
                        <span title={e.note ?? undefined} className="truncate text-secondary">
                          {moTay ? (e.note || 'Bảo vệ mở tay') : e.decision === 'DENIED' && e.identifier === 'UNKNOWN' ? 'Không rõ' : e.subjectName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )
            ) : nhatKy.length === 0 ? (
              <EmptyState icon={<History className="w-5 h-5" />} title="Chưa có lượt quét nào" description="Bấm Bắt đầu quét; mỗi lượt đi qua được ghi một dòng." />
            ) : (
              <div className="scroll-list short">
                {nhatKy.map(n => {
                  // Backend không tra tên cho ALLOWED/DENIED, nên tên chỉ có khi một
                  // lượt PENDING trước đó của cùng người đã tra được.
                  const ten = n.residentId ? tenDaBiet[n.residentId]?.ten ?? null : null;
                  return (
                  <div key={n.stt} className="log-row">
                    {n.decision === 'ALLOWED' && <CheckCircle2 className="w-4 h-4 text-success" />}
                    {n.decision === 'PENDING' && <Clock className="w-4 h-4 text-warning" />}
                    {n.decision === 'DENIED' && <XCircle className="w-4 h-4 text-danger" />}
                    <span className="text-muted tabular">{n.gio}</span>
                    <span className={`font-bold nowrap ${n.decision === 'ALLOWED' ? 'text-success' : n.decision === 'PENDING' ? 'text-warning' : 'text-danger'}`}>{NHAN[n.decision]}</span>
                    <span title={n.residentId ?? undefined} className={`truncate text-secondary ${ten ? '' : 'mono'}`}>
                      {ten ?? (n.residentId ? n.residentId.slice(0, 8) : 'Không rõ')}
                    </span>
                    <span className="ml-auto text-muted tabular">{(n.similarity * 100).toFixed(0)}%</span>
                  </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <div className="row sec-tight nowrap items-start text-xs text-muted">
            <ScanFace className="w-4 h-4" />
            <span>Đứng trước camera bao lâu cũng chỉ vào sổ <strong>một dòng</strong> — máy chủ tính theo lượt đi qua, không theo khung hình. Rời khỏi camera một lúc rồi quay lại mới tính lượt mới. Riêng trường hợp bị từ chối rồi sau đó được cho qua thì ghi cả hai, vì đó là hai việc khác nhau.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
