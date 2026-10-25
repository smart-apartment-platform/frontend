import { useCallback, useEffect, useState } from 'react';
import { Clock, Edit, Moon, Plus, Power, RefreshCw } from 'lucide-react';
import { patrolAdminApi, type CaTruc } from '../../api/patrol';
import { ApiError } from '../../api/client';
import { Alert, Badge, EmptyState, Field, LoadingState, Modal, useConfirm, useToast } from '../../components/ui';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');
const hhmm = (t: string) => t.slice(0, 5);

type FormCa = { id: string | null; ten: string; bd: string; kt: string };

export function CaTrucTab({ chiXem }: { chiXem: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [ca, setCa] = useState<CaTruc[]>([]);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState<string | null>(null);
  // Form thêm (id null) hoặc sửa một ca.
  const [form, setForm] = useState<FormCa | null>(null);
  const [dangLuu, setDangLuu] = useState(false);

  const tai = useCallback(async () => {
    setDangTai(true); setLoi(null);
    try { setCa(await patrolAdminApi.shifts()); } catch (e) { setLoi(loiCua(e)); } finally { setDangTai(false); }
  }, []);
  useEffect(() => { void tai(); }, [tai]);

  const lam = async (viec: () => Promise<unknown>, xong: string) => {
    try { await viec(); toast.success(xong); await tai(); return true; } catch (e) { toast.error(loiCua(e)); return false; }
  };

  const luu = async () => {
    if (!form) return;
    const c = ca.find(x => x.id === form.id);
    setDangLuu(true);
    const ok = await lam(
      () => c
        ? patrolAdminApi.updateShift(c.id, { ten: form.ten, gioBatDau: form.bd, gioKetThuc: form.kt, dangDung: c.dangDung })
        : patrolAdminApi.createShift({ ten: form.ten, gioBatDau: form.bd, gioKetThuc: form.kt }),
      c ? 'Đã cập nhật ca trực.' : 'Đã thêm ca trực.');
    setDangLuu(false);
    if (ok) setForm(null);
  };

  const batTat = async (c: CaTruc) => {
    if (c.dangDung && !(await confirm({
      title: `Tắt ca ${c.ten}?`,
      message: 'Ca đã tắt không dùng được cho phân công mới. Có thể bật lại sau.',
      confirmText: 'Tắt ca', tone: 'danger',
    }))) return;
    await lam(() => c.dangDung
      ? patrolAdminApi.disableShift(c.id)
      : patrolAdminApi.updateShift(c.id, { ten: c.ten, gioBatDau: hhmm(c.gioBatDau), gioKetThuc: hhmm(c.gioKetThuc), dangDung: true }),
    c.dangDung ? 'Đã tắt ca trực.' : 'Đã bật lại ca trực.');
  };

  const moThem = () => setForm({ id: null, ten: '', bd: '06:00', kt: '14:00' });
  const hopLe = !!form && !!form.ten.trim() && !!form.bd && !!form.kt;

  return (
    <div className="stack">
      {form && (
        <Modal title={form.id ? 'Sửa ca trực' : 'Thêm ca trực'} icon={<Clock className="w-5 h-5 text-accent" />} width={460}
          onClose={() => { if (!dangLuu) setForm(null); }}
          footer={<>
            <button type="button" className="btn btn-secondary" onClick={() => setForm(null)} disabled={dangLuu}>Hủy</button>
            <button type="submit" form="form-ca-truc" className="btn btn-primary" disabled={!hopLe || dangLuu}>{dangLuu ? 'Đang lưu…' : 'Lưu'}</button>
          </>}>
          <form id="form-ca-truc" onSubmit={e => { e.preventDefault(); if (hopLe) void luu(); }}>
            <Field label="Tên ca" htmlFor="ca-ten" required>
              <input id="ca-ten" className="form-input" placeholder="vd Sáng" value={form.ten} onChange={e => setForm({ ...form, ten: e.target.value })} required />
            </Field>
            <div className="form-grid">
              <Field label="Giờ bắt đầu" htmlFor="ca-bd" required>
                <input id="ca-bd" className="form-input" type="time" value={form.bd} onChange={e => setForm({ ...form, bd: e.target.value })} required />
              </Field>
              <Field label="Giờ kết thúc" htmlFor="ca-kt" required>
                <input id="ca-kt" className="form-input" type="time" value={form.kt} onChange={e => setForm({ ...form, kt: e.target.value })} required />
              </Field>
            </div>
            <div className="form-hint">Giờ kết thúc nhỏ hơn giờ bắt đầu = ca qua đêm.</div>
          </form>
        </Modal>
      )}

      <div className="toolbar">
        <span className="text-sm text-muted">{ca.length} ca trực</span>
        <button type="button" className="btn-icon ml-auto" onClick={() => void tai()} disabled={dangTai} aria-label="Tải lại danh sách ca" title="Tải lại">
          <RefreshCw className={`w-4 h-4 ${dangTai ? 'spin' : ''}`} />
        </button>
        {!chiXem && <button type="button" className="btn btn-primary" onClick={moThem}><Plus className="w-4 h-4" /> Thêm ca</button>}
      </div>

      {loi && !dangTai ? (
        <Alert tone="danger" title="Không tải được danh sách ca trực"
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void tai()}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
          {loi}
        </Alert>
      ) : dangTai && ca.length === 0 ? (
        <div className="panel"><LoadingState label="Đang tải ca trực…" /></div>
      ) : ca.length === 0 ? (
        <div className="panel">
          <EmptyState icon={<Clock className="w-5 h-5" />} title="Chưa có ca trực"
            description={chiXem ? 'Quản trị viên chưa tạo ca trực nào.' : 'Tạo ca trực (vd Sáng 06:00–14:00) để bắt đầu phân công bảo vệ.'}
            action={!chiXem && <button type="button" className="btn btn-primary btn-sm" onClick={moThem}><Plus className="w-4 h-4" /> Thêm ca</button>} />
        </div>
      ) : (
        <div className="table-container panel">
          <table>
            <thead><tr><th>Ca</th><th>Giờ</th><th>Trạng thái</th>{!chiXem && <th className="actions">Thao tác</th>}</tr></thead>
            <tbody>{ca.map(c => (
              <tr key={c.id} className={c.dangDung ? '' : 'tt-off'}>
                <td className="font-semibold">{c.ten}</td>
                <td className="tabular nowrap">
                  {hhmm(c.gioBatDau)} – {hhmm(c.gioKetThuc)}
                  {c.quaDem && <span className="cell-sub"><Moon className="w-3 h-3" /> Qua đêm</span>}
                </td>
                <td>{c.dangDung ? <Badge tone="success" dot>Đang dùng</Badge> : <Badge tone="neutral" dot>Đã tắt</Badge>}</td>
                {!chiXem && <td className="actions">
                  <button type="button" className="btn-icon" aria-label={`Sửa ca ${c.ten}`} title="Sửa"
                    onClick={() => setForm({ id: c.id, ten: c.ten, bd: hhmm(c.gioBatDau), kt: hhmm(c.gioKetThuc) })}><Edit className="w-4 h-4" /></button>
                  <button type="button" className={`btn-icon ${c.dangDung ? 'danger' : ''}`} aria-label={`${c.dangDung ? 'Tắt' : 'Bật'} ca ${c.ten}`}
                    title={c.dangDung ? 'Tắt' : 'Bật lại'} onClick={() => void batTat(c)}><Power className="w-4 h-4" /></button>
                </td>}
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
