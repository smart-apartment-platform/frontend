/**
 * Phát luồng camera của go2rtc vào một thẻ <video> qua WebSocket + MediaSource (MSE).
 *
 * Trước đây dùng `<video src="/go2rtc/api/stream.mp4">`: mỗi khung video giữ chặt MỘT kết nối
 * HTTP/1.1 tới cùng origin với app. Chrome chỉ cho 6 kết nối/origin, nên vài khung camera
 * (thêm tab Quét mặt) là chiếm hết — các lệnh gọi API phải xếp hàng, thanh khẩn cấp báo
 * "Mất kết nối máy chủ" và trang quay vòng tải mãi. WebSocket không tính vào giới hạn đó.
 *
 * Giao thức của go2rtc (/api/ws): gửi {"type":"mse","value":"<các codec trình duyệt hỗ trợ>"},
 * nhận lại {"type":"mse","value":"video/mp4; codecs=..."} rồi các mảnh fMP4 dạng nhị phân.
 *
 * Trả về hàm dọn (đóng WebSocket, gỡ MediaSource). `onLoi` gọi khi mất kết nối hoặc lỗi giải mã.
 */
const CODECS = ['avc1.640029', 'avc1.64002A', 'avc1.640033', 'hvc1.1.6.L153.B0', 'mp4a.40.2', 'mp4a.40.5', 'flac', 'opus'];

/** Giữ tối đa chừng này giây hình đã phát trong bộ đệm, cũ hơn thì xoá cho khỏi tràn bộ nhớ. */
const GIU_DEM_GIAY = 15;

export function phatGo2rtc(video: HTMLVideoElement, cameraId: string, onLoi: () => void): () => void {
  const ms = new MediaSource();
  const url = URL.createObjectURL(ms);
  video.src = url;

  const giaoThuc = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${giaoThuc}://${location.host}/go2rtc/api/ws?src=${encodeURIComponent(cameraId)}`);
  ws.binaryType = 'arraybuffer';

  let sb: SourceBuffer | null = null;
  const hang: ArrayBuffer[] = [];
  let daDong = false;
  const loi = () => { if (!daDong) { daDong = true; onLoi(); } };

  const day = () => {
    if (!sb || sb.updating || hang.length === 0) return;
    try {
      const b = sb.buffered;
      // Dọn phần đã phát quá xa trước khi nạp tiếp.
      if (b.length && video.currentTime - b.start(0) > GIU_DEM_GIAY * 2) {
        sb.remove(b.start(0), video.currentTime - GIU_DEM_GIAY);
        return;
      }
      sb.appendBuffer(hang.shift()!);
    } catch {
      loi();
    }
  };

  const guiYeuCau = () => {
    const hoTro = CODECS.filter(c => MediaSource.isTypeSupported(`video/mp4; codecs="${c}"`));
    ws.send(JSON.stringify({ type: 'mse', value: hoTro.join(',') }));
  };

  // Cần cả MediaSource 'open' lẫn WebSocket 'open' rồi mới gửi yêu cầu.
  let msMo = false, wsMo = false;
  ms.addEventListener('sourceopen', () => { msMo = true; if (wsMo) guiYeuCau(); }, { once: true });
  ws.onopen = () => { wsMo = true; if (msMo) guiYeuCau(); };

  ws.onmessage = ev => {
    if (typeof ev.data === 'string') {
      const msg = JSON.parse(ev.data) as { type: string; value: string };
      if (msg.type === 'mse' && !sb) {
        try {
          sb = ms.addSourceBuffer(msg.value);
          sb.mode = 'segments';
          sb.addEventListener('updateend', day);
        } catch {
          loi();
        }
      } else if (msg.type === 'error') {
        loi();
      }
      return;
    }
    hang.push(ev.data as ArrayBuffer);
    day();
  };
  ws.onerror = loi;
  ws.onclose = loi;

  return () => {
    daDong = true;
    ws.onclose = null;
    ws.onerror = null;
    ws.onmessage = null;
    ws.close();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  };
}
