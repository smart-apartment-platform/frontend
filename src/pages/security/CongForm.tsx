import { useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';
import { gatesApi, type Gate, type GateCamera, type GateCameraType, type GateDirection } from '../../api/gates';
import type { Door } from '../../api/doors';
import { errorText } from './shared';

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

const nhom = { marginBottom: 0, minWidth: 0 } as const;
const luoiO = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '.75rem' } as const;
const sao = <span style={{ color: 'var(--danger-color)' }}>*</span>;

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
  const tenRef = useRef<HTMLInputElement>(null);

  useEffect(() => { tenRef.current?.focus(); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !dangLuu) onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, dangLuu]);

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

  return <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '.75rem' }}
    onClick={e => { if (e.target === e.currentTarget && !dangLuu) onClose(); }}>
    <form role="dialog" aria-modal="true" aria-labelledby="form-cong-tieu-de" onSubmit={e => void luu(e)} className="fade-in"
      style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: 600, maxHeight: 'calc(100vh - 1.5rem)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem', padding: '1rem 1.25rem', borderBottom: '1px solid var(--surface-border)' }}>
        <h3 id="form-cong-tieu-de" style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{laSua ? `Sửa cổng "${gate!.ten}"` : 'Thêm cổng'}</h3>
        <button type="button" className="btn-icon" aria-label="Đóng" disabled={dangLuu} onClick={onClose}><X className="w-4 h-4" /></button>
      </div>

      <div style={{ padding: '1rem 1.25rem', overflowY: 'auto', display: 'grid', gap: '1rem' }}>
        <div className="form-group" style={nhom}>
          <label className="form-label" htmlFor="cong-ten">Tên cổng {sao}</label>
          <input id="cong-ten" ref={tenRef} className="form-input" maxLength={120} placeholder="VD: Cổng chính" value={ten} onChange={e => setTen(e.target.value)} />
          {laSua && <small style={{ color: 'var(--text-muted)' }}>Mã cổng <code>{gate!.ma}</code> giữ nguyên khi đổi tên.</small>}
        </div>

        <div className="form-group" style={nhom}>
          <label className="form-label" htmlFor="cong-cua">Bộ cửa</label>
          <select id="cong-cua" className="form-input" value={doorId} onChange={e => setDoorId(e.target.value)}>
            <option value="">Chưa có bộ cửa</option>
            {cuaChon.map(d => <option key={d.id} value={d.id}>
              {d.ten?.trim() ? `${d.ten} (${d.deviceId})` : d.deviceId}{d.trangThai === 'CHO_DUYET' ? ' · mới' : ''}{d.trucTuyen ? '' : ' · mất kết nối'}
            </option>)}
          </select>
          <small style={{ color: 'var(--text-muted)' }}>
            {cuaChon.length === 0 ? 'Chưa có bộ cửa nào báo về. Cắm điện bộ cửa ESP32 rồi gắn sau.' : 'Cửa được chọn sẽ tự mở khi camera của cổng nhận đúng cư dân.'}
          </small>
        </div>

        <div role="group" aria-label="Camera quét mặt" style={{ border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', padding: '.75rem', display: 'grid', gap: '.75rem', minWidth: 0 }}>
          <b style={{ fontSize: '.85rem' }}>Camera quét mặt</b>
          <div style={luoiO}>
            <div className="form-group" style={nhom}>
              <label className="form-label" htmlFor="cam-loai">Loại</label>
              <select id="cam-loai" className="form-input" value={cam.loai} onChange={e => sua({ loai: e.target.value as FormCamera['loai'] })}>
                <option value="">Chưa có camera</option>
                <option value="KIOSK">Webcam tại kiosk</option>
                <option value="RTSP">Camera IP</option>
              </select>
            </div>
            {cam.loai && <>
              <div className="form-group" style={nhom}>
                <label className="form-label" htmlFor="cam-ten">Tên {sao}</label>
                <input id="cam-ten" className="form-input" maxLength={120} placeholder={cam.loai === 'RTSP' ? 'VD: Camera cổng vào' : 'VD: Webcam quầy bảo vệ'} value={cam.ten} onChange={e => sua({ ten: e.target.value })} />
              </div>
              <div className="form-group" style={nhom}>
                <label className="form-label" htmlFor="cam-chieu">Chiều</label>
                <select id="cam-chieu" className="form-input" value={cam.direction} onChange={e => sua({ direction: e.target.value as GateDirection })}>
                  <option value="IN">Vào</option>
                  <option value="OUT">Ra</option>
                </select>
              </div>
            </>}
          </div>

          {!cam.loai && <small style={{ color: 'var(--text-muted)' }}>Cổng không có camera thì chỉ mở cửa bằng tay.</small>}
          {cam.loai === 'KIOSK' && <small style={{ color: 'var(--text-muted)' }}>Mở trang Quét mặt tại cổng trên máy có webcam, chọn cổng này.</small>}

          {cam.loai === 'RTSP' && <div style={luoiO}>
            <label style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '.4rem', fontSize: '.85rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={cam.nhapUrl} onChange={e => sua({ nhapUrl: e.target.checked })} /> Nhập URL đầy đủ (camera hãng khác)
            </label>
            {cam.nhapUrl ? <div className="form-group" style={{ ...nhom, gridColumn: '1 / -1' }}>
              <label className="form-label" htmlFor="cam-url">URL RTSP {sao}</label>
              <input id="cam-url" className="form-input" maxLength={300} placeholder="rtsp://user:pass@192.168.1.10:554/..." value={cam.urlDayDu} onChange={e => sua({ urlDayDu: e.target.value })} />
              {cam.urlDayDu.includes('***') && <small style={{ color: 'var(--text-muted)' }}>Giữ nguyên *** để dùng lại mật khẩu cũ.</small>}
            </div> : <>
              <div className="form-group" style={nhom}>
                <label className="form-label" htmlFor="cam-ip">Địa chỉ IP {sao}</label>
                <input id="cam-ip" className="form-input" inputMode="decimal" placeholder="192.168.1.20" value={cam.ip} onChange={e => sua({ ip: e.target.value })} />
              </div>
              <div className="form-group" style={nhom}>
                <label className="form-label" htmlFor="cam-tk">Tài khoản {sao}</label>
                <input id="cam-tk" className="form-input" autoComplete="off" value={cam.taiKhoan} onChange={e => sua({ taiKhoan: e.target.value })} />
              </div>
              <div className="form-group" style={nhom}>
                <label className="form-label" htmlFor="cam-mk">Mật khẩu {!cam.daCoMatKhau && sao}</label>
                <input id="cam-mk" className="form-input" type="password" autoComplete="new-password" placeholder={cam.daCoMatKhau ? 'Để trống = giữ cũ' : ''} value={cam.matKhau} onChange={e => sua({ matKhau: e.target.value })} />
              </div>
              <div className="form-group" style={nhom}>
                <label className="form-label" htmlFor="cam-luong">Luồng</label>
                <select id="cam-luong" className="form-input" value={cam.luong} onChange={e => sua({ luong: e.target.value })}>
                  <option value="stream2">stream2 (nhẹ, nên dùng)</option>
                  <option value="stream1">stream1 (nét)</option>
                </select>
              </div>
              <small style={{ gridColumn: '1 / -1', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                rtsp://{cam.taiKhoan || 'user'}:***@{cam.ip || 'ip'}:554/{cam.luong}
              </small>
            </>}
          </div>}
        </div>
      </div>

      <div style={{ padding: '.85rem 1.25rem', borderTop: '1px solid var(--surface-border)', display: 'grid', gap: '.6rem' }}>
        {loi && <div role="alert" style={{ color: 'var(--danger-color)', fontSize: '.85rem' }}>{loi}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.6rem' }}>
          <button type="button" className="btn btn-secondary" disabled={dangLuu} onClick={onClose}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={dangLuu}><Save className="w-4 h-4" /> {dangLuu ? 'Đang lưu...' : laSua ? 'Lưu thay đổi' : 'Tạo cổng'}</button>
        </div>
      </div>
    </form>
  </div>;
}
