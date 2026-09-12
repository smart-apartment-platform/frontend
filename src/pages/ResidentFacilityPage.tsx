import { useEffect, useState, type FormEvent } from 'react';
import { CalendarDays } from 'lucide-react';
import { residentPortalApi, type ResidentBooking, type ResidentFacility } from '../api/residentPortal';
import { AuthenticatedImage } from '../components/AuthenticatedImage';

const today = new Date().toISOString().slice(0, 10);

function dateText(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN');
}

function statusLabel(status: string) {
  return ({ PENDING: 'Chờ duyệt', CONFIRMED: 'Đã xác nhận', CANCELLED: 'Đã hủy' } as Record<string, string>)[status] ?? status;
}

function Panel({ children, title }: { children: React.ReactNode; title?: string }) {
  return <section className="glass-panel" style={{ padding: '1.25rem' }}>{title && <h2 style={{ fontSize: '1.05rem', marginBottom: '1rem' }}>{title}</h2>}{children}</section>;
}

export function ResidentFacilityPage() {
  const [facilities, setFacilities] = useState<ResidentFacility[]>([]);
  const [bookings, setBookings] = useState<ResidentBooking[]>([]);
  const [selected, setSelected] = useState<ResidentFacility | null>(null);
  const [form, setForm] = useState({ date: today, startTime: '', endTime: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all([residentPortalApi.facilities(), residentPortalApi.bookings()])
      .then(([items, history]) => { setFacilities(items); setBookings(history); })
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Không thể tải tiện ích.'))
      .finally(() => setLoading(false));
  }, []);

  function openBooking(facility: ResidentFacility) {
    setSelected(facility);
    setMessage('');
    setForm({ date: today, startTime: facility.openTime.slice(0, 5), endTime: facility.closeTime.slice(0, 5) });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setMessage('');
    try {
      const created = await residentPortalApi.createBooking(selected.id, form);
      setBookings((current) => [created, ...current]);
      setSelected(null);
      setMessage('Đặt tiện ích thành công. Lịch đang chờ ban quản lý xác nhận.');
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Không thể đặt tiện ích.');
    } finally {
      setSaving(false);
    }
  }

  async function cancel(id: string) {
    setMessage('');
    try {
      await residentPortalApi.cancelBooking(id);
      setBookings((current) => current.map((booking) => booking.id === id ? { ...booking, status: 'CANCELLED' } : booking));
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Không thể hủy lịch đặt.');
    }
  }

  if (loading) return <div className="fade-in"><div className="page-header"><h1>Tiện ích cư dân</h1></div><p style={{ color: 'var(--text-muted)' }}>Đang tải tiện ích…</p></div>;

  return (
    <div className="fade-in">
      <div className="page-header"><div><h1 style={{ marginBottom: '.25rem' }}>Tiện ích cư dân</h1><p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Xem giờ hoạt động, chọn ngày và gửi lịch đặt trực tiếp.</p></div></div>
      {error && <Panel><p style={{ color: 'var(--danger-color)' }}>{error}</p></Panel>}
      {message && <p style={{ color: message.startsWith('Đặt') ? 'var(--success-color)' : 'var(--danger-color)' }}>{message}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1.25rem', marginBottom: '1.25rem' }}>
        {facilities.length ? facilities.map((facility) => <Panel key={facility.id}>
          {facility.imageUrl ? <AuthenticatedImage src={facility.imageUrl} alt={facility.name} loading="lazy" style={{ width: '100%', height: 170, objectFit: 'cover', borderRadius: 'var(--radius-md)', marginBottom: '.85rem' }} /> : <div style={{ height: 170, display: 'grid', placeItems: 'center', background: 'var(--surface-secondary)', borderRadius: 'var(--radius-md)', marginBottom: '.85rem' }}><CalendarDays className="w-8 h-8" style={{ color: 'var(--text-muted)' }} /></div>}
          <h3 style={{ fontSize: '1rem', marginBottom: '.3rem' }}>{facility.name}</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '.8rem', marginBottom: '1rem' }}>{facility.location || 'Chưa cập nhật địa điểm'} · {facility.openTime.slice(0, 5)}–{facility.closeTime.slice(0, 5)}</p>
          <p style={{ color: 'var(--text-secondary)', fontSize: '.85rem', minHeight: 38 }}>{facility.description || 'Chưa có mô tả.'}</p>
          {facility.bookingRequired && <button className="btn btn-primary" onClick={() => openBooking(facility)}><CalendarDays className="w-4 h-4" /> Đặt lịch</button>}
        </Panel>) : <Panel><p style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có tiện ích được ban quản lý công bố.</p></Panel>}
      </div>

      {selected && <Panel title={`Đặt lịch: ${selected.name}`}>
        <form onSubmit={submit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '.75rem', alignItems: 'end' }}>
          <label className="form-group">Ngày đặt<input className="form-input" type="date" min={today} required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          <label className="form-group">Bắt đầu<input className="form-input" type="time" min={selected.openTime.slice(0, 5)} max={selected.closeTime.slice(0, 5)} required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></label>
          <label className="form-group">Kết thúc<input className="form-input" type="time" min={selected.openTime.slice(0, 5)} max={selected.closeTime.slice(0, 5)} required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></label>
          <div><button className="btn btn-primary" disabled={saving} type="submit">{saving ? 'Đang gửi…' : 'Xác nhận đặt'}</button><button className="btn btn-secondary" type="button" style={{ marginLeft: '.5rem' }} onClick={() => setSelected(null)}>Đóng</button></div>
        </form>
        <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '.75rem' }}>Giờ hoạt động: {selected.openTime.slice(0, 5)}–{selected.closeTime.slice(0, 5)}. Không thể đặt trùng lịch đã có.</small>
      </Panel>}

      <Panel title="Lịch sử đặt tiện ích">
        {bookings.length ? bookings.map((booking) => <div key={booking.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', padding: '.8rem 0', borderBottom: '1px solid var(--surface-border)' }}><span><b>{booking.facility}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>{dateText(booking.date)} · {booking.startTime.slice(0, 5)}–{booking.endTime.slice(0, 5)}</small></span><span><span className={`badge badge-${booking.status === 'CONFIRMED' ? 'success' : booking.status === 'CANCELLED' ? 'primary' : 'warning'}`}>{statusLabel(booking.status)}</span>{booking.status !== 'CANCELLED' && <button className="btn btn-secondary" style={{ marginLeft: '.5rem' }} onClick={() => cancel(booking.id)}>Hủy</button>}</span></div>) : <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có lịch đặt tiện ích.</p>}
      </Panel>
    </div>
  );
}
