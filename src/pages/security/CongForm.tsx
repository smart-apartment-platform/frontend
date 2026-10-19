import { useEffect, useRef, useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { gatesApi, type Gate, type GateCameraInput, type GateCameraType, type GateDirection } from '../../api/gates';
import type { Door } from '../../api/doors';
import { errorText } from './shared';

/** URL đã che do backend trả: `rtsp://user:***@ip:554/streamX` → tách lại thành các ô. */
const RTSP_GHEP = /^rtsp:\/\/([^:/@]+):(.*)@([^:/@]+)(?::554)?\/(stream[12])$/;

interface DongCamera {
  /** Khóa React của dòng; camera mới chưa có id thật. */
  key: string;
  id?: string;
  ten: string;
  loai: GateCameraType;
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

let demKhoa = 0;
const khoaMoi = () => `moi-${++demKhoa}`;

function dongTrong(): DongCamera {
  return { key: khoaMoi(), ten: '', loai: 'KIOSK', direction: 'IN', ip: '', taiKhoan: '', matKhau: '', luong: 'stream2', nhapUrl: false, urlDayDu: '', daCoMatKhau: false };
}

function dongTuCamera(c: Gate['cameras'][number]): DongCamera {
  const tach = c.rtspUrl ? RTSP_GHEP.exec(c.rtspUrl) : null;
  return {
    key: c.id, id: c.id, ten: c.ten, loai: c.loai, direction: c.direction,
    ip: tach?.[3] ?? '', taiKhoan: tach?.[1] ?? '', matKhau: '', luong: tach?.[4] ?? 'stream2',
    nhapUrl: c.loai === 'RTSP' && !tach, urlDayDu: c.rtspUrl ?? '', daCoMatKhau: !!tach,
  };
}

/** Ghép URL RTSP từ một dòng; trả lỗi nếu thiếu thông tin. */
function ghepUrl(d: DongCamera): { url: string } | { loi: string } {
  if (d.nhapUrl) {
    const url = d.urlDayDu.trim();
    if (!/^rtsp:\/\/\S+$/.test(url)) return { loi: 'URL phải bắt đầu bằng rtsp:// và không có dấu cách.' };
    return { url };
  }
  const ip = d.ip.trim();
  const user = d.taiKhoan.trim();
  if (!/^[A-Za-z0-9.-]+$/.test(ip) || ip.endsWith('.')) return { loi: 'nhập địa chỉ IP của camera.' };
  if (!user) return { loi: 'nhập tài khoản camera.' };
  if (/[:/@]/.test(user)) return { loi: 'tài khoản không được chứa : / @' };
  if (!d.matKhau && !d.daCoMatKhau) return { loi: 'nhập mật khẩu camera.' };
  if (/[/@]/.test(d.matKhau)) return { loi: 'mật khẩu có / hoặc @ — dùng "Nhập URL đầy đủ" và mã hóa ký tự đó.' };
  return { url: `rtsp://${user}:${d.matKhau || '***'}@${ip}:554/${d.luong}` };
}

const nhom = { marginBottom: 0, minWidth: 0 } as const;
const sao = <span style={{ color: 'var(--danger-color)' }}>*</span>;

/**
 * Thêm/Sửa một cổng: tên, bộ cửa và các camera quét mặt (plan 2026-10-19 cổng ra vào).
 * Lưu là thay toàn bộ: dòng camera bị xóa ở đây sẽ bị xóa ở backend.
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
  const [dongs, setDongs] = useState<DongCamera[]>(() => gate ? gate.cameras.map(dongTuCamera) : [dongTrong()]);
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
  const sua = (key: string, p: Partial<DongCamera>) => setDongs(cur => cur.map(d => d.key === key ? { ...d, ...p } : d));

  async function luu(e: React.FormEvent) {
    e.preventDefault();
    setLoi('');
    const tenCong = ten.trim();
    if (!tenCong) { setLoi('Nhập tên cổng.'); return; }
    const cameras: GateCameraInput[] = [];
    for (const [i, d] of dongs.entries()) {
      const tenCam = d.ten.trim();
      if (!tenCam) { setLoi(`Camera ${i + 1}: nhập tên camera.`); return; }
      let rtspUrl: string | null = null;
      if (d.loai === 'RTSP') {
        const kq = ghepUrl(d);
        if ('loi' in kq) { setLoi(`Camera ${i + 1} (${tenCam}): ${kq.loi}`); return; }
        rtspUrl = kq.url;
      }
      cameras.push({ ...(d.id ? { id: d.id } : {}), ten: tenCam, loai: d.loai, rtspUrl, direction: d.direction });
    }
    const body = { ten: tenCong, doorId: doorId || null, cameras };
    setDangLuu(true);
    try {
      onSaved(laSua ? await gatesApi.update(gate!.id, body) : await gatesApi.create(body));
    } catch (err) { setLoi(errorText(err)); }
    finally { setDangLuu(false); }
  }

  return <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '.75rem' }}
    onClick={e => { if (e.target === e.currentTarget && !dangLuu) onClose(); }}>
    <form role="dialog" aria-modal="true" aria-labelledby="form-cong-tieu-de" onSubmit={e => void luu(e)} className="fade-in"
      style={{ background: 'var(--surface-solid)', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: 640, maxHeight: 'calc(100vh - 1.5rem)', display: 'flex', flexDirection: 'column' }}>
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

        <div style={{ display: 'grid', gap: '.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem', flexWrap: 'wrap' }}>
            <span className="form-label" style={{ margin: 0 }}>Camera quét mặt</span>
            <button type="button" className="btn btn-secondary" onClick={() => setDongs(cur => [...cur, dongTrong()])}><Plus className="w-4 h-4" /> Thêm camera</button>
          </div>
          {dongs.length === 0 && <small style={{ color: 'var(--text-muted)' }}>Chưa có camera. Cổng không có camera thì chỉ mở cửa bằng tay.</small>}
          {dongs.map((d, i) => <div key={d.key} role="group" aria-label={`Camera ${i + 1}`} style={{ border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', padding: '.75rem', margin: 0, display: 'grid', gap: '.75rem', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem' }}>
              <b style={{ fontSize: '.85rem' }}>Camera {i + 1}</b>
              <button type="button" className="btn-icon" aria-label={`Bỏ camera ${i + 1}`} title="Bỏ camera này" style={{ color: 'var(--danger-color)' }}
                onClick={() => setDongs(cur => cur.filter(x => x.key !== d.key))}><Trash2 className="w-4 h-4" /></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '.75rem' }}>
              <div className="form-group" style={nhom}>
                <label className="form-label" htmlFor={`cam-ten-${d.key}`}>Tên {sao}</label>
                <input id={`cam-ten-${d.key}`} className="form-input" maxLength={120} placeholder={d.loai === 'RTSP' ? 'VD: Camera cổng vào' : 'VD: Webcam quầy bảo vệ'} value={d.ten} onChange={e => sua(d.key, { ten: e.target.value })} />
              </div>
              <div className="form-group" style={nhom}>
                <label className="form-label" htmlFor={`cam-loai-${d.key}`}>Loại</label>
                <select id={`cam-loai-${d.key}`} className="form-input" value={d.loai} onChange={e => sua(d.key, { loai: e.target.value as GateCameraType })}>
                  <option value="KIOSK">Webcam tại kiosk</option>
                  <option value="RTSP">Camera IP</option>
                </select>
              </div>
              <div className="form-group" style={nhom}>
                <label className="form-label" htmlFor={`cam-chieu-${d.key}`}>Chiều</label>
                <select id={`cam-chieu-${d.key}`} className="form-input" value={d.direction} onChange={e => sua(d.key, { direction: e.target.value as GateDirection })}>
                  <option value="IN">Vào</option>
                  <option value="OUT">Ra</option>
                </select>
              </div>
            </div>

            {d.loai === 'KIOSK' && <small style={{ color: 'var(--text-muted)' }}>Mở trang Quét mặt tại cổng trên máy có webcam, chọn cổng này.</small>}

            {d.loai === 'RTSP' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '.75rem' }}>
              <label style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '.4rem', fontSize: '.85rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={d.nhapUrl} onChange={e => sua(d.key, { nhapUrl: e.target.checked })} /> Nhập URL đầy đủ (camera hãng khác)
              </label>
              {d.nhapUrl ? <div className="form-group" style={{ ...nhom, gridColumn: '1 / -1' }}>
                <label className="form-label" htmlFor={`cam-url-${d.key}`}>URL RTSP {sao}</label>
                <input id={`cam-url-${d.key}`} className="form-input" maxLength={300} placeholder="rtsp://user:pass@192.168.1.10:554/..." value={d.urlDayDu} onChange={e => sua(d.key, { urlDayDu: e.target.value })} />
                {d.urlDayDu.includes('***') && <small style={{ color: 'var(--text-muted)' }}>Giữ nguyên *** để dùng lại mật khẩu cũ.</small>}
              </div> : <>
                <div className="form-group" style={nhom}>
                  <label className="form-label" htmlFor={`cam-ip-${d.key}`}>Địa chỉ IP {sao}</label>
                  <input id={`cam-ip-${d.key}`} className="form-input" inputMode="decimal" placeholder="192.168.1.20" value={d.ip} onChange={e => sua(d.key, { ip: e.target.value })} />
                </div>
                <div className="form-group" style={nhom}>
                  <label className="form-label" htmlFor={`cam-tk-${d.key}`}>Tài khoản {sao}</label>
                  <input id={`cam-tk-${d.key}`} className="form-input" autoComplete="off" value={d.taiKhoan} onChange={e => sua(d.key, { taiKhoan: e.target.value })} />
                </div>
                <div className="form-group" style={nhom}>
                  <label className="form-label" htmlFor={`cam-mk-${d.key}`}>Mật khẩu {!d.daCoMatKhau && sao}</label>
                  <input id={`cam-mk-${d.key}`} className="form-input" type="password" autoComplete="new-password" placeholder={d.daCoMatKhau ? 'Để trống = giữ cũ' : ''} value={d.matKhau} onChange={e => sua(d.key, { matKhau: e.target.value })} />
                </div>
                <div className="form-group" style={nhom}>
                  <label className="form-label" htmlFor={`cam-luong-${d.key}`}>Luồng</label>
                  <select id={`cam-luong-${d.key}`} className="form-input" value={d.luong} onChange={e => sua(d.key, { luong: e.target.value })}>
                    <option value="stream2">stream2 (nhẹ, nên dùng)</option>
                    <option value="stream1">stream1 (nét)</option>
                  </select>
                </div>
                <small style={{ gridColumn: '1 / -1', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                  rtsp://{d.taiKhoan || 'user'}:***@{d.ip || 'ip'}:554/{d.luong}
                </small>
              </>}
            </div>}
          </div>)}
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
