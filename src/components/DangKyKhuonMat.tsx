import { useState, useEffect, useRef, useMemo } from 'react';
import {
  ScanFace, Video, VideoOff, Camera, Trash2, RefreshCw,
  CheckCircle2, AlertTriangle, Gauge,
} from 'lucide-react';
import { ApiError } from '../api/client';
import {
  facesApiFor,
  FaceEnrollError,
  ANH_TOI_THIEU,
  ANH_TOI_DA,
  NGUONG_DO_SANG,
  type FaceEnrollResult,
  type FaceRejected,
} from '../api/faces';
import { Alert, LoadingState, Panel, useConfirm } from './ui';
import { CAC_BUOC, goiYGoc, moTaLoiCamera, type AnhChup, type GocCanChup, type PhanHoiChup } from './khuonMatBuoc';
import { BuocChup, KetQuaSoiThu, ThanhDoSang } from './DangKyKhuonMatPhan';
import '../styles/ho-so.css';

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
  const confirm = useConfirm();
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
  // [PL2 T06 - Trần Đoàn Khỏe] Kiểm tra từng góc mặt trước khi đăng ký.
  const kiemTraRoiNhan = async (blob: Blob, goc: GocCanChup) => {
    try {
      // Kiểm tra từng ảnh ngay khi chụp để người dùng biết góc nào cần chụp lại trước khi đăng ký.
      const kq = await api.check(blob);
      const so = { yaw: kq.yaw, angle: kq.angle, brightness: kq.brightness, quality: kq.quality };

      // `ok` chỉ nói về chất lượng ảnh, không nói gì về góc — đó là việc của giao diện.
      if (!kq.ok) {
        setPhanHoi({ goc, dat: false, thongBao: kq.reason ?? 'Ảnh không dùng được. Hãy chụp lại.', ...so });
        return;
      }
      // Ví dụ ảnh chính diện vẫn có thể đạt chất lượng nhưng bị loại nếu bước này yêu cầu quay trái.
      if (kq.angle !== goc) {
        setPhanHoi({ goc, dat: false, thongBao: goiYGoc(goc, kq.angle), ...so });
        return;
      }

      // Nhận: thay luôn tấm cũ của đúng góc này (trường hợp chụp lại một bước đã xong).
      const url = URL.createObjectURL(blob);
      const cu = anhRef.current.find(a => a.goc === goc);
      // Khi chụp lại, giải phóng đường dẫn xem trước của ảnh cũ để trình duyệt thu hồi bộ nhớ.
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
      // Gửi dữ liệu ảnh gốc (Blob) theo thứ tự các góc. Đường dẫn xem trước chỉ dùng được trên máy đang chụp.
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
      setThongBaoXoa(`Đã xóa ${deleted} ảnh khuôn mặt khỏi hệ thống.`);
    } catch (err) {
      setLoiXoa(doiLoi(err));
    } finally {
      setDangXoa(false);
    }
  };

  const hoiRoiXoa = async () => {
    setLoiXoa('');
    setThongBaoXoa('');
    const ok = await confirm({
      title: 'Xóa đăng ký khuôn mặt?',
      message: `Xóa toàn bộ ${trangThai?.enrolled ?? 0} ảnh đã đăng ký? Sau khi xóa bạn không mở được cửa bằng khuôn mặt cho tới khi đăng ký lại.`,
      confirmText: 'Xóa hẳn',
      tone: 'danger',
    });
    if (ok) await xoaDangKy();
  };

  const duBaGoc = soAnh === CAC_BUOC.length;
  const daDangKy = (trangThai?.enrolled ?? 0) > 0;
  const lyDoLoai = new Map(anhBiLoai.map(r => [r.index, r.reason]));
  const buoc = CAC_BUOC[buocHienTai];
  const IconBuoc = buoc.Icon;


  return (
    <div className="hs-grid">
      {/* ---------------------------------------------------------------- */}
      {/* Trạng thái đăng ký hiện tại                                       */}
      {/* ---------------------------------------------------------------- */}
      <Panel title="Trạng thái đăng ký" icon={<ScanFace className="w-4 h-4" />}>
        {dangTai && <LoadingState label="Đang tải trạng thái…" />}

        {loiTai && <Alert tone="danger" title="Không tải được trạng thái">{loiTai}</Alert>}

        {!dangTai && !loiTai && trangThai && (
          <div className="stack">
            <div className={`hs-verify ${daDangKy ? 'success' : 'warning'}`}>
              {daDangKy ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
              {daDangKy ? `Đã đăng ký ${trangThai.enrolled} ảnh` : 'Chưa đăng ký khuôn mặt'}
            </div>

            {daDangKy && trangThai.enrolledAt && (
              <div className="hs-kv-line">
                <span>Đăng ký lúc</span>
                <span>{new Date(trangThai.enrolledAt).toLocaleString('vi-VN')}</span>
              </div>
            )}
            {/* Chủ ý KHÔNG hiện qualityAvg ở đây: backend không lưu điểm chất lượng nên
                GET luôn trả 0.0, hiện ra người dùng sẽ tưởng ảnh của mình tệ. */}
            {!daDangKy && (
              <p className="text-sm text-muted m-0">
                Đăng ký khuôn mặt để mở cửa bằng camera thay cho thẻ. Dùng webcam bên cạnh
                để chụp {ANH_TOI_THIEU}–{ANH_TOI_DA} ảnh.
              </p>
            )}

            {thongBaoXoa && <Alert tone="success">{thongBaoXoa}</Alert>}
            {loiXoa && <Alert tone="danger">{loiXoa}</Alert>}

            {daDangKy && (
              <div>
                <button
                  id="btn-xoa-khuon-mat"
                  type="button"
                  className="btn btn-outline-danger"
                  onClick={() => void hoiRoiXoa()}
                  disabled={dangXoa}
                >
                  {dangXoa ? <><RefreshCw className="w-4 h-4 spin" /> Đang xóa…</> : <><Trash2 className="w-4 h-4" /> Xóa đăng ký khuôn mặt</>}
                </button>
              </div>
            )}
          </div>
        )}
      </Panel>

      {/* ---------------------------------------------------------------- */}
      {/* Chụp ảnh bằng webcam — ba bước có hướng dẫn                       */}
      {/* ---------------------------------------------------------------- */}
      <Panel title="Chụp ảnh khuôn mặt" icon={<Camera className="w-4 h-4" />}>
        <div className="stack">
        {!daThuGon && (<>
        <p className="text-sm text-muted m-0">
          Làm lần lượt <strong className="text-secondary">{CAC_BUOC.length} bước</strong>: nhìn thẳng,
          quay trái, quay phải — mỗi bước một ảnh, đúng {ANH_TOI_THIEU} ảnh tối thiểu hệ thống cần
          (hệ thống nhận tối đa {ANH_TOI_DA}). Mỗi tấm được máy chủ soi thử ngay, chỉ ảnh đạt mới
          được nhận. Hãy đứng nơi đủ sáng và chỉ có một mình bạn trong khung hình.
        </p>

        {/* Khung xem trước */}
        <div className="fk-camera">
          {moCamera ? (
            <>
              <video ref={videoRef} autoPlay playsInline muted />
              {/* Nhắc việc đang phải làm, ngay trên khung hình cho khỏi phải nhìn đi chỗ khác */}
              <div className="fk-camera-step" aria-live="polite">
                <IconBuoc className="w-6 h-6" />
                <span>Bước {buocHienTai + 1}/{CAC_BUOC.length} — {buoc.nhan}</span>
              </div>
              {/* Vùng đo độ sáng: đúng 50% chính giữa, vẽ ra cho người dùng biết phải đưa mặt vào đâu */}
              <div
                className={`fk-camera-zone ${quaToi ? 'dark' : ''}`}
                style={{
                  left: `${(1 - TY_LE_VUNG_DO_SANG) * 50}%`,
                  top: `${(1 - TY_LE_VUNG_DO_SANG) * 50}%`,
                  width: `${TY_LE_VUNG_DO_SANG * 100}%`,
                  height: `${TY_LE_VUNG_DO_SANG * 100}%`,
                }}
              />
            </>
          ) : (
            <div className="fk-camera-off">
              <VideoOff className="w-10 h-10" />
              <span>Camera đang tắt — bấm “Bật camera” để bắt đầu</span>
            </div>
          )}
        </div>

        {/* Canvas chỉ dùng để lấy khung hình, không cho người dùng thấy */}
        <canvas ref={canvasRef} hidden />

        {/* Hướng dẫn chữ to của bước đang làm */}
        <div className="fk-guide">
          <IconBuoc />
          <div>
            <p className="fk-guide-title">{buoc.nhan}</p>
            <p className="fk-guide-desc">{buoc.huongDan}</p>
          </div>
        </div>

        {/* Độ sáng đo tại chỗ — hiện TRƯỚC khi bấm chụp, không phải sau khi gửi */}
        {moCamera && <ThanhDoSang doSang={doSang} quaToi={quaToi} />}

        {loiCamera && <Alert tone="danger">{loiCamera}</Alert>}

        <div className="fk-actions">
          <button
            id="btn-bat-camera"
            type="button"
            className="btn btn-secondary btn-lg"
            onClick={() => { setLoiCamera(''); setMoCamera(m => !m); }}
          >
            {moCamera ? <><VideoOff className="w-4 h-4" /> Tắt camera</> : <><Video className="w-4 h-4" /> Bật camera</>}
          </button>
          <button
            id="btn-chup-anh"
            type="button"
            className="btn btn-primary btn-lg"
            onClick={chupAnh}
            disabled={!moCamera || dangKiemTra || quaToi}
          >
            {dangKiemTra
              ? <><RefreshCw className="w-4 h-4 spin" /> Đang kiểm tra…</>
              : <><Camera className="w-4 h-4" /> Chụp bước {buocHienTai + 1}</>}
          </button>
        </div>

        {/* Kết quả soi thử tấm vừa chụp */}
        {phanHoi && <KetQuaSoiThu phanHoi={phanHoi} yawChinhDien={yawChinhDien} />}

        {/* Ba bước: bấm vào bước bất kỳ để chụp lại bước đó */}
        <div className="stack-sm">
          <div className="fk-steps-head">
            <span className="text-secondary font-medium">Đã đạt: {soAnh}/{CAC_BUOC.length} góc</span>
            {!duBaGoc && <span className="text-xs text-muted">còn thiếu {CAC_BUOC.length - soAnh} góc</span>}
          </div>
          {CAC_BUOC.map((b, i) => {
            const anh = anhTheoBuoc[i];
            return (
              <BuocChup
                key={b.goc}
                buoc={b}
                so={i + 1}
                anh={anh}
                dangLam={i === buocHienTai}
                lyDo={anh ? lyDoLoai.get(anhTheoThuTu.indexOf(anh)) : undefined}
                onChon={() => chonBuoc(i)}
                onXoa={() => { if (anh) xoaAnh(anh.id); }}
              />
            );
          })}
        </div>
        </>)}

        {/* Kết quả gửi */}
        {loiGui && (
          <Alert tone="danger" title={loiGui}>
            {daDangKy
              ? 'Đăng ký cũ của bạn VẪN CÒN NGUYÊN, không mất gì cả.'
              : 'Chưa có ảnh nào được lưu.'}
            {anhBiLoai.length > 0 && ' Hãy chụp lại những bước bị đánh dấu đỏ.'}
          </Alert>
        )}

        {ketQuaGui && (
          <div className="verdict verdict-allow fade-in" role="status">
            <CheckCircle2 />
            <div>
              <div className="verdict-title">Đăng ký thành công {ketQuaGui.enrolled} ảnh.</div>
              <div className="verdict-sub row gap-1"><Gauge className="w-4 h-4" /> Chất lượng trung bình: {ketQuaGui.qualityAvg.toFixed(4)}</div>
            </div>
          </div>
        )}

        {anhBiLoai.length > 0 && (
          <Alert tone="warning" title={`${anhBiLoai.length} ảnh bị loại:`}>
            <ul className="fk-rejected-list">
              {anhBiLoai.map(r => (
                <li key={r.index} className="text-sm">
                  {/* Ảnh gửi đi theo đúng thứ tự bước nên `index` trỏ thẳng về bước tương ứng. */}
                  <strong className="text-danger">
                    Bước {r.index + 1}{CAC_BUOC[r.index] ? ` · ${CAC_BUOC[r.index].nhan}` : ''}
                  </strong>: {r.reason}
                </li>
              ))}
            </ul>
          </Alert>
        )}

        {daThuGon ? (
          <button type="button" className="btn btn-secondary btn-block btn-lg" onClick={moLaiChup}>
            <ScanFace className="w-4 h-4" /> Đăng ký lại khuôn mặt
          </button>
        ) : (
        <>
        {memberId && (
          <label className="fk-consent">
            <input type="checkbox" checked={daDongY} onChange={e => setDaDongY(e.target.checked)} />
            Tôi xác nhận đã được thành viên đồng ý
          </label>
        )}
        <button
          id="btn-gui-khuon-mat"
          type="button"
          className="btn btn-primary btn-block btn-lg"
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
      </Panel>
    </div>
  );
}
