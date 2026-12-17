import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck, Siren } from 'lucide-react';
import { ALERT_LABEL, alertSubject, alertsApi, type SecurityAlert } from '../../api/alerts';
import { REALTIME_ALERT_NEW, REALTIME_ALERT_UPDATE } from '../../realtime/realtime';
import { useRealtime } from '../../realtime/useRealtime';
import { NAV_BADGES_REFRESH } from '../../components/useNavBadges';
import { Alert, Badge, EmptyState, Panel, Skeleton, StatCard } from '../../components/ui';
import { useQuyen } from '../../auth/useQuyen';
import { errorText, timeText, useSecurityOutlet } from './shared';

/** Số cảnh báo vừa chốt trong ca còn hiện mờ bên dưới (chỉ trên máy này, không gọi API). */
const GIU_DA_XU_LY = 5;

/**
 * Cảnh báo máy sinh tại cổng (spec 2026-10-06 mục 8). Danh sách MOI cập nhật tại chỗ theo
 * bản tin realtime; nối lại WebSocket hoặc bấm Làm mới thì tải lại toàn bộ.
 */
export function CanhBaoTab() {
  const { refreshKey, notify, ngoaiCa } = useSecurityOutlet();
  // Không có quyền INCIDENT_HANDLE (ban quản lý chưa được cấp) thì chỉ theo dõi: không có ô
  // ghi chú, nút chốt, hay thẻ "đã chốt trong ca". Ca trực chỉ khóa người chỉ có SECURITY.
  const chiTheoDoi = !useQuyen().co('INCIDENT_HANDLE');
  const [items, setItems] = useState<SecurityAlert[]>([]);
  const [ghiChu, setGhiChu] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loi, setLoi] = useState('');
  /** Cảnh báo vừa tới qua realtime khi tab đang mở — viền nổi bật để bảo vệ nhìn thấy ngay. */
  const [moiToi, setMoiToi] = useState<Set<string>>(new Set());
  const [daXuLy, setDaXuLy] = useState<Array<SecurityAlert & { cach: 'xuLy' | 'chuyenSuCo' }>>([]);
  const [soDaChot, setSoDaChot] = useState(0);

  const load = useCallback(async () => {
    try { setItems(await alertsApi.list('MOI')); setLoi(''); }
    catch (err) { setLoi(errorText(err)); }
    finally { setLoaded(true); }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey
  useEffect(() => { void load(); }, [refreshKey]);

  // [PL2 T08 - Trần Đoàn Khỏe] Theo dõi cảnh báo mới và thay đổi trạng thái theo thời gian thực.
  useRealtime(REALTIME_ALERT_NEW, (data) => {
    const a = data as SecurityAlert;
    // Bỏ bản cùng ID trước khi đưa bản mới lên đầu để một cảnh báo nhận hai lần chỉ hiện một lần.
    setItems(cur => [a, ...cur.filter(x => x.id !== a.id)]);
    setMoiToi(cur => new Set(cur).add(a.id));
  }, () => void load());
  useRealtime(REALTIME_ALERT_UPDATE, (data) => {
    const a = data as SecurityAlert;
    // Khi trạng thái đổi, chỉ gỡ cảnh báo khỏi danh sách cần xử lý trên màn hình.
    if (a.trangThai !== 'MOI') setItems(cur => cur.filter(x => x.id !== a.id));
  });

  async function chot(a: SecurityAlert, cach: 'xuLy' | 'chuyenSuCo') {
    setBusy(a.id);
    try {
      // Tùy lựa chọn của bảo vệ, gửi ghi chú của đúng cảnh báo để đánh dấu đã xử lý hoặc chuyển thành sự cố.
      await (cach === 'xuLy' ? alertsApi.xuLy(a.id, ghiChu[a.id] ?? '') : alertsApi.chuyenSuCo(a.id, ghiChu[a.id] ?? ''));
      setItems(cur => cur.filter(x => x.id !== a.id));
      setDaXuLy(cur => [{ ...a, cach }, ...cur.filter(x => x.id !== a.id)].slice(0, GIU_DA_XU_LY));
      setSoDaChot(n => n + 1);
      // Báo cho thanh điều hướng tải lại số cảnh báo còn chờ sau khi máy chủ ghi nhận thao tác.
      window.dispatchEvent(new Event(NAV_BADGES_REFRESH));
      notify(cach === 'xuLy' ? 'Đã đánh dấu xử lý cảnh báo.' : 'Đã chuyển cảnh báo thành sự cố.');
    } catch (err) {
      notify(errorText(err), 'error');
      void load();
    } finally { setBusy(null); }
  }

  const soCao = items.filter(a => a.mucDo === 'CAO').length;

  return <div className="stack-lg">
    <div className="sec-stat-grid">
      <StatCard icon={<ShieldAlert className="w-5 h-5" />} tone={items.length > 0 ? 'danger' : 'success'} label="Cảnh báo chưa xử lý" value={loaded ? items.length : '—'} />
      <StatCard icon={<Siren className="w-5 h-5" />} tone={soCao > 0 ? 'danger' : 'primary'} label="Mức độ cao" value={loaded ? soCao : '—'} hint="Người lạ, không đủ quyền…" />
      {!chiTheoDoi && <StatCard icon={<CheckCircle2 className="w-5 h-5" />} tone="success" label="Đã chốt trong ca này" value={soDaChot} hint="Tính trên máy này" />}
    </div>

    <Panel title="Cảnh báo chưa xử lý" icon={<ShieldAlert className="w-4 h-4 text-danger" />} actions={items.length > 0 && <Badge tone="danger" dot>{items.length} mới</Badge>}>
      <p className="text-sm text-muted mb-4">Hệ thống tự sinh khi từ chối ở cổng: người lạ, xe chưa đăng ký, không đủ quyền. Lặp lại trong 60 giây được gộp thành một dòng.</p>
      {loi && <div className="mb-4"><Alert tone="danger" title="Không tải được cảnh báo" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>{loi}</Alert></div>}
      {!loaded ? <Skeleton lines={4} />
        : items.length === 0 ? !loi && <EmptyState icon={<ShieldCheck className="w-5 h-5" />} title="Không có cảnh báo mới" description="Cảnh báo mới từ cổng sẽ tự hiện ở đây, không cần tải lại." />
        : <div className="stack-sm">
          {items.map(a => <div key={a.id} className={`alert-item ${a.mucDo === 'CAO' ? 'is-high' : ''} ${moiToi.has(a.id) ? 'is-fresh' : ''}`}>
            <div className="row justify-between">
              <span className="alert-item-title">{ALERT_LABEL[a.loai]}{a.soLan > 1 ? ` · ${a.soLan} lần` : ''}</span>
              <span className="row sec-tight text-xs text-muted">
                {moiToi.has(a.id) && <Badge tone="danger">Vừa tới</Badge>}
                {a.cong ?? 'Không rõ cổng'} · {timeText(a.lanCuoi)}
              </span>
            </div>
            <div className="text-sm">{alertSubject(a)}{a.canHo ? ` · ${a.canHo}` : ''} — {a.moTa}</div>
            {!chiTheoDoi && <div className="row">
              <input className="form-input sec-grow" aria-label={`Ghi chú xử lý cảnh báo ${ALERT_LABEL[a.loai]}`} placeholder="Ghi chú (không bắt buộc)" value={ghiChu[a.id] ?? ''} onChange={e => setGhiChu(g => ({ ...g, [a.id]: e.target.value }))} />
              <button className="btn btn-success" disabled={busy === a.id || ngoaiCa} onClick={() => void chot(a, 'xuLy')}><CheckCircle2 className="w-4 h-4" /> Đã xử lý</button>
              <button className="btn btn-outline-danger" disabled={busy === a.id || ngoaiCa} onClick={() => void chot(a, 'chuyenSuCo')}><Siren className="w-4 h-4" /> Chuyển thành sự cố</button>
            </div>}
          </div>)}
        </div>}
    </Panel>

    {daXuLy.length > 0 && <Panel title="Vừa xử lý trong ca" icon={<CheckCircle2 className="w-4 h-4 text-success" />}>
      <div className="stack-sm">
        {daXuLy.map(a => <div key={a.id} className="alert-item is-done">
          <div className="row justify-between">
            <span className="alert-item-title">{ALERT_LABEL[a.loai]} — {alertSubject(a)}{a.canHo ? ` · ${a.canHo}` : ''}</span>
            <Badge tone={a.cach === 'xuLy' ? 'success' : 'warning'}>{a.cach === 'xuLy' ? 'Đã xử lý' : 'Đã chuyển sự cố'}</Badge>
          </div>
        </div>)}
      </div>
    </Panel>}
  </div>;
}
