import { useState } from 'react';
import { RefreshCw, Save, StopCircle } from 'lucide-react';
import { ApiError } from '../api/client';
import type { Apartment } from '../api/apartments';
import type { Resident } from '../api/residents';
import { leasesApi, type Lease, type LeaseInput } from '../api/leases';
import { Alert, Field, Modal } from '../components/ui';
import { doiLoi } from './residentErrors';
import { homNay, ngayVN, vnd } from './leaseShared';

/** 409 khi tạo/sửa = căn hộ đã có hợp đồng đang hiệu lực chồng thời gian. */
function loiLuu(err: unknown, apartmentCode: string): string {
  if (err instanceof ApiError && err.status === 409) {
    return `Căn hộ ${apartmentCode} đã có hợp đồng đang hiệu lực trùng khoảng thời gian này. Hãy chấm dứt hợp đồng cũ hoặc chọn thời hạn khác.`;
  }
  return doiLoi(err);
}

type FormState = {
  apartmentCode: string;
  tenantResidentId: string;
  tenantName: string;
  tenantPhone: string;
  startDate: string;
  endDate: string;
  monthlyRent: string;
  deposit: string;
  note: string;
};

export function LeaseFormModal({ lease, apartments, residents, onClose, onSaved }: {
  lease?: Lease;
  apartments: Apartment[];
  residents: Resident[];
  onClose: () => void;
  onSaved: (l: Lease, created: boolean) => void;
}) {
  const isEdit = !!lease;
  const [form, setForm] = useState<FormState>({
    apartmentCode: lease?.apartmentCode ?? '',
    tenantResidentId: lease?.tenantResidentId ?? '',
    tenantName: lease?.tenantName ?? '',
    tenantPhone: lease?.tenantPhone ?? '',
    startDate: lease?.startDate ?? homNay(),
    endDate: lease?.endDate ?? '',
    monthlyRent: lease ? String(lease.monthlyRent) : '',
    deposit: lease ? String(lease.deposit) : '',
    note: lease?.note ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm(f => ({ ...f, [k]: v }));

  // Cư dân của căn đã chọn lên đầu; chưa chọn căn thì hiện tất cả cư dân đang ở.
  const residentOptions = residents
    .filter(r => r.status === 'ACTIVE' || r.id === form.tenantResidentId)
    .filter(r => !form.apartmentCode || r.apartment === form.apartmentCode || r.id === form.tenantResidentId);

  const chonCuDan = (id: string) => {
    const r = residents.find(x => x.id === id);
    setForm(f => ({
      ...f,
      tenantResidentId: id,
      ...(r && { tenantName: r.name, tenantPhone: r.phone }),
    }));
  };

  const rent = Number(form.monthlyRent);
  const deposit = form.deposit === '' ? 0 : Number(form.deposit);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.apartmentCode) { setError('Vui lòng chọn căn hộ.'); return; }
    if (!form.tenantName.trim()) { setError('Vui lòng nhập tên bên thuê.'); return; }
    if (!form.endDate || form.endDate < form.startDate) { setError('Ngày kết thúc phải từ ngày bắt đầu trở đi.'); return; }
    if (form.monthlyRent === '' || !Number.isFinite(rent) || rent < 0) { setError('Tiền thuê/tháng không hợp lệ.'); return; }
    if (!Number.isFinite(deposit) || deposit < 0) { setError('Tiền cọc không hợp lệ.'); return; }
    const input: LeaseInput = {
      apartmentCode: form.apartmentCode,
      tenantResidentId: form.tenantResidentId || null,
      tenantName: form.tenantName.trim(),
      tenantPhone: form.tenantPhone.trim() || null,
      startDate: form.startDate,
      endDate: form.endDate,
      monthlyRent: Math.round(rent),
      deposit: Math.round(deposit),
      note: form.note.trim() || null,
    };
    setSaving(true);
    setError('');
    try {
      const saved = isEdit ? await leasesApi.update(lease!.id, input) : await leasesApi.create(input);
      onSaved(saved, !isEdit);
      onClose();
    } catch (err) { setError(loiLuu(err, form.apartmentCode)); }
    finally { setSaving(false); }
  };

  const footer = <>
    <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
    <button type="submit" form="lease-form" className="btn btn-primary" disabled={saving}>
      {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu…</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Tạo hợp đồng'}</>}
    </button>
  </>;

  return (
    <Modal title={isEdit ? `Sửa hợp đồng căn ${lease!.apartmentCode}` : 'Tạo hợp đồng thuê'} onClose={onClose} width={620} footer={footer}>
      <form id="lease-form" onSubmit={submit} className="stack">
        <div className="form-grid">
          <Field label="Căn hộ" htmlFor="lease-apt" required>
            <select id="lease-apt" className="form-input" value={form.apartmentCode} required
              onChange={e => set('apartmentCode', e.target.value)}>
              <option value="">Chọn căn hộ…</option>
              {apartments.map(a => <option key={a.id} value={a.number}>{a.number} · Tòa {a.block}</option>)}
            </select>
          </Field>
          <Field label="Liên kết cư dân" htmlFor="lease-resident" hint="Tùy chọn — chọn để tự điền tên và số điện thoại.">
            <select id="lease-resident" className="form-input" value={form.tenantResidentId} onChange={e => chonCuDan(e.target.value)}>
              <option value="">Không liên kết</option>
              {residentOptions.map(r => <option key={r.id} value={r.id}>{r.name} · Căn {r.apartment}</option>)}
            </select>
          </Field>
          <Field label="Tên bên thuê" htmlFor="lease-name" required>
            <input id="lease-name" className="form-input" maxLength={120} value={form.tenantName} onChange={e => set('tenantName', e.target.value)} required />
          </Field>
          <Field label="Số điện thoại" htmlFor="lease-phone">
            <input id="lease-phone" type="tel" inputMode="tel" className="form-input" maxLength={20} placeholder="09xxxxxxxx" value={form.tenantPhone} onChange={e => set('tenantPhone', e.target.value)} />
          </Field>
          <Field label="Ngày bắt đầu" htmlFor="lease-start" required>
            <input id="lease-start" type="date" className="form-input" value={form.startDate} onChange={e => set('startDate', e.target.value)} required />
          </Field>
          <Field label="Ngày kết thúc" htmlFor="lease-end" required>
            <input id="lease-end" type="date" className="form-input" min={form.startDate} value={form.endDate} onChange={e => set('endDate', e.target.value)} required />
          </Field>
          <Field label="Tiền thuê/tháng (VND)" htmlFor="lease-rent" required hint={form.monthlyRent && Number.isFinite(rent) ? vnd(rent) : undefined}>
            <input id="lease-rent" type="number" min={0} step={1000} inputMode="numeric" className="form-input tabular" value={form.monthlyRent} onChange={e => set('monthlyRent', e.target.value)} required />
          </Field>
          <Field label="Tiền cọc (VND)" htmlFor="lease-deposit" hint={form.deposit && Number.isFinite(deposit) ? vnd(deposit) : undefined}>
            <input id="lease-deposit" type="number" min={0} step={1000} inputMode="numeric" className="form-input tabular" placeholder="0" value={form.deposit} onChange={e => set('deposit', e.target.value)} />
          </Field>
          <Field label="Ghi chú" htmlFor="lease-note" className="span-2">
            <textarea id="lease-note" className="form-input" rows={2} value={form.note} onChange={e => set('note', e.target.value)} />
          </Field>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
      </form>
    </Modal>
  );
}

export function LeaseTerminateModal({ lease, onClose, onDone }: { lease: Lease; onClose: () => void; onDone: (l: Lease) => void }) {
  const [date, setDate] = useState(homNay());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !note.trim()) return;
    setSaving(true);
    setError('');
    try {
      onDone(await leasesApi.terminate(lease.id, date, note.trim()));
      onClose();
    } catch (err) { setError(doiLoi(err)); }
    finally { setSaving(false); }
  };

  return (
    <Modal title="Chấm dứt hợp đồng" onClose={onClose} width={460} footer={<>
      <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
      <button type="submit" form="lease-terminate-form" className="btn btn-danger" disabled={saving || !note.trim() || !date}>
        {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu…</> : <><StopCircle className="w-4 h-4" /> Chấm dứt</>}
      </button>
    </>}>
      <form id="lease-terminate-form" onSubmit={submit} className="stack-sm">
        <div className="text-sm text-secondary">
          Hợp đồng căn <b>{lease.apartmentCode}</b> của <b>{lease.tenantName}</b> ({ngayVN(lease.startDate)} – {ngayVN(lease.endDate)}).
        </div>
        <Field label="Ngày chấm dứt" htmlFor="lease-term-date" required className="m-0">
          <input id="lease-term-date" type="date" className="form-input" min={lease.startDate} value={date} onChange={e => setDate(e.target.value)} required />
        </Field>
        <Field label="Lý do" htmlFor="lease-term-note" required className="m-0">
          <textarea id="lease-term-note" className="form-input" rows={3} value={note} onChange={e => setNote(e.target.value)} required />
        </Field>
        {error && <Alert tone="danger">{error}</Alert>}
      </form>
    </Modal>
  );
}
