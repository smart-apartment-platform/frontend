import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Eye, EyeOff, Pencil, Plus, RefreshCw, X } from 'lucide-react';
import { residentPortalApi, type FacilityInput, type ResidentFacility } from '../api/residentPortal';
import { filesApi } from '../api/files';
import { AuthenticatedImage } from '../components/AuthenticatedImage';

const initialForm: FacilityInput = {
  name: '', description: '', location: '', openTime: '06:00', closeTime: '22:00', bookingRequired: true, imageUrl: null,
};

function timeText(value: string) { return value.slice(0, 5); }

export function FacilityManagementPage() {
  const [facilities, setFacilities] = useState<ResidentFacility[]>([]);
  const [form, setForm] = useState<FacilityInput>(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setFacilities(await residentPortalApi.adminFacilities()); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể tải danh sách tiện ích.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!imageFile) { setImagePreview(form.imageUrl); return; }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile, form.imageUrl]);

  function resetForm() {
    setForm(initialForm); setEditingId(null); setImageFile(null); setFileInputKey(value => value + 1);
  }

  function startEdit(facility: ResidentFacility) {
    setEditingId(facility.id);
    setForm({
      name: facility.name, description: facility.description ?? '', location: facility.location ?? '',
      openTime: timeText(facility.openTime), closeTime: timeText(facility.closeTime),
      bookingRequired: facility.bookingRequired, imageUrl: facility.imageUrl,
    });
    setImageFile(null); setMessage(''); setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setMessage(''); setError('');
    try {
      if (!editingId && !imageFile) throw new Error('Vui lòng chọn ảnh cho tiện ích.');
      const imageUrl = imageFile ? await filesApi.upload(imageFile) : form.imageUrl;
      if (!imageUrl) throw new Error('Tiện ích phải có ảnh.');
      const saved = editingId
        ? await residentPortalApi.updateFacility(editingId, { ...form, imageUrl })
        : await residentPortalApi.createFacility({ ...form, imageUrl });
      setFacilities(current => editingId ? current.map(item => item.id === saved.id ? saved : item) : [saved, ...current]);
      setMessage(editingId ? `Đã cập nhật tiện ích “${saved.name}”.` : `Đã công bố tiện ích “${saved.name}”.`);
      resetForm();
    } catch (err) { setError(err instanceof Error ? err.message : 'Không thể lưu tiện ích.'); }
    finally { setSaving(false); }
  }

  async function toggleActive(facility: ResidentFacility) {
    const action = facility.active ? 'ẩn' : 'kích hoạt';
    if (facility.active && !window.confirm(`Ẩn tiện ích “${facility.name}”? Lịch sử đặt sẽ được giữ lại.`)) return;
    setMessage(''); setError('');
    try {
      if (facility.active) await residentPortalApi.deactivateFacility(facility.id);
      else await residentPortalApi.activateFacility(facility.id);
      setFacilities(current => current.map(item => item.id === facility.id ? { ...item, active: !item.active } : item));
      setMessage(`Đã ${action} tiện ích “${facility.name}”.`);
    } catch (err) { setError(err instanceof Error ? err.message : `Không thể ${action} tiện ích.`); }
  }

  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }

  return (
    <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '.25rem' }}>Quản lý tiện ích</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Tạo, sửa, ẩn hoặc kích hoạt lại tiện ích cho cư dân.</p>
        </div>
        <button className="btn btn-secondary" onClick={() => void refresh()} disabled={refreshing}><RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới</button>
      </div>

      {message && <div style={{ color: 'var(--success-color)', display: 'flex', alignItems: 'center', gap: '.5rem' }}><CheckCircle2 className="w-4 h-4" />{message}</div>}
      {error && <div style={{ color: 'var(--danger-color)' }}>{error}</div>}

      <section className="glass-panel" style={{ padding: '1.25rem' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}>
          {editingId ? <Pencil className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> : <Plus className="w-4 h-4" style={{ color: 'var(--primary-color)' }} />}
          {editingId ? 'Sửa tiện ích' : 'Công bố tiện ích mới'}
        </h2>
        <form onSubmit={save} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '.875rem' }}>
          <label className="form-group">Tên tiện ích<input className="form-input" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Ví dụ: Hồ bơi" /></label>
          <label className="form-group">Vị trí<input className="form-input" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Ví dụ: Tầng 2, tòa A" /></label>
          <label className="form-group">Giờ mở cửa<input className="form-input" type="time" required value={form.openTime} onChange={e => setForm({ ...form, openTime: e.target.value })} /></label>
          <label className="form-group">Giờ đóng cửa<input className="form-input" type="time" required value={form.closeTime} onChange={e => setForm({ ...form, closeTime: e.target.value })} /></label>
          <label className="form-group" style={{ gridColumn: '1 / -1' }}>Mô tả<textarea className="form-input" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Mô tả quy định hoặc hướng dẫn sử dụng" /></label>
          <label className="form-group" style={{ gridColumn: '1 / -1' }}>Ảnh tiện ích<input key={fileInputKey} className="form-input" type="file" accept="image/jpeg,image/png,image/webp" required={!editingId} onChange={e => { const file = e.target.files?.[0] ?? null; if (file && (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024)) { setError('Ảnh phải là JPG, PNG hoặc WebP và không vượt quá 10MB.'); setImageFile(null); return; } setError(''); setImageFile(file); }} /><small style={{ color: 'var(--text-muted)' }}>{editingId ? 'Để trống nếu muốn giữ ảnh hiện tại · JPG, PNG hoặc WebP · tối đa 10MB' : 'JPG, PNG hoặc WebP · tối đa 10MB'}</small>{imagePreview && <AuthenticatedImage src={imagePreview} alt="Xem trước ảnh tiện ích" style={{ display: 'block', width: 220, height: 120, objectFit: 'cover', borderRadius: 'var(--radius-md)', marginTop: '.6rem' }} />}</label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '.5rem', gridColumn: '1 / -1', color: 'var(--text-secondary)' }}><input type="checkbox" checked={form.bookingRequired} onChange={e => setForm({ ...form, bookingRequired: e.target.checked })} /> Cư dân phải đặt lịch trước</label>
          <div style={{ display: 'flex', gap: '.65rem', gridColumn: '1 / -1' }}><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu…</> : editingId ? <><Pencil className="w-4 h-4" /> Lưu thay đổi</> : <><Plus className="w-4 h-4" /> Công bố tiện ích</>}</button>{editingId && <button className="btn btn-secondary" type="button" onClick={resetForm}><X className="w-4 h-4" /> Hủy sửa</button>}</div>
        </form>
      </section>

      <section className="glass-panel" style={{ padding: '1.25rem' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}><CalendarDays className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Danh sách tiện ích <span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>({facilities.length})</span></h2>
        {loading ? <div style={{ color: 'var(--text-muted)' }}>Đang tải…</div> : facilities.length === 0 ? <div style={{ padding: '1.5rem 0', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có tiện ích nào.</div> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1rem' }}>{facilities.map(f => <article key={f.id} style={{ border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', padding: '1rem', opacity: f.active ? 1 : .62 }}>{f.imageUrl ? <AuthenticatedImage src={f.imageUrl} alt={f.name} loading="lazy" style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 'var(--radius-md)', marginBottom: '.8rem' }} /> : <div style={{ height: 150, display: 'grid', placeItems: 'center', background: 'var(--surface-secondary)', borderRadius: 'var(--radius-md)', marginBottom: '.8rem' }}><CalendarDays className="w-8 h-8" style={{ color: 'var(--text-muted)' }} /></div>}<div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', alignItems: 'flex-start' }}><h3 style={{ fontSize: '1rem', marginBottom: '.35rem' }}>{f.name}</h3><span className={`badge ${f.active ? 'badge-success' : 'badge-warning'}`}>{f.active ? 'Đang mở' : 'Đang ẩn'}</span></div><p style={{ color: 'var(--text-muted)', fontSize: '.82rem', marginBottom: '.6rem' }}>{f.location || 'Chưa cập nhật vị trí'} · {timeText(f.openTime)}–{timeText(f.closeTime)}</p><p style={{ color: 'var(--text-secondary)', fontSize: '.85rem', minHeight: 38 }}>{f.description || 'Chưa có mô tả.'}</p><div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}><button className="btn btn-secondary" onClick={() => startEdit(f)}><Pencil className="w-4 h-4" /> Sửa</button><button className={f.active ? 'btn btn-secondary' : 'btn btn-primary'} onClick={() => void toggleActive(f)}>{f.active ? <><EyeOff className="w-4 h-4" /> Ẩn</> : <><Eye className="w-4 h-4" /> Kích hoạt</>}</button></div></article>)}</div>}
      </section>
    </div>
  );
}
