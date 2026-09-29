import { useState, useEffect, useRef } from 'react';
import {
  ScanFace, Video, VideoOff, Camera, Trash2, RefreshCw,
  CheckCircle2, XCircle, AlertTriangle, Gauge,
} from 'lucide-react';
import { ApiError } from '../api/client';
import {
  facesApi,
  FaceEnrollError,
  ANH_TOI_THIEU,
  ANH_TOI_DA,
  type FaceEnrollResult,
  type FaceRejected,
} from '../api/faces';

/** Một tấm ảnh vừa chụp, còn nằm trong trình duyệt — chưa gửi lên máy chủ. */
interface AnhChup {
  id: number;
  blob: Blob;
  /** Object URL cho thumbnail. PHẢI revoke khi xóa ảnh và khi rời trang, nếu không rò bộ nhớ. */
  url: string;
}

/**
 * Đăng ký khuôn mặt cho cư dân bằng webcam của máy.
 *
 * Luồng: xem trạng thái đã đăng ký → bật webcam → chụp 3–5 ảnh → gửi lên
 * residence-service (nó chuyển tiếp sang ai-service để trích đặc trưng).
 *
 * Camera là tài nguyên độc quyền của máy: mọi đường thoát (tắt xem trước, rời trang,
 * lỗi giữa chừng) đều phải stop() từng track, nếu không đèn webcam sáng mãi.
 */
export function DangKyKhuonMat() {
  // --- Trạng thái đã đăng ký (GET) ---
  const [trangThai, setTrangThai] = useState<FaceEnrollResult | null>(null);
  const [dangTai, setDangTai] = useState(true);
  const [loiTai, setLoiTai] = useState('');

  // --- Webcam ---
  const [moCamera, setMoCamera] = useState(false);
  const [loiCamera, setLoiCamera] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // --- Ảnh đã chụp ---
  const [anhDaChup, setAnhDaChup] = useState<AnhChup[]>([]);
  const demId = useRef(0);

  // --- Gửi đăng ký (POST) ---
  const [dangGui, setDangGui] = useState(false);
  const [loiGui, setLoiGui] = useState('');
  const [ketQuaGui, setKetQuaGui] = useState<FaceEnrollResult | null>(null);
  const [anhBiLoai, setAnhBiLoai] = useState<FaceRejected[]>([]);

  // --- Xóa đăng ký (DELETE) ---
  const [hoiXoa, setHoiXoa] = useState(false);
  const [dangXoa, setDangXoa] = useState(false);
  const [loiXoa, setLoiXoa] = useState('');
  const [thongBaoXoa, setThongBaoXoa] = useState('');

  // Tải trạng thái hiện tại khi vào mục
  useEffect(() => {
    let huy = false;
    facesApi.getMine()
      .then(kq => { if (!huy) setTrangThai(kq); })
      .catch((err: unknown) => {
        if (!huy) setLoiTai(err instanceof ApiError ? err.detail : 'Không tải được trạng thái khuôn mặt.');
      })
      .finally(() => { if (!huy) setDangTai(false); });
    return () => { huy = true; };
  }, []);

  // Bật/tắt webcam. Cleanup chạy cả khi tắt xem trước lẫn khi component bị gỡ bỏ
  // (chuyển tab, rời trang) — đó là chỗ duy nhất tắt được camera chắc chắn.
  useEffect(() => {
    if (!moCamera) return;

    // Giữ sẵn phần tử <video> ngay từ đầu: lúc cleanup chạy, ref có thể đã bị React gỡ.
    const video = videoRef.current;
    let stream: MediaStream | null = null;
    let huy = false;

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
      stream?.getTracks().forEach(t => t.stop());
      if (video) video.srcObject = null;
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

  const chupAnh = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    if (anhDaChup.length >= ANH_TOI_DA) return;
    // videoWidth chỉ khác 0 khi khung hình đầu tiên đã về — bấm quá sớm sẽ ra ảnh đen.
    if (!video.videoWidth) {
      setLoiCamera('Camera chưa sẵn sàng. Đợi khung hình hiện lên rồi bấm chụp.');
      return;
    }
    setLoiCamera('');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(blob => {
      if (!blob) return;
      const id = demId.current++;
      setAnhDaChup(ds => [...ds, { id, blob, url: URL.createObjectURL(blob) }]);
      xoaKetQuaCu();
    }, 'image/jpeg', 0.92);
  };

  const xoaAnh = (id: number) => {
    const anh = anhDaChup.find(a => a.id === id);
    if (anh) URL.revokeObjectURL(anh.url);
    setAnhDaChup(ds => ds.filter(a => a.id !== id));
    xoaKetQuaCu();
  };

  const guiDangKy = async () => {
    setDangGui(true);
    setLoiGui('');
    setKetQuaGui(null);
    setAnhBiLoai([]);
    setThongBaoXoa('');
    try {
      const kq = await facesApi.enroll(anhDaChup.map(a => a.blob));
      setKetQuaGui(kq);
      setTrangThai(kq);
      setAnhBiLoai(kq.rejected);
      // Đăng ký đã lưu xong, ảnh tạm hết việc — dọn luôn cho khỏi gửi lại nhầm.
      anhDaChup.forEach(a => URL.revokeObjectURL(a.url));
      setAnhDaChup([]);
    } catch (err) {
      setLoiGui(doiLoi(err));
      // Giữ nguyên ảnh: 422 KHÔNG đụng đến đăng ký cũ, và người dùng cần xóa đúng
      // mấy tấm bị loại rồi chụp lại chứ không phải làm lại từ đầu.
      if (err instanceof FaceEnrollError) setAnhBiLoai(err.rejected);
    } finally {
      setDangGui(false);
    }
  };

  const xoaDangKy = async () => {
    setDangXoa(true);
    setLoiXoa('');
    try {
      const { deleted } = await facesApi.remove();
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

  const soAnh = anhDaChup.length;
  const duAnh = soAnh >= ANH_TOI_THIEU;
  const daDangKy = (trangThai?.enrolled ?? 0) > 0;
  const lyDoLoai = new Map(anhBiLoai.map(r => [r.index, r.reason]));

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
      {/* Chụp ảnh bằng webcam                                              */}
      {/* ---------------------------------------------------------------- */}
      <div className="solid-panel" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Camera className="w-4 h-4" /> Chụp ảnh khuôn mặt
        </h3>

        <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
          Cần tối thiểu <strong style={{ color: 'var(--text-secondary)' }}>{ANH_TOI_THIEU} ảnh</strong> đạt yêu cầu
          (tối đa {ANH_TOI_DA}). Chụp ở vài góc và biểu cảm hơi khác nhau — nhìn thẳng, hơi nghiêng
          trái, hơi nghiêng phải — nơi đủ sáng và chỉ có một mình bạn trong khung hình.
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
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.6)', padding: '1rem' }}>
              <VideoOff className="w-10 h-10" style={{ margin: '0 auto 0.75rem' }} />
              <p style={{ margin: 0, fontSize: '0.875rem' }}>Camera đang tắt</p>
            </div>
          )}
        </div>

        {/* Canvas chỉ dùng để lấy khung hình, không cho người dùng thấy */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />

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
            disabled={!moCamera || soAnh >= ANH_TOI_DA}
          >
            <Camera className="w-4 h-4" /> Chụp ảnh
          </button>
        </div>

        {/* Ảnh đã chụp */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
            Ảnh đã chụp: {soAnh}/{ANH_TOI_DA}
          </span>
          {!duAnh && (
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              còn thiếu {ANH_TOI_THIEU - soAnh} ảnh
            </span>
          )}
        </div>

        {soAnh > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
            {anhDaChup.map((anh, i) => {
              const lyDo = lyDoLoai.get(i);
              return (
                <div key={anh.id} style={{ position: 'relative' }}>
                  <img
                    src={anh.url}
                    alt={`Ảnh khuôn mặt ${i + 1}`}
                    title={lyDo}
                    style={{
                      width: 96, height: 96, objectFit: 'cover',
                      borderRadius: 'var(--radius-md)',
                      border: lyDo ? '2px solid var(--danger-color)' : '1px solid var(--surface-border)',
                    }}
                  />
                  <span style={{
                    position: 'absolute', bottom: 4, left: 4,
                    background: 'rgba(0,0,0,0.6)', color: '#fff',
                    fontSize: '0.7rem', padding: '0.1rem 0.4rem',
                    borderRadius: 'var(--radius-full)',
                  }}>
                    Ảnh {i + 1}
                  </span>
                  <button
                    className="btn-icon"
                    title={`Xóa ảnh ${i + 1}`}
                    onClick={() => xoaAnh(anh.id)}
                    style={{
                      position: 'absolute', top: -6, right: -6,
                      background: 'var(--surface-solid)', border: '1px solid var(--surface-border)',
                      borderRadius: '50%', padding: '0.25rem', color: 'var(--danger-color)',
                    }}
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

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
              {anhBiLoai.length > 0 && ' Hãy xóa những ảnh bị đánh dấu đỏ rồi chụp lại.'}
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
                  <strong style={{ color: 'var(--danger-color)' }}>Ảnh {r.index + 1}</strong>: {r.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          id="btn-gui-khuon-mat"
          className="btn btn-primary w-full"
          onClick={guiDangKy}
          disabled={!duAnh || dangGui}
        >
          {dangGui ? (
            <><RefreshCw className="w-4 h-4 spin" /> Đang gửi {soAnh} ảnh…</>
          ) : (
            <><ScanFace className="w-4 h-4" /> {daDangKy ? 'Đăng ký lại' : 'Gửi đăng ký'} ({soAnh} ảnh)</>
          )}
        </button>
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
