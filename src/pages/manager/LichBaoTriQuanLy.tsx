import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarClock, Plus, RefreshCw, XCircle } from 'lucide-react';
import { lichBaoTriApi, type LichBaoTri, type LichBaoTriInput, type LoaiLich, type PhamViLich } from '../../api/manager';
import { LOAI_LICH, dangDienRa, khoangGioText, nhanLoaiLich, phamViText } from '../../components/lichBaoTriNhan';
import { Alert, Badge, EmptyState, Field, LoadingState, Panel, useConfirm, useToast, type Tone } from '../../components/ui';

const trong = { loai: 'BAO_TRI' as LoaiLich, tieuDe: '', noiDung: '', batDau: '', ketThuc: '', phamVi: 'TOAN_TOA' as PhamViLich, toa: '', apartmentCode: '' };

function trangThai(l: LichBaoTri, now: number): { text: string; tone: Tone } {
  if (l.huyLuc != null) return { text: 'Đã hủy', tone: 'neutral' };
  if (new Date(l.ketThuc).getTime() < now) return { text: 'Đã qua', tone: 'neutral' };
  if (dangDienRa(l, now)) return { text: 'Đang diễn ra', tone: 'warning' };
  return { text: 'Sắp tới', tone: 'success' };
}

/** Quản lý: đăng lịch bảo trì / cắt điện / cắt nước và hủy lịch; cư dân nhận thông báo theo phạm vi. */
export function LichBaoTriQuanLy() {
  const [ds, setDs] = useState<LichBaoTri[]>([]);
  const [form, setForm] = useState(trong);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const toast = useToast();
  const confirm = useConfirm();

  const tai = useCallback(async () => {
    setLoadError('');
    try { setDs(await lichBaoTriApi.danhSach()); } catch (err) { setLoadError(err instanceof Error ? err.message : 'Không tải được lịch.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void tai(); }, [tai]);

  async function gui(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setFormError('');
    try {
      const input: LichBaoTriInput = {
        loai: form.loai, tieuDe: form.tieuDe.trim(), noiDung: form.noiDung.trim() || undefined,
        batDau: new Date(form.batDau).toISOString(), ketThuc: new Date(form.ketThuc).toISOString(),
        phamVi: form.phamVi,
        toa: form.phamVi === 'TOA' ? form.toa.trim() : undefined,
        apartmentCode: form.phamVi === 'CAN_HO' ? form.apartmentCode.trim() : undefined,
      };
      await lichBaoTriApi.tao(input);
      setForm(trong);
      toast.success('Đã đăng lịch và gửi thông báo đến cư dân.');
      await tai();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo lịch.');
    } finally {
      setSaving(false);
    }
  }

  async function huy(l: LichBaoTri) {
    if (!(await confirm({
      title: `Hủy lịch "${l.tieuDe}"?`,
      message: 'Cư dân trong phạm vi sẽ nhận thông báo hủy.',
      confirmText: 'Hủy lịch', cancelText: 'Không', tone: 'danger',
    }))) return;
    try { await lichBaoTriApi.huy(l.id); toast.success('Đã hủy lịch.'); await tai(); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Không thể hủy lịch.'); }
  }

  const now = Date.now();
  return <div className="stack-lg">
    <Panel title="Đăng lịch bảo trì / cắt điện / cắt nước" icon={<CalendarClock className="w-4 h-4 text-accent" />}>
      <p className="text-sm text-muted mb-4">Đăng lịch theo toàn tòa nhà, theo tòa hoặc theo căn hộ; cư dân được thông báo ngay.</p>
      <form onSubmit={gui} className="form-grid">
        <Field label="Loại" htmlFor="lbt-loai">
          <select id="lbt-loai" className="form-input" value={form.loai} onChange={e => setForm({ ...form, loai: e.target.value as LoaiLich })}>{LOAI_LICH.map(l => <option key={l.ma} value={l.ma}>{l.nhan}</option>)}</select>
        </Field>
        <Field label="Tiêu đề" htmlFor="lbt-tieu-de" required>
          <input id="lbt-tieu-de" className="form-input" required maxLength={200} value={form.tieuDe} onChange={e => setForm({ ...form, tieuDe: e.target.value })} placeholder="Ví dụ: Bảo trì thang máy" />
        </Field>
        <Field label="Bắt đầu" htmlFor="lbt-bat-dau" required>
          <input id="lbt-bat-dau" className="form-input" type="datetime-local" required value={form.batDau} onChange={e => setForm({ ...form, batDau: e.target.value })} />
        </Field>
        <Field label="Kết thúc" htmlFor="lbt-ket-thuc" required>
          <input id="lbt-ket-thuc" className="form-input" type="datetime-local" required min={form.batDau} value={form.ketThuc} onChange={e => setForm({ ...form, ketThuc: e.target.value })} />
        </Field>
        <Field label="Phạm vi" htmlFor="lbt-pham-vi">
          <select id="lbt-pham-vi" className="form-input" value={form.phamVi} onChange={e => setForm({ ...form, phamVi: e.target.value as PhamViLich })}><option value="TOAN_TOA">Toàn tòa nhà</option><option value="TOA">Theo tòa</option><option value="CAN_HO">Theo căn hộ</option></select>
        </Field>
        {form.phamVi === 'TOA' && <Field label="Tòa" htmlFor="lbt-toa" required>
          <input id="lbt-toa" className="form-input" required maxLength={10} value={form.toa} onChange={e => setForm({ ...form, toa: e.target.value })} placeholder="Ví dụ: A1" />
        </Field>}
        {form.phamVi === 'CAN_HO' && <Field label="Mã căn hộ" htmlFor="lbt-can-ho" required>
          <input id="lbt-can-ho" className="form-input" required maxLength={20} value={form.apartmentCode} onChange={e => setForm({ ...form, apartmentCode: e.target.value })} placeholder="Ví dụ: A1-101" />
        </Field>}
        <Field label="Nội dung" htmlFor="lbt-noi-dung" className="span-2">
          <textarea id="lbt-noi-dung" className="form-input" rows={2} maxLength={2000} value={form.noiDung} onChange={e => setForm({ ...form, noiDung: e.target.value })} />
        </Field>
        {formError && <div className="span-2 mb-4"><Alert tone="danger">{formError}</Alert></div>}
        <div className="span-2"><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang đăng…</> : <><Plus className="w-4 h-4" /> Đăng lịch</>}</button></div>
      </form>
    </Panel>

    {loadError && (
      <Alert tone="danger" title="Không tải được danh sách lịch"
        action={<button className="btn btn-secondary btn-sm" onClick={() => void tai()}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
        {loadError}
      </Alert>
    )}

    {loading ? <div className="panel"><LoadingState /></div>
      : loadError && !ds.length ? null
      : ds.length ? <div className="table-container panel ops-table"><table>
        <thead><tr><th>Lịch</th><th>Phạm vi</th><th>Thời gian</th><th>Trạng thái</th><th className="actions">Thao tác</th></tr></thead>
        <tbody>{ds.map(l => {
          const tt = trangThai(l, now);
          const conHieuLuc = l.huyLuc == null && new Date(l.ketThuc).getTime() >= now;
          return <tr key={l.id}>
            <td><span className="font-semibold">{l.tieuDe}</span><span className="cell-sub">{nhanLoaiLich(l.loai)}</span></td>
            <td>{phamViText(l)}</td>
            <td className="tabular">{khoangGioText(l)}</td>
            <td><Badge tone={tt.tone}>{tt.text}</Badge></td>
            <td className="actions">{conHieuLuc
              ? <button className="btn btn-outline-danger btn-sm" onClick={() => void huy(l)}><XCircle className="w-4 h-4" /> Hủy lịch</button>
              : <span className="text-muted">—</span>}</td>
          </tr>;
        })}</tbody>
      </table></div>
      : <div className="panel"><EmptyState icon={<CalendarClock className="w-6 h-6" />} title="Chưa có lịch nào" description="Điền biểu mẫu phía trên để báo trước lịch bảo trì, cắt điện hoặc cắt nước cho cư dân." /></div>}
  </div>;
}
