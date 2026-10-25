import { useState } from 'react';
import { DoorOpen, Save } from 'lucide-react';
import { gatesApi, type Gate, type GateCamera, type GateCameraType, type GateDirection } from '../../api/gates';
import type { Door } from '../../api/doors';
import { Alert, Field, Modal } from '../../components/ui';
import { errorText } from './shared';
import '../../styles/security.css';

/** URL đã che do backend trả: `rtsp://user:***@ip:554/streamX` → tách lại thành các ô. */
const RTSP_GHEP = /^rtsp:\/\/([^:/@]+):(.*)@([^:/@]+)(?::554)?\/(stream[12])$/;

interface FormCamera {
  /** Id camera hiện tại của cổng — gửi lại để backend giữ camera đó. */
  id?: string;
  ten: string;
  /** '' = cổng chưa có camera. */
  loai: GateCameraType | '';
  direction: GateDirection;
  ip: string;
  taiKhoan: string;
  matKhau: string;
  luong: string;
  nhapUrl: boolean;
  urlDayDu: string;
  /** Camera IP đã lưu: để trống mật khẩu = gửi `***`, backend giữ mật khẩu cũ. */
  daCoMatKhau: boolean;
}

function camTuGate(c: GateCamera | null | undefined, laSua: boolean): FormCamera {
  if (!c) return { ten: '', loai: laSua ? '' : 'KIOSK', direction: 'IN', ip: '', taiKhoan: '', matKhau: '', luong: 'stream2', nhapUrl: false, urlDayDu: '', daCoMatKhau: false };
  const tach = c.rtspUrl ? RTSP_GHEP.exec(c.rtspUrl) : null;
  return {
    id: c.id, ten: c.ten, loai: c.loai, direction: c.direction,
    ip: tach?.[3] ?? '', taiKhoan: tach?.[1] ?? '', matKhau: '', luong: tach?.[4] ?? 'stream2',
    nhapUrl: c.loai === 'RTSP' && !tach, urlDayDu: c.rtspUrl ?? '', daCoMatKhau: !!tach,
  };
}

/** Ghép URL RTSP từ form; trả lỗi nếu thiếu thông tin. */
function ghepUrl(d: FormCamera): { url: string } | { loi: string } {
  if (d.nhapUrl) {
    const url = d.urlDayDu.trim();
    if (!/^rtsp:\/\/\S+$/.test(url)) return { loi: 'URL camera phải bắt đầu bằng rtsp:// và không có dấu cách.' };
    return { url };
  }
  const ip = d.ip.trim();
  const user = d.taiKhoan.trim();
  if (!/^[A-Za-z0-9.-]+$/.test(ip) || ip.endsWith('.')) return { loi: 'Nhập địa chỉ IP của camera.' };
  if (!user) return { loi: 'Nhập tài khoản camera.' };
  if (/[:/@]/.test(user)) return { loi: 'Tài khoản camera không được chứa : / @' };
  if (!d.matKhau && !d.daCoMatKhau) return { loi: 'Nhập mật khẩu camera.' };
  if (/[/@]/.test(d.matKhau)) return { loi: 'Mật khẩu có / hoặc @ — dùng "Nhập URL đầy đủ" và mã hóa ký tự đó.' };
  return { url: `rtsp://${user}:${d.matKhau || '***'}@${ip}:554/${d.luong}` };
}


/**
 * Thêm/Sửa một cổng: tên, một bộ cửa và tối đa một camera quét mặt (plan 2026-10-19 cổng ra vào).
 * Chọn "Chưa có camera" khi sửa = gửi camera null, backend xóa camera hiện tại.
 *
 * @param doorsTuDo cửa chưa thuộc cổng nào (chờ duyệt hoặc đang hoạt động) — chọn được cho cổng này.
 * @param doorIdSan mở từ "Tạo cổng với cửa này": chọn sẵn cửa đó.
 */
export function CongForm({ gate, doorsTuDo, doorIdSan, onClose, onSaved }: {
  gate?: Gate; doorsTuDo: Door[]; doorIdSan?: string; onClose: () => void; onSaved: (g: Gate) => void;
}) {
  const laSua = !!gate;
  const [ten, setTen] = useState(gate?.ten ?? '');
  const [doorId, setDoorId] = useState<string>(gate?.door?.id ?? doorIdSan ?? '');
  const [cam, setCam] = useState<FormCamera>(() => camTuGate(gate?.camera, laSua));
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState('');
  // Đang lưu thì không cho đóng (Esc / bấm nền / nút X) để khỏi mất phản hồi của lần lưu.
  const dong = () => { if (!dangLuu) onClose(); };

  const cuaChon = [...(gate?.door ? [gate.door] : []), ...doorsTuDo];
  const sua = (p: Partial<FormCamera>) => setCam(cur => ({ ...cur, ...p }));

  async function luu(e: React.FormEvent) {
    e.preventDefault();
    setLoi('');
    const tenCong = ten.trim();
    if (!tenCong) { setLoi('Nhập tên cổng.'); return; }
    let camera = null;
    if (cam.loai) {
      const tenCam = cam.ten.trim();
      if (!tenCam) { setLoi('Nhập tên camera.'); return; }
      let rtspUrl: string | null = null;
      if (cam.loai === 'RTSP') {
        const kq = ghepUrl(cam);
        if ('loi' in kq) { setLoi(kq.loi); return; }
        rtspUrl = kq.url;
      }
      camera = { ...(cam.id ? { id: cam.id } : {}), ten: tenCam, loai: cam.loai, rtspUrl, direction: cam.direction };
    }
    const body = { ten: tenCong, doorId: doorId || null, camera };
    setDangLuu(true);
    try {
      onSaved(laSua ? await gatesApi.update(gate!.id, body) : await gatesApi.create(body));
    } catch (err) { setLoi(errorText(err)); }
    finally { setDangLuu(false); }
  }

  return <Modal title={laSua ? `Sửa cổng "${gate!.ten}"` : 'Thêm cổng'} icon={<DoorOpen className="w-5 h-5 text-accent" />} width={600} onClose={dong}
    footer={<>
      <button type="button" className="btn btn-secondary" disabled={dangLuu} onClick={onClose}>Hủy</button>
      <button type="submit" form="form-cong" className="btn btn-primary" disabled={dangLuu}><Save className="w-4 h-4" /> {dangLuu ? 'Đang lưu...' : laSua ? 'Lưu thay đổi' : 'Tạo cổng'}</button>
    </>}>
    <form id="form-cong" onSubmit={e => void luu(e)} className="stack">
      <Field label="Tên cổng" htmlFor="cong-ten" required className="m-0" hint={laSua ? <>Mã cổng <code>{gate!.ma}</code> giữ nguyên khi đổi tên.</> : undefined}>
        <input id="cong-ten" className="form-input" maxLength={120} placeholder="VD: Cổng chính" value={ten} onChange={e => setTen(e.target.value)} />
      </Field>

      <Field label="Bộ cửa" htmlFor="cong-cua" className="m-0"
        hint={cuaChon.length === 0 ? 'Chưa có bộ cửa nào báo về. Cắm điện bộ cửa ESP32 rồi gắn sau.' : 'Cửa được chọn sẽ tự mở khi camera của cổng nhận đúng cư dân.'}>
        <select id="cong-cua" className="form-input" value={doorId} onChange={e => setDoorId(e.target.value)}>
          <option value="">Chưa có bộ cửa</option>
          {cuaChon.map(d => <option key={d.id} value={d.id}>
            {d.ten?.trim() ? `${d.ten} (${d.deviceId})` : d.deviceId}{d.trangThai === 'CHO_DUYET' ? ' · mới' : ''}{d.trucTuyen ? '' : ' · mất kết nối'}
          </option>)}
        </select>
      </Field>

      <fieldset className="sec-card m-0" aria-label="Camera quét mặt">
        <legend className="eyebrow">Camera quét mặt</legend>
        <div className="sec-form-row">
          <Field label="Loại" htmlFor="cam-loai" className="m-0">
            <select id="cam-loai" className="form-input" value={cam.loai} onChange={e => sua({ loai: e.target.value as FormCamera['loai'] })}>
              <option value="">Chưa có camera</option>
              <option value="KIOSK">Webcam tại kiosk</option>
              <option value="RTSP">Camera IP</option>
            </select>
          </Field>
          {cam.loai && <>
            <Field label="Tên" htmlFor="cam-ten" required className="m-0">
              <input id="cam-ten" className="form-input" maxLength={120} placeholder={cam.loai === 'RTSP' ? 'VD: Camera cổng vào' : 'VD: Webcam quầy bảo vệ'} value={cam.ten} onChange={e => sua({ ten: e.target.value })} />
            </Field>
            <Field label="Chiều" htmlFor="cam-chieu" className="m-0">
              <select id="cam-chieu" className="form-input" value={cam.direction} onChange={e => sua({ direction: e.target.value as GateDirection })}>
                <option value="IN">Vào</option>
                <option value="OUT">Ra</option>
              </select>
            </Field>
          </>}
        </div>

        {!cam.loai && <small className="text-muted">Cổng không có camera thì chỉ mở cửa bằng tay.</small>}
        {cam.loai === 'KIOSK' && <small className="text-muted">Mở trang Quét mặt tại cổng trên máy có webcam, chọn cổng này.</small>}

        {cam.loai === 'RTSP' && <div className="stack-sm">
          <label className="row sec-tight text-sm">
            <input type="checkbox" checked={cam.nhapUrl} onChange={e => sua({ nhapUrl: e.target.checked })} /> Nhập URL đầy đủ (camera hãng khác)
          </label>
          {cam.nhapUrl
            ? <Field label="URL RTSP" htmlFor="cam-url" required className="m-0" hint={cam.urlDayDu.includes('***') ? 'Giữ nguyên *** để dùng lại mật khẩu cũ.' : undefined}>
              <input id="cam-url" className="form-input" maxLength={300} placeholder="rtsp://user:pass@192.168.1.10:554/..." value={cam.urlDayDu} onChange={e => sua({ urlDayDu: e.target.value })} />
            </Field>
            : <>
              <div className="sec-form-row">
                <Field label="Địa chỉ IP" htmlFor="cam-ip" required className="m-0">
                  <input id="cam-ip" className="form-input" inputMode="decimal" placeholder="192.168.1.20" value={cam.ip} onChange={e => sua({ ip: e.target.value })} />
                </Field>
                <Field label="Tài khoản" htmlFor="cam-tk" required className="m-0">
                  <input id="cam-tk" className="form-input" autoComplete="off" value={cam.taiKhoan} onChange={e => sua({ taiKhoan: e.target.value })} />
                </Field>
                <Field label="Mật khẩu" htmlFor="cam-mk" required={!cam.daCoMatKhau} className="m-0">
                  <input id="cam-mk" className="form-input" type="password" autoComplete="new-password" placeholder={cam.daCoMatKhau ? 'Để trống = giữ cũ' : ''} value={cam.matKhau} onChange={e => sua({ matKhau: e.target.value })} />
                </Field>
                <Field label="Luồng" htmlFor="cam-luong" className="m-0">
                  <select id="cam-luong" className="form-input" value={cam.luong} onChange={e => sua({ luong: e.target.value })}>
                    <option value="stream2">stream2 (nhẹ, nên dùng)</option>
                    <option value="stream1">stream1 (nét)</option>
                  </select>
                </Field>
              </div>
              <small className="sec-sub mono">rtsp://{cam.taiKhoan || 'user'}:***@{cam.ip || 'ip'}:554/{cam.luong}</small>
            </>}
        </div>}
      </fieldset>

      {loi && <Alert tone="danger">{loi}</Alert>}
    </form>
  </Modal>;
}
