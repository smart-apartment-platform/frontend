import { useState, useEffect, useRef, useMemo } from 'react';
import {
  ScanFace, Video, VideoOff, Camera, Trash2, RefreshCw,
  CheckCircle2, XCircle, AlertTriangle, Gauge, Sun,
  ArrowLeft, ArrowRight, UserRound,
  type LucideIcon,
} from 'lucide-react';
import { ApiError } from '../api/client';
import {
  facesApiFor,
  FaceEnrollError,
  ANH_TOI_THIEU,
  ANH_TOI_DA,
  NGUONG_DO_SANG,
  NGUONG_YAW_GIUA_MIN,
  NGUONG_YAW_GIUA_MAX,
  NGUONG_YAW_TRAI,
  NGUONG_YAW_PHAI,
  type FaceEnrollResult,
  type FaceRejected,
  type GocMat,
} from '../api/faces';

/** Ba góc luồng hướng dẫn bắt buộc phải có — KHÁC `GocMat` vì `CHUA_DU` không bao giờ được nhận. */
type GocCanChup = 'GIUA' | 'TRAI' | 'PHAI';

interface Buoc {
  goc: GocCanChup;
  nhan: string;
  huongDan: string;
  Icon: LucideIcon;
}

/** Thứ tự chụp: nhìn thẳng trước cho dễ, rồi mới quay trái/phải. */
const CAC_BUOC: Buoc[] = [
  { goc: 'GIUA', nhan: 'Nhìn thẳng', huongDan: 'Nhìn thẳng vào camera, giữ khuôn mặt ở giữa khung hình.', Icon: UserRound },
  { goc: 'TRAI', nhan: 'Quay sang TRÁI', huongDan: 'Giữ nguyên người, quay đầu sang bên TRÁI của bạn.', Icon: ArrowLeft },
  { goc: 'PHAI', nhan: 'Quay sang PHẢI', huongDan: 'Giữ nguyên người, quay đầu sang bên PHẢI của bạn.', Icon: ArrowRight },
];

/** Nhịp đo độ sáng. Đủ nhanh để thấy tức thì, đủ thưa để không đốt CPU. */
const CHU_KY_DO_SANG_MS = 250;
/**
 * Chỉ đo VÙNG GIỮA khung hình (50% chiều rộng × 50% chiều cao).
 *
 * Nền trắng sáng sau lưng kéo trung bình toàn ảnh lên cao trong khi mặt vẫn tối —
 * đo cả khung sẽ báo "đủ sáng" cho đúng những tấm backend loại vì quá tối.
 */
const TY_LE_VUNG_DO_SANG = 0.5;
/** Canvas đo cố tình bé: 64×48 điểm ảnh là quá đủ cho một con số trung bình, mà rất rẻ. */
const RONG_CANVAS_DO = 64;
const CAO_CANVAS_DO = 48;

/** Một tấm ảnh vừa chụp, còn nằm trong trình duyệt — chưa gửi lên máy chủ. */
interface AnhChup {
  id: number;
  /** Bước nào sinh ra tấm này. Mỗi góc giữ đúng một ảnh, chụp lại là thay tấm cũ. */
  goc: GocCanChup;
  blob: Blob;
  /** Object URL cho thumbnail. PHẢI revoke khi xóa ảnh và khi rời trang, nếu không rò bộ nhớ. */
  url: string;
  /** Số yaw thô lúc ảnh được nhận — giữ lại để còn hiệu chỉnh ngưỡng góc. */
  yaw: number | null;
}

/** Kết quả soi thử tấm ảnh vừa chụp cho bước đang làm. */
interface PhanHoiChup {
  goc: GocCanChup;
  dat: boolean;
  thongBao: string;
  yaw: number | null;
  angle: GocMat | null;
  brightness: number | null;
  quality: number | null;
}

/**
 * Đăng ký khuôn mặt cho cư dân bằng webcam của máy.
 *
 * Luồng: xem trạng thái đã đăng ký → bật webcam → chụp có hướng dẫn ba góc
 * (thẳng → trái → phải), mỗi tấm soi thử qua `/faces/check` trước khi nhận →
 * gửi lên residence-service (nó chuyển tiếp sang ai-service để trích đặc trưng).
 *
 * Camera là tài nguyên độc quyền của máy: mọi đường thoát (tắt xem trước, rời trang,
 * lỗi giữa chừng) đều phải stop() từng track, nếu không đèn webcam sáng mãi.
 */
export function DangKyKhuonMat({ memberId }: { memberId?: string } = {}) {
  // Không có memberId → khuôn mặt của chính mình (/me) như cũ.
  const api = useMemo(() => facesApiFor(memberId), [memberId]);
  // Chủ hộ đăng ký thay thành viên: phải xác nhận đã được người đó đồng ý.
  const [daDongY, setDaDongY] = useState(false);
  // --- Trạng thái đã đăng ký (GET) ---
  const [trangThai, setTrangThai] = useState<FaceEnrollResult | null>(null);
  const [dangTai, setDangTai] = useState(true);
  const [loiTai, setLoiTai] = useState('');

  // --- Webcam ---
  const [moCamera, setMoCamera] = useState(false);
  const [loiCamera, setLoiCamera] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // --- Độ sáng đo ngay trong trình duyệt (null = chưa đo được khung nào) ---
  const [doSang, setDoSang] = useState<number | null>(null);

  // --- Luồng chụp có hướng dẫn ---
  const [buocHienTai, setBuocHienTai] = useState(0);
  const [dangKiemTra, setDangKiemTra] = useState(false);
  const [phanHoi, setPhanHoi] = useState<PhanHoiChup | null>(null);

  // --- Ảnh đã chụp ---
  const [anhDaChup, setAnhDaChup] = useState<AnhChup[]>([]);
  const demId = useRef(0);

  // --- Gửi đăng ký (POST) ---
  const [dangGui, setDangGui] = useState(false);
  const [loiGui, setLoiGui] = useState('');
  const [ketQuaGui, setKetQuaGui] = useState<FaceEnrollResult | null>(null);
  const [anhBiLoai, setAnhBiLoai] = useState<FaceRejected[]>([]);
  /**
   * Thu gọn sau khi đăng ký xong: tắt camera và giấu toàn bộ phần chụp.
   * Đăng ký xong là hết việc — để camera chạy tiếp thì đèn webcam sáng mãi và
   * màn hình còn nguyên ba bước rỗng trông như chưa làm gì.
   */
  const [daThuGon, setDaThuGon] = useState(false);

  // --- Xóa đăng ký (DELETE) ---
  const [hoiXoa, setHoiXoa] = useState(false);
  const [dangXoa, setDangXoa] = useState(false);
  const [loiXoa, setLoiXoa] = useState('');
  const [thongBaoXoa, setThongBaoXoa] = useState('');

  // Tải trạng thái hiện tại khi vào mục
  useEffect(() => {
    let huy = false;
    api.getMine()
      .then(kq => { if (!huy) setTrangThai(kq); })
      .catch((err: unknown) => {
        if (!huy) setLoiTai(err instanceof ApiError ? err.detail : 'Không tải được trạng thái khuôn mặt.');
      })
      .finally(() => { if (!huy) setDangTai(false); });
    return () => { huy = true; };
  }, [api]);

  // Bật/tắt webcam + vòng đo độ sáng. Cleanup chạy cả khi tắt xem trước lẫn khi component
  // bị gỡ bỏ (chuyển tab, rời trang) — đó là chỗ duy nhất tắt được camera chắc chắn,
  // nên cũng là chỗ duy nhất dừng được vòng đo chắc chắn.
  useEffect(() => {
    if (!moCamera) return;

    // Giữ sẵn phần tử <video> ngay từ đầu: lúc cleanup chạy, ref có thể đã bị React gỡ.
    const video = videoRef.current;
    let stream: MediaStream | null = null;
    let huy = false;

    // Canvas đo nằm ngoài DOM: không ai nhìn thấy nó, và không đụng vào canvas chụp ảnh
    // (canvas chụp bị đổi kích thước theo video mỗi lần bấm chụp).
    const canvasDo = document.createElement('canvas');
    canvasDo.width = RONG_CANVAS_DO;
    canvasDo.height = CAO_CANVAS_DO;
    const ctxDo = canvasDo.getContext('2d', { willReadFrequently: true });

    const dongHoDoSang = setInterval(() => {
      if (!video || !ctxDo || !video.videoWidth) return;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const rong = vw * TY_LE_VUNG_DO_SANG;
      const cao = vh * TY_LE_VUNG_DO_SANG;
      // Cắt đúng ô giữa khung hình rồi thu nhỏ về canvas 64×48.
      ctxDo.drawImage(video, (vw - rong) / 2, (vh - cao) / 2, rong, cao, 0, 0, RONG_CANVAS_DO, CAO_CANVAS_DO);
      const { data } = ctxDo.getImageData(0, 0, RONG_CANVAS_DO, CAO_CANVAS_DO);
      let tong = 0;
      for (let i = 0; i < data.length; i += 4) {
        tong += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      setDoSang(tong / (data.length / 4) / 255);
    }, CHU_KY_DO_SANG_MS);

    (async () => {
      // Trình duyệt chỉ cấp getUserMedia cho localhost hoặc HTTPS; ngoài đó
      // `navigator.mediaDevices` không tồn tại, đọc thẳng sẽ ném TypeError.
      if (!navigator.mediaDevices?.getUserMedia) {
        setLoiCamera('Trình duyệt không cho dùng camera ở địa chỉ này. Hãy mở trang qua localhost hoặc HTTPS.');
        setMoCamera(false);
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: true });
        // Người dùng có thể đã tắt xem trước trong lúc chờ cấp quyền: dọn ngay,
        // đừng để một stream mồ côi không ai stop().
        if (huy) {
          s.getTracks().forEach(t => t.stop());
          return;
        }
        stream = s;
        if (video) video.srcObject = s;
      } catch (err) {
        setLoiCamera(moTaLoiCamera(err));
        setMoCamera(false);
      }
    })();

    return () => {
      huy = true;
      clearInterval(dongHoDoSang);
      stream?.getTracks().forEach(t => t.stop());
      if (video) video.srcObject = null;
      setDoSang(null);
    };
  }, [moCamera]);

  // Giữ bản sao danh sách ảnh trong ref để cleanup lúc unmount revoke được URL mới nhất
  // (effect unmount chỉ chạy một lần nên không đọc được state qua closure).
  const anhRef = useRef<AnhChup[]>([]);
  useEffect(() => { anhRef.current = anhDaChup; }, [anhDaChup]);
  useEffect(() => () => { anhRef.current.forEach(a => URL.revokeObjectURL(a.url)); }, []);

  const doiLoi = (err: unknown) =>
    err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.';

  /** Kết quả lần gửi trước hết đúng ngay khi danh sách ảnh đổi — chỉ số `rejected` lệch theo. */
  const xoaKetQuaCu = () => {
    setKetQuaGui(null);
    setLoiGui('');
    setAnhBiLoai([]);
    setThongBaoXoa('');
  };

  // Ảnh xếp ĐÚNG THỨ TỰ BƯỚC: chỉ số `rejected[].index` của backend nhờ đó trỏ đúng bước nào hỏng.
  const anhTheoBuoc = CAC_BUOC.map(b => anhDaChup.find(a => a.goc === b.goc) ?? null);
  const anhTheoThuTu = anhTheoBuoc.filter((a): a is AnhChup => a !== null);
  const soAnh = anhTheoThuTu.length;
  // Yaw chính diện CỦA CHÍNH người này, đo được sau khi bước "nhìn thẳng" đạt. Ảnh thật cho
  // thấy chính diện ra 0.4901 chứ không phải 0.5000 — mỗi người lệch một kiểu, nên hai bước
  // sau hiện thêm độ lệch tương đối để còn hiệu chỉnh ngưỡng. CHỈ để xem, không dùng để quyết.
  const yawChinhDien = anhDaChup.find(a => a.goc === 'GIUA')?.yaw ?? null;

  const quaToi = doSang !== null && doSang < NGUONG_DO_SANG;

  /** Soi thử tấm vừa chụp; chỉ nhận khi ảnh dùng được VÀ đúng góc bước đang hướng dẫn. */
  const kiemTraRoiNhan = async (blob: Blob, goc: GocCanChup) => {
    try {
      const kq = await api.check(blob);
      const so = { yaw: kq.yaw, angle: kq.angle, brightness: kq.brightness, quality: kq.quality };

      // `ok` chỉ nói về chất lượng ảnh, không nói gì về góc — đó là việc của giao diện.
      if (!kq.ok) {
        setPhanHoi({ goc, dat: false, thongBao: kq.reason ?? 'Ảnh không dùng được. Hãy chụp lại.', ...so });
        return;
      }
      if (kq.angle !== goc) {
        setPhanHoi({ goc, dat: false, thongBao: goiYGoc(goc, kq.angle), ...so });
        return;
      }

      // Nhận: thay luôn tấm cũ của đúng góc này (trường hợp chụp lại một bước đã xong).
      const url = URL.createObjectURL(blob);
      const cu = anhRef.current.find(a => a.goc === goc);
      if (cu) URL.revokeObjectURL(cu.url);
      const id = demId.current++;
      setAnhDaChup(ds => [...ds.filter(a => a.goc !== goc), { id, goc, blob, url, yaw: kq.yaw }]);
      setPhanHoi({ goc, dat: true, thongBao: 'Đã nhận ảnh của bước này.', ...so });
      xoaKetQuaCu();

      // Nhảy tới bước còn thiếu đầu tiên; nếu đủ cả ba thì ở nguyên để người dùng tự chọn.
      const daCo = new Set<GocCanChup>(anhRef.current.map(a => a.goc));
      daCo.add(goc);
      const tiep = CAC_BUOC.findIndex(b => !daCo.has(b.goc));
      if (tiep >= 0) setBuocHienTai(tiep);
    } catch (err) {
      setPhanHoi({ goc, dat: false, thongBao: doiLoi(err), yaw: null, angle: null, brightness: null, quality: null });
    } finally {
      setDangKiemTra(false);
    }
  };

  const chupAnh = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    // Đang chờ /check thì không cho chụp tiếp — hai request chồng nhau sẽ trả về lộn xộn.
    if (dangKiemTra) return;
    if (quaToi) return;
    // videoWidth chỉ khác 0 khi khung hình đầu tiên đã về — bấm quá sớm sẽ ra ảnh đen.
    if (!video.videoWidth) {
      setLoiCamera('Camera chưa sẵn sàng. Đợi khung hình hiện lên rồi bấm chụp.');
      return;
    }
    setLoiCamera('');

    const goc = CAC_BUOC[buocHienTai].goc;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    setDangKiemTra(true);
    setPhanHoi(null);
    canvas.toBlob(blob => {
      if (!blob) {
        setDangKiemTra(false);
        return;
      }
      void kiemTraRoiNhan(blob, goc);
    }, 'image/jpeg', 0.92);
  };

  const chonBuoc = (i: number) => {
    setBuocHienTai(i);
    setPhanHoi(null);
    setLoiCamera('');
  };

  const xoaAnh = (id: number) => {
    const anh = anhDaChup.find(a => a.id === id);
    if (anh) URL.revokeObjectURL(anh.url);
    setAnhDaChup(ds => ds.filter(a => a.id !== id));
    if (anh) chonBuoc(CAC_BUOC.findIndex(b => b.goc === anh.goc));
    xoaKetQuaCu();
  };

  const guiDangKy = async () => {
    setDangGui(true);
    setLoiGui('');
    setKetQuaGui(null);
    setAnhBiLoai([]);
    setThongBaoXoa('');
    try {
      const kq = await api.enroll(anhTheoThuTu.map(a => a.blob));
      setKetQuaGui(kq);
      setTrangThai(kq);
      setAnhBiLoai(kq.rejected);
      // Đăng ký đã lưu xong, ảnh tạm hết việc — dọn luôn cho khỏi gửi lại nhầm.
      anhDaChup.forEach(a => URL.revokeObjectURL(a.url));
      setAnhDaChup([]);
      setPhanHoi(null);
      setBuocHienTai(0);
      // Tắt camera trước khi thu gọn: effect camera dọn theo `moCamera`, nên đặt
      // false ở đây là stream được stop và đèn webcam tắt.
      setMoCamera(false);
      setDaThuGon(true);
    } catch (err) {
      setLoiGui(doiLoi(err));
      // Giữ nguyên ảnh: 422 KHÔNG đụng đến đăng ký cũ, và người dùng cần chụp lại đúng
      // mấy góc bị loại chứ không phải làm lại từ đầu.
      if (err instanceof FaceEnrollError) setAnhBiLoai(err.rejected);
    } finally {
      setDangGui(false);
    }
  };

  /** Mở lại phần chụp sau khi đã thu gọn. Camera vẫn tắt, người dùng tự bật lại. */
  const moLaiChup = () => {
    setDaThuGon(false);
    setKetQuaGui(null);
    setAnhBiLoai([]);
    setLoiGui('');
  };

  const xoaDangKy = async () => {
    setDangXoa(true);
    setLoiXoa('');
    try {
      const { deleted } = await api.remove();
      setTrangThai({ enrolled: 0, rejected: [], qualityAvg: 0, enrolledAt: null });
      setKetQuaGui(null);
      setHoiXoa(false);
      setThongBaoXoa(`Đã xóa ${deleted} ảnh khuôn mặt khỏi hệ thống.`);
    } catch (err) {
      setLoiXoa(doiLoi(err));
    } finally {
      setDangXoa(false);
    }
  };

  const duBaGoc = soAnh === CAC_BUOC.length;
  const daDangKy = (trangThai?.enrolled ?? 0) > 0;
  const lyDoLoai = new Map(anhBiLoai.map(r => [r.index, r.reason]));
  const buoc = CAC_BUOC[buocHienTai];
  const IconBuoc = buoc.Icon;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
      {/* ---------------------------------------------------------------- */}
      {/* Trạng thái đăng ký hiện tại                                       */}
      {/* ---------------------------------------------------------------- */}
      <div className="solid-panel" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ScanFace className="w-4 h-4" /> Trạng thái đăng ký
        </h3>

        {dangTai && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--text-muted)' }}>
            <RefreshCw className="w-5 h-5 spin" /> Đang tải trạng thái…
          </div>
        )}

        {loiTai && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem', fontSize: '0.85rem' }}>
            <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} /> {loiTai}
          </div>
        )}

        {!dangTai && !loiTai && trangThai && (
          <>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.6rem 1rem', borderRadius: 'var(--radius-md)',
              background: daDangKy ? 'rgba(22, 163, 74, 0.1)' : 'rgba(234, 88, 12, 0.1)',
              color: daDangKy ? '#16a34a' : '#ea580c',
              fontWeight: 600, fontSize: '0.9rem',
            }}>
              {daDangKy ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
              {daDangKy ? `Đã đăng ký ${trangThai.enrolled} ảnh` : 'Chưa đăng ký khuôn mặt'}
            </div>

            <div style={{ marginTop: '1.25rem', display: 'grid', gap: '0.75rem' }}>
              {daDangKy && trangThai.enrolledAt && (
                <ThongTin label="Đăng ký lúc" value={new Date(trangThai.enrolledAt).toLocaleString('vi-VN')} />
              )}
              {/* Chủ ý KHÔNG hiện qualityAvg ở đây: backend không lưu điểm chất lượng nên
                  GET luôn trả 0.0, hiện ra người dùng sẽ tưởng ảnh của mình tệ. */}
              {!daDangKy && (
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  Đăng ký khuôn mặt để mở cửa bằng camera thay cho thẻ. Dùng webcam bên cạnh
                  để chụp {ANH_TOI_THIEU}–{ANH_TOI_DA} ảnh.
                </p>
              )}
            </div>

            {thongBaoXoa && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1.25rem', background: 'var(--success-light)', color: 'var(--success-color)', border: '1px solid var(--success-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem', fontSize: '0.85rem' }}>
                <CheckCircle2 className="w-4 h-4" style={{ flexShrink: 0 }} /> {thongBaoXoa}
              </div>
            )}

            {loiXoa && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1.25rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem', fontSize: '0.85rem' }}>
                <XCircle className="w-4 h-4" style={{ flexShrink: 0 }} /> {loiXoa}
              </div>
            )}

            {daDangKy && !hoiXoa && (
              <button
                id="btn-xoa-khuon-mat"
                className="btn btn-secondary"
                style={{ marginTop: '1.25rem', color: 'var(--danger-color)', borderColor: 'var(--danger-light)', background: 'var(--danger-light)' }}
                onClick={() => { setHoiXoa(true); setLoiXoa(''); setThongBaoXoa(''); }}
              >
                <Trash2 className="w-4 h-4" /> Xóa đăng ký khuôn mặt
              </button>
            )}

            {hoiXoa && (
              <div className="fade-in" style={{ marginTop: '1.25rem', border: '1px solid var(--danger-color)', background: 'var(--danger-light)', borderRadius: 'var(--radius-md)', padding: '1rem' }}>
                <p style={{ margin: '0 0 0.75rem', fontSize: '0.85rem', color: 'var(--danger-color)', lineHeight: 1.6 }}>
                  Xóa toàn bộ {trangThai.enrolled} ảnh đã đăng ký? Sau khi xóa bạn không mở
                  được cửa bằng khuôn mặt cho tới khi đăng ký lại.
                </p>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setHoiXoa(false)} disabled={dangXoa}>
                    Hủy bỏ
                  </button>
                  <button
                    id="btn-xac-nhan-xoa-khuon-mat"
                    className="btn btn-secondary"
                    style={{ flex: 1, color: 'var(--danger-color)', borderColor: 'var(--danger-color)' }}
                    onClick={xoaDangKy}
                    disabled={dangXoa}
                  >
                    {dangXoa ? <><RefreshCw className="w-4 h-4 spin" /> Đang xóa…</> : <><Trash2 className="w-4 h-4" /> Xóa hẳn</>}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Chụp ảnh bằng webcam — ba bước có hướng dẫn                       */}
      {/* ---------------------------------------------------------------- */}
      <div className="solid-panel" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Camera className="w-4 h-4" /> Chụp ảnh khuôn mặt
        </h3>

        {!daThuGon && (<>
        <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
          Làm lần lượt <strong style={{ color: 'var(--text-secondary)' }}>{CAC_BUOC.length} bước</strong>: nhìn thẳng,
          quay trái, quay phải — mỗi bước một ảnh, đúng {ANH_TOI_THIEU} ảnh tối thiểu hệ thống cần
          (hệ thống nhận tối đa {ANH_TOI_DA}). Mỗi tấm được máy chủ soi thử ngay, chỉ ảnh đạt mới
          được nhận. Hãy đứng nơi đủ sáng và chỉ có một mình bạn trong khung hình.
        </p>

        {/* Khung xem trước */}
        <div style={{
          position: 'relative',
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
          background: '#0f172a',
          aspectRatio: '4 / 3',
          display: 'grid',
          placeItems: 'center',
          marginBottom: '1rem',
        }}>
          {moCamera ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              {/* Nhắc việc đang phải làm, ngay trên khung hình cho khỏi phải nhìn đi chỗ khác */}
              <div style={{
                position: 'absolute', top: 10, left: 10, right: 10,
                display: 'flex', alignItems: 'center', gap: '0.6rem',
                background: 'rgba(0,0,0,0.6)', color: '#fff',
                padding: '0.55rem 0.8rem', borderRadius: 'var(--radius-md)',
              }}>
                <IconBuoc className="w-6 h-6" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '1.05rem', fontWeight: 700, lineHeight: 1.25 }}>
                  Bước {buocHienTai + 1}/{CAC_BUOC.length} — {buoc.nhan}
                </span>
              </div>
              {/* Vùng đo độ sáng: đúng 50% chính giữa, vẽ ra cho người dùng biết phải đưa mặt vào đâu */}
              <div style={{
                position: 'absolute',
                left: `${(1 - TY_LE_VUNG_DO_SANG) * 50}%`,
                top: `${(1 - TY_LE_VUNG_DO_SANG) * 50}%`,
                width: `${TY_LE_VUNG_DO_SANG * 100}%`,
                height: `${TY_LE_VUNG_DO_SANG * 100}%`,
                border: `2px dashed ${quaToi ? 'var(--danger-color)' : 'rgba(255,255,255,0.45)'}`,
                borderRadius: 'var(--radius-lg)',
                pointerEvents: 'none',
              }} />
            </>
          ) : (
            <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.6)', padding: '1rem' }}>
              <VideoOff className="w-10 h-10" style={{ margin: '0 auto 0.75rem' }} />
              <p style={{ margin: 0, fontSize: '0.875rem' }}>Camera đang tắt</p>
            </div>
          )}
        </div>

        {/* Canvas chỉ dùng để lấy khung hình, không cho người dùng thấy */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {/* Hướng dẫn chữ to của bước đang làm */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.75rem',
          border: '1px solid var(--primary-color)', background: 'var(--primary-light)',
          borderRadius: 'var(--radius-md)', padding: '0.85rem', marginBottom: '1rem',
        }}>
          <IconBuoc className="w-8 h-8" style={{ flexShrink: 0, color: 'var(--primary-color)' }} />
          <div>
            <p style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {buoc.nhan}
            </p>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {buoc.huongDan}
            </p>
          </div>
        </div>

        {/* Độ sáng đo tại chỗ — hiện TRƯỚC khi bấm chụp, không phải sau khi gửi */}
        {moCamera && (
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.8rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-secondary)' }}>
                <Sun className="w-4 h-4" /> Độ sáng vùng giữa khung hình
              </span>
              <span style={{ fontWeight: 600, color: quaToi ? 'var(--danger-color)' : 'var(--success-color)' }}>
                {doSang === null ? '—' : doSang.toFixed(2)} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>/ ngưỡng {NGUONG_DO_SANG}</span>
              </span>
            </div>
            <div style={{ position: 'relative', height: 8, borderRadius: 'var(--radius-full)', background: 'var(--input-bg)', overflow: 'hidden' }}>
              <div style={{
                width: `${Math.min(100, (doSang ?? 0) * 100)}%`, height: '100%',
                background: quaToi ? 'var(--danger-color)' : 'var(--success-color)',
                transition: 'width 0.2s linear',
              }} />
              {/* Vạch ngưỡng: nhìn là biết còn thiếu bao nhiêu */}
              <div style={{ position: 'absolute', left: `${NGUONG_DO_SANG * 100}%`, top: 0, bottom: 0, width: 2, background: 'var(--text-secondary)' }} />
            </div>
            {quaToi && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.6rem', background: 'var(--warning-light)', color: 'var(--warning-color)', border: '1px solid var(--warning-color)', borderRadius: 'var(--radius-md)', padding: '0.7rem', fontSize: '0.85rem', lineHeight: 1.5 }}>
                <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} /> Quá tối — bật thêm đèn hoặc quay về phía nguồn sáng.
              </div>
            )}
          </div>
        )}

        {loiCamera && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
            <XCircle className="w-4 h-4" style={{ flexShrink: 0 }} /> {loiCamera}
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
          <button
            id="btn-bat-camera"
            className="btn btn-secondary"
            style={{ flex: 1 }}
            onClick={() => { setLoiCamera(''); setMoCamera(m => !m); }}
          >
            {moCamera ? <><VideoOff className="w-4 h-4" /> Tắt camera</> : <><Video className="w-4 h-4" /> Bật camera</>}
          </button>
          <button
            id="btn-chup-anh"
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={chupAnh}
            disabled={!moCamera || dangKiemTra || quaToi}
          >
            {dangKiemTra
              ? <><RefreshCw className="w-4 h-4 spin" /> Đang kiểm tra…</>
              : <><Camera className="w-4 h-4" /> Chụp bước {buocHienTai + 1}</>}
          </button>
        </div>

        {/* Kết quả soi thử tấm vừa chụp */}
        {phanHoi && (
          <div
            className="fade-in"
            style={{
              borderRadius: 'var(--radius-md)', padding: '0.75rem', marginBottom: '1rem', fontSize: '0.85rem',
              background: phanHoi.dat ? 'var(--success-light)' : 'var(--danger-light)',
              color: phanHoi.dat ? 'var(--success-color)' : 'var(--danger-color)',
              border: `1px solid ${phanHoi.dat ? 'var(--success-color)' : 'var(--danger-color)'}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', lineHeight: 1.5 }}>
              {phanHoi.dat
                ? <CheckCircle2 className="w-4 h-4" style={{ flexShrink: 0 }} />
                : <XCircle className="w-4 h-4" style={{ flexShrink: 0 }} />}
              {phanHoi.thongBao}
            </div>
            {/* Còn cách mốc bao xa: người dùng nhìn số nhích dần là biết phải quay thêm bao nhiêu */}
            {!phanHoi.dat && laSo(phanHoi.yaw) && (
              <p style={{ margin: '0.45rem 0 0', fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                {moTaKhoangCachYaw(phanHoi.goc, phanHoi.yaw, yawChinhDien)}
              </p>
            )}
            {/* Số thô để hiệu chỉnh ngưỡng góc — ngưỡng hiện còn là tạm, đừng ẩn đi */}
            <p style={{ margin: '0.45rem 0 0', fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
              yaw {soTho(phanHoi.yaw)} · angle {phanHoi.angle ?? '—'} · brightness {soTho(phanHoi.brightness)} · quality {soTho(phanHoi.quality)}
            </p>
          </div>
        )}

        {/* Ba bước: bấm vào bước bất kỳ để chụp lại bước đó */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
            Đã đạt: {soAnh}/{CAC_BUOC.length} góc
          </span>
          {!duBaGoc && (
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              còn thiếu {CAC_BUOC.length - soAnh} góc
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gap: '0.6rem', marginBottom: '1rem' }}>
          {CAC_BUOC.map((b, i) => {
            const anh = anhTheoBuoc[i];
            const dangLam = i === buocHienTai;
            const lyDo = anh ? lyDoLoai.get(anhTheoThuTu.indexOf(anh)) : undefined;
            const IconGoc = b.Icon;
            return (
              <div key={b.goc} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => chonBuoc(i)}
                  style={{
                    width: '100%', justifyContent: 'flex-start', gap: '0.75rem',
                    padding: '0.6rem 0.75rem', textAlign: 'left',
                    border: `1px solid ${lyDo ? 'var(--danger-color)' : dangLam ? 'var(--primary-color)' : 'var(--surface-border)'}`,
                    background: dangLam ? 'var(--primary-light)' : 'transparent',
                    borderRadius: 'var(--radius-md)',
                  }}
                >
                  {anh ? (
                    <img
                      src={anh.url}
                      alt={`Ảnh góc ${b.nhan}`}
                      style={{
                        width: 52, height: 52, objectFit: 'cover', flexShrink: 0,
                        borderRadius: 'var(--radius-md)',
                        border: lyDo ? '2px solid var(--danger-color)' : '1px solid var(--surface-border)',
                      }}
                    />
                  ) : (
                    <span style={{
                      width: 52, height: 52, flexShrink: 0, display: 'grid', placeItems: 'center',
                      borderRadius: 'var(--radius-md)', border: '1px dashed var(--surface-border)',
                      color: 'var(--text-muted)',
                    }}>
                      <IconGoc className="w-6 h-6" />
                    </span>
                  )}
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      Bước {i + 1} · {b.nhan}
                    </span>
                    <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                      {anh
                        ? `Đã đạt — yaw ${soTho(anh.yaw)}${dangLam ? ' · bấm Chụp để làm lại' : ' · bấm để chụp lại'}`
                        : dangLam ? 'Đang làm bước này' : 'Chưa chụp'}
                    </span>
                  </span>
                  {anh
                    ? <CheckCircle2 className="w-5 h-5" style={{ flexShrink: 0, color: 'var(--success-color)' }} />
                    : <span style={{ width: 20, flexShrink: 0 }} />}
                </button>
                {anh && (
                  <button
                    className="btn-icon"
                    title={`Xóa ảnh bước ${i + 1}`}
                    onClick={() => xoaAnh(anh.id)}
                    style={{
                      position: 'absolute', top: -6, right: -6,
                      background: 'var(--surface-solid)', border: '1px solid var(--surface-border)',
                      borderRadius: '50%', padding: '0.25rem', color: 'var(--danger-color)',
                    }}
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
        </>)}

        {/* Kết quả gửi */}
        {loiGui && (
          <div style={{ background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <XCircle className="w-4 h-4" style={{ flexShrink: 0 }} /> {loiGui}
            </div>
            <p style={{ margin: '0.5rem 0 0', lineHeight: 1.6 }}>
              {daDangKy
                ? 'Đăng ký cũ của bạn VẪN CÒN NGUYÊN, không mất gì cả.'
                : 'Chưa có ảnh nào được lưu.'}
              {anhBiLoai.length > 0 && ' Hãy chụp lại những bước bị đánh dấu đỏ.'}
            </p>
          </div>
        )}

        {ketQuaGui && (
          <div className="fade-in" style={{ background: 'var(--success-light)', color: 'var(--success-color)', border: '1px solid var(--success-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem', marginBottom: '0.75rem', fontSize: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CheckCircle2 className="w-4 h-4" style={{ flexShrink: 0 }} />
              Đăng ký thành công {ketQuaGui.enrolled} ảnh.
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.4rem' }}>
              <Gauge className="w-4 h-4" style={{ flexShrink: 0 }} />
              Chất lượng trung bình: {ketQuaGui.qualityAvg.toFixed(4)}
            </div>
          </div>
        )}

        {anhBiLoai.length > 0 && (
          <div style={{ border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', padding: '0.75rem', marginBottom: '0.75rem' }}>
            <p style={{ margin: '0 0 0.5rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              {anhBiLoai.length} ảnh bị loại:
            </p>
            <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'grid', gap: '0.35rem' }}>
              {anhBiLoai.map(r => (
                <li key={r.index} style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  {/* Ảnh gửi đi theo đúng thứ tự bước nên `index` trỏ thẳng về bước tương ứng. */}
                  <strong style={{ color: 'var(--danger-color)' }}>
                    Bước {r.index + 1}{CAC_BUOC[r.index] ? ` · ${CAC_BUOC[r.index].nhan}` : ''}
                  </strong>: {r.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        {daThuGon ? (
          <button className="btn btn-secondary w-full" onClick={moLaiChup}>
            <ScanFace className="w-4 h-4" /> Đăng ký lại khuôn mặt
          </button>
        ) : (
        <>
        {memberId && (
          <label style={{ display: 'flex', alignItems: 'center', gap: '.5rem', fontSize: '.85rem', marginBottom: '.75rem' }}>
            <input type="checkbox" checked={daDongY} onChange={e => setDaDongY(e.target.checked)} />
            Tôi xác nhận đã được thành viên đồng ý
          </label>
        )}
        <button
          id="btn-gui-khuon-mat"
          className="btn btn-primary w-full"
          onClick={guiDangKy}
          disabled={!duBaGoc || soAnh < ANH_TOI_THIEU || dangGui || (!!memberId && !daDongY)}
        >
          {dangGui ? (
            <><RefreshCw className="w-4 h-4 spin" /> Đang gửi {soAnh} ảnh…</>
          ) : (
            <><ScanFace className="w-4 h-4" /> {daDangKy ? 'Đăng ký lại' : 'Gửi đăng ký'} ({soAnh} ảnh)</>
          )}
        </button>
        </>
        )}
      </div>
    </div>
  );
}

/** Dòng label + value, cùng kiểu với bảng thông tin ở tab CCCD. */
function ThongTin({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', gap: '0.5rem', fontSize: '0.875rem' }}>
      <span style={{ color: 'var(--text-muted)', minWidth: 120, flexShrink: 0 }}>{label}:</span>
      <span style={{ color: 'var(--text-primary)', fontWeight: 500, wordBreak: 'break-word' }}>{value}</span>
    </div>
  );
}

/**
 * "0.552 → cần ≥ 0.60 (lệch +0.062 so với chính diện của bạn)".
 *
 * Mốc lấy từ hằng số ngưỡng — phải khớp ai-service. Độ lệch so với chính diện chỉ hiện ở
 * hai bước quay đầu và CHỈ để xem: đạt hay không vẫn theo `angle` backend trả về.
 */
function moTaKhoangCachYaw(goc: GocCanChup, yaw: number, yawChinhDien: number | null | undefined): string {
  const moc =
    goc === 'TRAI' ? `cần ≥ ${NGUONG_YAW_TRAI.toFixed(2)}`
    : goc === 'PHAI' ? `cần ≤ ${NGUONG_YAW_PHAI.toFixed(2)}`
    : `cần ${NGUONG_YAW_GIUA_MIN.toFixed(2)}–${NGUONG_YAW_GIUA_MAX.toFixed(2)}`;
  let dong = `${yaw.toFixed(3)} → ${moc}`;
  // Bước GIUA có thể đã đạt mà vẫn không có yaw (ảnh hỏng) — khi đó bỏ hẳn phần độ lệch.
  if (goc !== 'GIUA' && laSo(yawChinhDien)) {
    const lech = yaw - yawChinhDien;
    dong += ` (lệch ${lech >= 0 ? '+' : ''}${lech.toFixed(3)} so với chính diện của bạn)`;
  }
  return dong;
}

/**
 * Backend trả `null` cho CẢ BỐN số đo (`yaw`/`angle`/`brightness`/`quality`) khi không thấy
 * mặt HOẶC khi ảnh hỏng không đọc được. Lọc qua đây trước khi tính hay in, để không bao giờ
 * nổ `undefined.toFixed` và không bao giờ hiện "NaN".
 */
function laSo(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Số đo thô của ai-service, in nguyên để còn hiệu chỉnh ngưỡng; "—" khi không đo được. */
function soTho(v: number | null | undefined): string {
  return laSo(v) ? v.toFixed(3) : '—';
}

/**
 * Câu nhắc khi ảnh dùng được nhưng góc chưa khớp bước đang hướng dẫn.
 *
 * `angle` KHÔNG ảnh hưởng `ok` của máy chủ — quyết định nhận hay không là ở giao diện,
 * nên lời nhắc cũng viết ở đây.
 */
function goiYGoc(canGoc: GocCanChup, nhanDuoc: GocMat | null): string {
  if (canGoc === 'GIUA') {
    if (nhanDuoc === 'CHUA_DU') return 'Bạn đang quay đầu nhẹ — hãy nhìn thẳng vào camera rồi chụp lại.';
    if (nhanDuoc === 'TRAI') return 'Bạn đang quay sang trái — hãy nhìn thẳng vào camera rồi chụp lại.';
    if (nhanDuoc === 'PHAI') return 'Bạn đang quay sang phải — hãy nhìn thẳng vào camera rồi chụp lại.';
    return 'Chưa đọc được góc mặt. Hãy nhìn thẳng vào camera rồi chụp lại.';
  }
  const ben = canGoc === 'TRAI' ? 'trái' : 'phải';
  const nguoc = canGoc === 'TRAI' ? 'phải' : 'trái';
  if (nhanDuoc === 'CHUA_DU') return `Quay thêm sang ${ben} một chút rồi chụp lại.`;
  if (nhanDuoc === 'GIUA') return `Bạn vẫn đang nhìn thẳng — hãy quay đầu sang ${ben}.`;
  if (nhanDuoc === 'TRAI' || nhanDuoc === 'PHAI') return `Bạn đang quay sang ${nguoc} — cần quay sang ${ben}.`;
  return `Chưa đọc được góc mặt. Hãy quay đầu sang ${ben} rồi chụp lại.`;
}

/** Đổi lỗi của getUserMedia thành câu tiếng Việt nói rõ người dùng phải làm gì. */
function moTaLoiCamera(err: unknown): string {
  const ten = err instanceof Error ? err.name : '';
  if (ten === 'NotAllowedError' || ten === 'SecurityError') {
    return 'Bạn đã từ chối quyền dùng camera. Hãy mở cài đặt trình duyệt, cấp lại quyền camera cho trang này rồi bấm Bật camera lần nữa.';
  }
  if (ten === 'NotFoundError' || ten === 'DevicesNotFoundError') {
    return 'Không tìm thấy camera nào trên máy. Hãy cắm webcam hoặc dùng máy có camera rồi thử lại.';
  }
  if (ten === 'NotReadableError' || ten === 'TrackStartError') {
    return 'Không mở được camera — có thể một ứng dụng khác đang chiếm (Zoom, Meet, Teams…). Hãy đóng ứng dụng đó rồi thử lại.';
  }
  return 'Không bật được camera. Hãy kiểm tra lại thiết bị và quyền truy cập rồi thử lại.';
}
