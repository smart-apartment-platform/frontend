import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, Clock, MapPin, RefreshCw } from 'lucide-react';
import { residentPortalApi, type ResidentBooking, type ResidentFacility } from '../api/residentPortal';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { Alert, Badge, EmptyState, Field, LoadingState, Modal, PageHeader, Panel, useConfirm, useToast } from '../components/ui';
import '../styles/cu-dan.css';
import { ngayDiaPhuong } from '../utils/ngay';

const today = ngayDiaPhuong();

function dateText(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN');
}

function statusLabel(status: string) {
  return ({ PENDING: 'Chờ duyệt', CONFIRMED: 'Đã xác nhận', CANCELLED: 'Đã hủy' } as Record<string, string>)[status] ?? status;
}

const bookingTone = (s: ResidentBooking['status']) => s === 'CONFIRMED' ? 'success' : s === 'CANCELLED' ? 'neutral' : 'warning';
const hm = (t: string) => t.slice(0, 5);

export function ResidentFacilityPage() {
  const [facilities, setFacilities] = useState<ResidentFacility[]>([]);
  const [bookings, setBookings] = useState<ResidentBooking[]>([]);
  const [selected, setSelected] = useState<ResidentFacility | null>(null);
  const [form, setForm] = useState({ date: today, startTime: '', endTime: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    Promise.all([residentPortalApi.facilities(), residentPortalApi.bookings()])
      .then(([items, history]) => { setFacilities(items); setBookings(history); })
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Không thể tải tiện ích.'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  function openBooking(facility: ResidentFacility) {
    setSelected(facility);
    setFormError('');
    setForm({ date: today, startTime: facility.openTime.slice(0, 5), endTime: facility.closeTime.slice(0, 5) });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setFormError('');
    try {
      const created = await residentPortalApi.createBooking(selected.id, form);
      setBookings((current) => [created, ...current]);
      setSelected(null);
      toast.success('Đặt tiện ích thành công. Lịch đang chờ ban quản lý xác nhận.');
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : 'Không thể đặt tiện ích.');
    } finally {
      setSaving(false);
    }
  }

  async function cancel(booking: ResidentBooking) {
    if (!(await confirm({ title: 'Hủy lịch đặt này?', message: `${booking.facility} · ${dateText(booking.date)} ${hm(booking.startTime)}–${hm(booking.endTime)}`, confirmText: 'Hủy lịch', tone: 'danger' }))) return;
    const id = booking.id;
    try {
      await residentPortalApi.cancelBooking(id);
      setBookings((current) => current.map((b) => b.id === id ? { ...b, status: 'CANCELLED' } : b));
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : 'Không thể hủy lịch đặt.');
    }
  }

  const header = <PageHeader title="Tiện ích cư dân" icon={<CalendarDays className="w-5 h-5" />} subtitle="Xem giờ hoạt động, chọn ngày và gửi lịch đặt trực tiếp." />;
  if (loading) return <div className="fade-in">{header}<LoadingState label="Đang tải tiện ích…" /></div>;

  return (
    <div className="fade-in stack-lg">
      {header}
      {error && <Alert tone="danger" title="Không tải được tiện ích" action={<button className="btn btn-secondary btn-sm" onClick={load}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>{error}</Alert>}
      {facilities.length ? <div className="grid-auto">
        {facilities.map((facility) => <Panel key={facility.id} className="cd-facility">
          {facility.imageUrl ? <AuthenticatedImage src={facility.imageUrl} alt={facility.name} loading="lazy" className="cd-facility-img" /> : <div className="cd-facility-img"><CalendarDays className="w-8 h-8" /></div>}
          <h3 className="text-lg m-0">{facility.name}</h3>
          <div className="text-xs text-muted row gap-1"><MapPin className="w-3.5 h-3.5" />{facility.location || 'Chưa cập nhật địa điểm'}<Clock className="w-3.5 h-3.5" />{hm(facility.openTime)}–{hm(facility.closeTime)}</div>
          <p className="text-sm text-secondary m-0">{facility.description || 'Chưa có mô tả.'}</p>
          {facility.bookingRequired && <div className="cd-facility-action"><button className="btn btn-primary btn-block" onClick={() => openBooking(facility)}><CalendarDays className="w-4 h-4" /> Đặt lịch</button></div>}
        </Panel>)}
      </div> : !error && <Panel><EmptyState icon={<CalendarDays className="w-5 h-5" />} title="Chưa có tiện ích" description="Ban quản lý chưa công bố tiện ích nào. Quay lại sau nhé." /></Panel>}

      <Panel title="Lịch sử đặt tiện ích" icon={<CalendarDays className="w-4 h-4 text-accent" />}>
        {bookings.length ? bookings.map((booking) => <div key={booking.id} className="list-row flex-wrap">
          <div className="flex-1"><div className="font-semibold">{booking.facility}</div><div className="text-xs text-muted">{dateText(booking.date)} · {hm(booking.startTime)}–{hm(booking.endTime)}</div></div>
          <div className="row gap-1"><Badge tone={bookingTone(booking.status)}>{statusLabel(booking.status)}</Badge>{booking.status !== 'CANCELLED' && <button className="btn btn-ghost btn-sm" onClick={() => void cancel(booking)}>Hủy</button>}</div>
        </div>) : <EmptyState icon={<CalendarDays className="w-5 h-5" />} title="Chưa có lịch đặt tiện ích" description="Chọn một tiện ích ở trên và bấm “Đặt lịch”." />}
      </Panel>

      {selected && <Modal title={`Đặt lịch: ${selected.name}`} icon={<CalendarDays className="w-5 h-5" />} onClose={() => setSelected(null)}
        footer={<><button className="btn btn-secondary" type="button" onClick={() => setSelected(null)}>Đóng</button><button className="btn btn-primary" disabled={saving} type="submit" form="cd-booking-form">{saving ? 'Đang gửi…' : 'Xác nhận đặt'}</button></>}>
        <form id="cd-booking-form" onSubmit={submit} className="form-grid">
          <Field label="Ngày đặt" htmlFor="cd-b-date" required className="span-2"><input id="cd-b-date" className="form-input" type="date" min={today} required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Bắt đầu" htmlFor="cd-b-start" required><input id="cd-b-start" className="form-input" type="time" min={hm(selected.openTime)} max={hm(selected.closeTime)} required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></Field>
          <Field label="Kết thúc" htmlFor="cd-b-end" required><input id="cd-b-end" className="form-input" type="time" min={hm(selected.openTime)} max={hm(selected.closeTime)} required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></Field>
          <p className="form-hint span-2 m-0">Giờ hoạt động: {hm(selected.openTime)}–{hm(selected.closeTime)}. Không thể đặt trùng lịch đã có.</p>
          {formError && <div className="form-error span-2" role="alert">{formError}</div>}
        </form>
      </Modal>}
    </div>
  );
}
