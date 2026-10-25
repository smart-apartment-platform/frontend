import { useCallback, useEffect, useState } from 'react';
import { Edit, ListChecks, MapPin, Plus, Power, RefreshCw } from 'lucide-react';
import { patrolAdminApi, type DiemKiemTra, type KhuVuc } from '../../api/patrol';
import { ApiError } from '../../api/client';
import { Alert, Badge, EmptyState, Field, LoadingState, Modal, Panel, Skeleton, useConfirm, useToast } from '../../components/ui';
import '../../styles/tuan-tra.css';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');

/** Form khu vực: id null = thêm mới. */
type FormKv = { id: string | null; ten: string; moTa: string };
/** Form điểm kiểm tra: id null = thêm mới; thuTu hiển thị từ 1. */
type FormDiem = { id: string | null; ten: string; huongDan: string; thuTu: string };

export function KhuVucTab({ chiXem }: { chiXem: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [khuVuc, setKhuVuc] = useState<KhuVuc[]>([]);
  const [chon, setChon] = useState<string | null>(null);
  const [diem, setDiem] = useState<DiemKiemTra[]>([]);
  const [dangTaiKv, setDangTaiKv] = useState(true);
  const [dangTaiDiem, setDangTaiDiem] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [loiDiem, setLoiDiem] = useState<string | null>(null);
  const [formKv, setFormKv] = useState<FormKv | null>(null);
  const [formDiem, setFormDiem] = useState<FormDiem | null>(null);
  const [dangLuu, setDangLuu] = useState(false);

  const taiKhuVuc = useCallback(async () => {
    setDangTaiKv(true); setLoi(null);
    try {
      const ds = await patrolAdminApi.zones();
      setKhuVuc(ds);
      setChon(c => c ?? ds[0]?.id ?? null);
    } catch (e) { setLoi(loiCua(e)); } finally { setDangTaiKv(false); }
  }, []);

  const taiDiem = useCallback(async (id: string) => {
    setDangTaiDiem(true); setLoiDiem(null);
    try { setDiem(await patrolAdminApi.checkpoints(id)); } catch (e) { setLoiDiem(loiCua(e)); } finally { setDangTaiDiem(false); }
  }, []);

  useEffect(() => { void taiKhuVuc(); }, [taiKhuVuc]);
  useEffect(() => { if (chon) void taiDiem(chon); else setDiem([]); }, [chon, taiDiem]);

  const lam = async (viec: () => Promise<unknown>, xong: string) => {
    try { await viec(); toast.success(xong); await taiKhuVuc(); if (chon) await taiDiem(chon); return true; }
    catch (e) { toast.error(loiCua(e)); return false; }
  };

  const kvDangChon = khuVuc.find(k => k.id === chon);

  const luuKv = async () => {
    if (!formKv) return;
    const kv = khuVuc.find(k => k.id === formKv.id);
    setDangLuu(true);
    const ok = await lam(
      () => kv
        ? patrolAdminApi.updateZone(kv.id, { ten: formKv.ten, moTa: formKv.moTa || null, dangDung: kv.dangDung })
        : patrolAdminApi.createZone({ ten: formKv.ten, moTa: formKv.moTa || null }),
      kv ? 'Đã cập nhật khu vực.' : 'Đã thêm khu vực.');
    setDangLuu(false);
    if (ok) setFormKv(null);
  };

  const luuDiem = async () => {
    if (!formDiem || !kvDangChon) return;
    const d = diem.find(x => x.id === formDiem.id);
    setDangLuu(true);
    const ok = await lam(
      () => d
        ? patrolAdminApi.updateCheckpoint(d.id, {
          ten: formDiem.ten, huongDan: formDiem.huongDan || null,
          thuTu: Math.max(0, Number(formDiem.thuTu) - 1), dangDung: d.dangDung,
        })
        : patrolAdminApi.createCheckpoint(kvDangChon.id, { ten: formDiem.ten, huongDan: formDiem.huongDan || null, thuTu: diem.length }),
      d ? 'Đã cập nhật điểm kiểm tra.' : 'Đã thêm điểm kiểm tra.');
    setDangLuu(false);
    if (ok) setFormDiem(null);
  };

  const batTatKv = async (kv: KhuVuc) => {
    if (kv.dangDung && !(await confirm({
      title: `Tắt khu vực ${kv.ten}?`,
      message: 'Khu vực đã tắt không dùng được cho phân công mới. Có thể bật lại sau.',
      confirmText: 'Tắt khu vực', tone: 'danger',
    }))) return;
    await lam(() => kv.dangDung
      ? patrolAdminApi.disableZone(kv.id)
      : patrolAdminApi.updateZone(kv.id, { ten: kv.ten, moTa: kv.moTa, dangDung: true }),
    kv.dangDung ? 'Đã tắt khu vực.' : 'Đã bật lại khu vực.');
  };

  const batTatDiem = (d: DiemKiemTra) => void lam(() => d.dangDung
    ? patrolAdminApi.disableCheckpoint(d.id)
    : patrolAdminApi.updateCheckpoint(d.id, { ten: d.ten, huongDan: d.huongDan, thuTu: d.thuTu, dangDung: true }),
  d.dangDung ? 'Đã tắt điểm kiểm tra.' : 'Đã bật lại điểm kiểm tra.');

  const moThemKv = () => setFormKv({ id: null, ten: '', moTa: '' });
  const moThemDiem = () => setFormDiem({ id: null, ten: '', huongDan: '', thuTu: '' });
  const kvHopLe = !!formKv?.ten.trim();
  const diemHopLe = !!formDiem?.ten.trim() && (formDiem.id === null || formDiem.thuTu !== '');

  const nutTaiLai = (
    <button type="button" className="btn-icon" onClick={() => void taiKhuVuc()} disabled={dangTaiKv} aria-label="Tải lại khu vực" title="Tải lại">
      <RefreshCw className={`w-4 h-4 ${dangTaiKv ? 'spin' : ''}`} />
    </button>
  );

  return (
    <>
      {formKv && (
        <Modal title={formKv.id ? 'Sửa khu vực' : 'Thêm khu vực'} icon={<MapPin className="w-5 h-5 text-accent" />} width={480}
          onClose={() => { if (!dangLuu) setFormKv(null); }}
          footer={<>
            <button type="button" className="btn btn-secondary" onClick={() => setFormKv(null)} disabled={dangLuu}>Hủy</button>
            <button type="submit" form="form-khu-vuc" className="btn btn-primary" disabled={!kvHopLe || dangLuu}>{dangLuu ? 'Đang lưu…' : 'Lưu'}</button>
          </>}>
          <form id="form-khu-vuc" onSubmit={e => { e.preventDefault(); if (kvHopLe) void luuKv(); }}>
            <Field label="Tên khu vực" htmlFor="kv-ten" required>
              <input id="kv-ten" className="form-input" placeholder="vd Tầng hầm B1" value={formKv.ten} onChange={e => setFormKv({ ...formKv, ten: e.target.value })} required />
            </Field>
            <Field label="Mô tả" htmlFor="kv-mo-ta">
              <input id="kv-mo-ta" className="form-input" value={formKv.moTa} onChange={e => setFormKv({ ...formKv, moTa: e.target.value })} />
            </Field>
          </form>
        </Modal>
      )}

      {formDiem && kvDangChon && (
        <Modal title={formDiem.id ? 'Sửa điểm kiểm tra' : `Thêm điểm kiểm tra — ${kvDangChon.ten}`} icon={<ListChecks className="w-5 h-5 text-accent" />} width={520}
          onClose={() => { if (!dangLuu) setFormDiem(null); }}
          footer={<>
            <button type="button" className="btn btn-secondary" onClick={() => setFormDiem(null)} disabled={dangLuu}>Hủy</button>
            <button type="submit" form="form-diem" className="btn btn-primary" disabled={!diemHopLe || dangLuu}>{dangLuu ? 'Đang lưu…' : 'Lưu'}</button>
          </>}>
          <form id="form-diem" onSubmit={e => { e.preventDefault(); if (diemHopLe) void luuDiem(); }}>
            <Field label="Tên điểm" htmlFor="diem-ten" required>
              <input id="diem-ten" className="form-input" placeholder="vd Bình chữa cháy cột 3" value={formDiem.ten} onChange={e => setFormDiem({ ...formDiem, ten: e.target.value })} required />
            </Field>
            <Field label="Hướng dẫn kiểm tra" htmlFor="diem-hd">
              <input id="diem-hd" className="form-input" value={formDiem.huongDan} onChange={e => setFormDiem({ ...formDiem, huongDan: e.target.value })} />
            </Field>
            {formDiem.id ? (
              <Field label="Thứ tự" htmlFor="diem-thu-tu" required hint="Vị trí của điểm trong checklist, bắt đầu từ 1.">
                <input id="diem-thu-tu" className="form-input" type="number" min={1} value={formDiem.thuTu} onChange={e => setFormDiem({ ...formDiem, thuTu: e.target.value })} />
              </Field>
            ) : <div className="form-hint">Điểm mới được thêm vào cuối checklist.</div>}
          </form>
        </Modal>
      )}

      <div className="tt-zone-layout">
        <Panel title="Khu vực" icon={<MapPin className="w-5 h-5 text-accent" />}
          actions={<>{nutTaiLai}{!chiXem && <button type="button" className="btn btn-primary btn-sm" onClick={moThemKv}><Plus className="w-4 h-4" /> Thêm</button>}</>}>
          {loi && !dangTaiKv ? (
            <Alert tone="danger" title="Không tải được khu vực"
              action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void taiKhuVuc()}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
              {loi}
            </Alert>
          ) : dangTaiKv && khuVuc.length === 0 ? (
            <Skeleton lines={4} />
          ) : khuVuc.length === 0 ? (
            <EmptyState icon={<MapPin className="w-5 h-5" />} title="Chưa có khu vực"
              description={chiXem ? 'Quản trị viên chưa tạo khu vực tuần tra.' : 'Thêm khu vực tuần tra (vd Tầng hầm B1), rồi thêm các điểm cần kiểm tra.'} />
          ) : (
            <div className="tt-zone-list">
              {khuVuc.map(k => (
                <button key={k.id} type="button" aria-pressed={k.id === chon}
                  className={`tt-zone-item ${k.dangDung ? '' : 'tt-off'}`}
                  onClick={() => { setChon(k.id); setFormKv(null); setFormDiem(null); }}>
                  <span className="truncate font-medium">{k.ten}</span>
                  <span className="text-xs text-muted nowrap">{k.dangDung ? `${k.soDiem} điểm` : 'Đã tắt'}</span>
                </button>
              ))}
            </div>
          )}
        </Panel>

        <Panel title={<>Điểm kiểm tra{kvDangChon && <span className="text-muted font-medium"> — {kvDangChon.ten}</span>}</>}
          icon={<ListChecks className="w-5 h-5 text-accent" />}
          actions={!chiXem && kvDangChon && <>
            <button type="button" className="btn-icon" aria-label={`Sửa khu vực ${kvDangChon.ten}`} title="Sửa khu vực"
              onClick={() => setFormKv({ id: kvDangChon.id, ten: kvDangChon.ten, moTa: kvDangChon.moTa ?? '' })}><Edit className="w-4 h-4" /></button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void batTatKv(kvDangChon)}>
              <Power className="w-4 h-4" /> {kvDangChon.dangDung ? 'Tắt khu vực' : 'Bật lại khu vực'}
            </button>
            {kvDangChon.dangDung && <button type="button" className="btn btn-primary btn-sm" onClick={moThemDiem}><Plus className="w-4 h-4" /> Thêm điểm</button>}
          </>}
          flush>
          {!kvDangChon ? (
            <EmptyState icon={<ListChecks className="w-5 h-5" />} title="Chọn một khu vực" description="Chọn khu vực bên trái để xem các điểm kiểm tra." />
          ) : loiDiem && !dangTaiDiem ? (
            <div className="panel-body">
              <Alert tone="danger" title="Không tải được điểm kiểm tra"
                action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void taiDiem(kvDangChon.id)}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
                {loiDiem}
              </Alert>
            </div>
          ) : dangTaiDiem && diem.length === 0 ? (
            <LoadingState label="Đang tải điểm kiểm tra…" />
          ) : diem.length === 0 ? (
            <EmptyState icon={<ListChecks className="w-5 h-5" />} title="Khu vực chưa có điểm kiểm tra"
              description={kvDangChon.dangDung ? 'Thêm các điểm bảo vệ cần kiểm tra khi tuần tra khu vực này.' : 'Khu vực đang tắt — bật lại để thêm điểm.'}
              action={!chiXem && kvDangChon.dangDung && <button type="button" className="btn btn-primary btn-sm" onClick={moThemDiem}><Plus className="w-4 h-4" /> Thêm điểm</button>} />
          ) : (
            <div className="table-container">
              <table>
                <thead><tr><th>#</th><th>Điểm</th><th>Hướng dẫn</th><th>Trạng thái</th>{!chiXem && <th className="actions">Thao tác</th>}</tr></thead>
                <tbody>{diem.map(d => (
                  <tr key={d.id} className={d.dangDung ? '' : 'tt-off'}>
                    <td className="tabular">{d.thuTu + 1}</td>
                    <td className="font-semibold">{d.ten}</td>
                    <td className="text-sm text-secondary">{d.huongDan || '—'}</td>
                    <td>{d.dangDung ? <Badge tone="success" dot>Đang dùng</Badge> : <Badge tone="neutral" dot>Đã tắt</Badge>}</td>
                    {!chiXem && <td className="actions">
                      <button type="button" className="btn-icon" aria-label={`Sửa điểm ${d.ten}`} title="Sửa"
                        onClick={() => setFormDiem({ id: d.id, ten: d.ten, huongDan: d.huongDan ?? '', thuTu: String(d.thuTu + 1) })}><Edit className="w-4 h-4" /></button>
                      <button type="button" className={`btn-icon ${d.dangDung ? 'danger' : ''}`} aria-label={`${d.dangDung ? 'Tắt' : 'Bật'} điểm ${d.ten}`}
                        title={d.dangDung ? 'Tắt' : 'Bật lại'} onClick={() => batTatDiem(d)}><Power className="w-4 h-4" /></button>
                    </td>}
                  </tr>))}</tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
