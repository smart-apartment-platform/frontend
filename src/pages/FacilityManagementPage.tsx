import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Eye, EyeOff, Pencil, Plus, RefreshCw, X } from 'lucide-react';
import { residentPortalApi, type FacilityInput, type ResidentFacility } from '../api/residentPortal';
import { filesApi } from '../api/files';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { Alert, Badge, EmptyState, Field, PageHeader, Panel, SearchBox, Skeleton, useConfirm, useToast } from '../components/ui';
import '../styles/van-hanh.css';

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
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'' | 'ACTIVE' | 'HIDDEN'>('');
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setLoading(true); setLoadError('');
    try { setFacilities(await residentPortalApi.adminFacilities()); }
    catch (err) { setLoadError(err instanceof Error ? err.message : 'Không thể tải danh sách tiện ích.'); }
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
    setForm(initialForm); setEditingId(null); setImageFile(null); setFileInputKey(value => value + 1); setFormError('');
  }

  function startEdit(facility: ResidentFacility) {
    setEditingId(facility.id);
    setForm({
      name: facility.name, description: facility.description ?? '', location: facility.location ?? '',
      openTime: timeText(facility.openTime), closeTime: timeText(facility.closeTime),
      bookingRequired: facility.bookingRequired, imageUrl: facility.imageUrl,
    });
    setImageFile(null); setFormError('');
    // Trang cuộn trong .main-content chứ không phải window, nên cuộn tới chính form.
    document.getElementById('facility-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setFormError('');
    try {
      if (!editingId && !imageFile) throw new Error('Vui lòng chọn ảnh cho tiện ích.');
      const imageUrl = imageFile ? await filesApi.upload(imageFile) : form.imageUrl;
      if (!imageUrl) throw new Error('Tiện ích phải có ảnh.');
      const saved = editingId
        ? await residentPortalApi.updateFacility(editingId, { ...form, imageUrl })
        : await residentPortalApi.createFacility({ ...form, imageUrl });
      setFacilities(current => editingId ? current.map(item => item.id === saved.id ? saved : item) : [saved, ...current]);
      toast.success(editingId ? `Đã cập nhật tiện ích “${saved.name}”.` : `Đã công bố tiện ích “${saved.name}”.`);
      resetForm();
    } catch (err) { setFormError(err instanceof Error ? err.message : 'Không thể lưu tiện ích.'); }
    finally { setSaving(false); }
  }

  async function toggleActive(facility: ResidentFacility) {
    const action = facility.active ? 'ẩn' : 'kích hoạt';
    if (facility.active && !(await confirm({
      title: `Ẩn tiện ích “${facility.name}”?`,
      message: 'Cư dân sẽ không thấy và không đặt được tiện ích này nữa. Lịch sử đặt sẽ được giữ lại.',
      confirmText: 'Ẩn tiện ích', tone: 'danger',
    }))) return;
    try {
      if (facility.active) await residentPortalApi.deactivateFacility(facility.id);
      else await residentPortalApi.activateFacility(facility.id);
      setFacilities(current => current.map(item => item.id === facility.id ? { ...item, active: !item.active } : item));
      toast.success(`Đã ${action} tiện ích “${facility.name}”.`);
    } catch (err) { toast.error(err instanceof Error ? err.message : `Không thể ${action} tiện ích.`); }
  }

  async function refresh() { setRefreshing(true); await load(); setRefreshing(false); }

  const query = search.trim().toLowerCase();
  const visible = facilities.filter(f =>
    (!query || [f.name, f.location ?? ''].some(v => v.toLowerCase().includes(query)))
    && (!activeFilter || (activeFilter === 'ACTIVE') === f.active));

  const danhSach = () => {
    if (loading && !facilities.length) return <div className="grid-3">{[0, 1, 2].map(i => <div key={i} className="panel panel-body"><Skeleton height={150} /><Skeleton lines={3} /></div>)}</div>;
    if (loadError && !facilities.length) return null;
    if (!visible.length) {
      return (
        <div className="panel">
          {facilities.length
            ? <EmptyState icon={<CalendarDays className="w-6 h-6" />} title="Không có tiện ích phù hợp" description="Thử đổi từ khóa hoặc bộ lọc trạng thái." />
            : <EmptyState icon={<CalendarDays className="w-6 h-6" />} title="Chưa có tiện ích nào" description="Điền biểu mẫu “Công bố tiện ích mới” ở trên để cư dân bắt đầu đặt lịch." />}
        </div>
      );
    }
    return (
      <div className="grid-3">
        {visible.map(f => (
          <article key={f.id} className={`panel facility-card${f.active ? '' : ' inactive'}`}>
            {f.imageUrl
              ? <AuthenticatedImage src={f.imageUrl} alt={f.name} loading="lazy" className="facility-img" />
              : <div className="facility-img placeholder"><CalendarDays className="w-8 h-8" /></div>}
            <div className="row items-start">
              <h3 className="flex-1">{f.name}</h3>
              <Badge tone={f.active ? 'success' : 'neutral'}>{f.active ? 'Đang mở' : 'Đang ẩn'}</Badge>
            </div>
            <div className="text-sm text-muted">{f.location || 'Chưa cập nhật vị trí'} · <span className="tabular">{timeText(f.openTime)}–{timeText(f.closeTime)}</span></div>
            <p className="facility-desc">{f.description || 'Chưa có mô tả.'}</p>
            <div className="row">
              <button className="btn btn-secondary btn-sm" onClick={() => startEdit(f)}><Pencil className="w-4 h-4" /> Sửa</button>
              {f.active
                ? <button className="btn btn-outline-danger btn-sm" onClick={() => void toggleActive(f)}><EyeOff className="w-4 h-4" /> Ẩn</button>
                : <button className="btn btn-primary btn-sm" onClick={() => void toggleActive(f)}><Eye className="w-4 h-4" /> Kích hoạt</button>}
            </div>
          </article>
        ))}
      </div>
    );
  };

  return (
    <div className="fade-in ops-page">
      <PageHeader
        title="Quản lý tiện ích"
        subtitle="Tạo, sửa, ẩn hoặc kích hoạt lại tiện ích cho cư dân."
        actions={<button className="btn btn-secondary" onClick={() => void refresh()} disabled={refreshing}><RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới</button>}
      />

      <div className="stack-lg">
        {loadError && (
          <Alert tone="danger" title="Không tải được danh sách tiện ích" onClose={() => setLoadError('')}
            action={<button className="btn btn-secondary btn-sm" onClick={() => void refresh()}>Thử lại</button>}>
            {loadError}
          </Alert>
        )}

        <Panel title={editingId ? 'Sửa tiện ích' : 'Công bố tiện ích mới'}
          icon={editingId ? <Pencil className="w-4 h-4 text-accent" /> : <Plus className="w-4 h-4 text-accent" />}>
          <form id="facility-form" onSubmit={save} className="form-grid">
            <Field label="Tên tiện ích" htmlFor="fac-name" required>
              <input id="fac-name" className="form-input" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Ví dụ: Hồ bơi" />
            </Field>
            <Field label="Vị trí" htmlFor="fac-location">
              <input id="fac-location" className="form-input" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Ví dụ: Tầng 2, tòa A" />
            </Field>
            <Field label="Giờ mở cửa" htmlFor="fac-open" required>
              <input id="fac-open" className="form-input" type="time" required value={form.openTime} onChange={e => setForm({ ...form, openTime: e.target.value })} />
            </Field>
            <Field label="Giờ đóng cửa" htmlFor="fac-close" required>
              <input id="fac-close" className="form-input" type="time" required value={form.closeTime} onChange={e => setForm({ ...form, closeTime: e.target.value })} />
            </Field>
            <Field label="Mô tả" htmlFor="fac-desc" className="span-2">
              <textarea id="fac-desc" className="form-input" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Mô tả quy định hoặc hướng dẫn sử dụng" />
            </Field>
            <Field label="Ảnh tiện ích" htmlFor="fac-image" required={!editingId} className="span-2"
              hint={editingId ? 'Để trống nếu muốn giữ ảnh hiện tại · JPG, PNG hoặc WebP · tối đa 10MB' : 'JPG, PNG hoặc WebP · tối đa 10MB'}>
              <input id="fac-image" key={fileInputKey} className="form-input" type="file" accept="image/jpeg,image/png,image/webp" required={!editingId}
                onChange={e => { const file = e.target.files?.[0] ?? null; if (file && (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024)) { setFormError('Ảnh phải là JPG, PNG hoặc WebP và không vượt quá 10MB.'); setImageFile(null); return; } setFormError(''); setImageFile(file); }} />
              {imagePreview && <AuthenticatedImage src={imagePreview} alt="Xem trước ảnh tiện ích" className="facility-preview" />}
            </Field>
            <label className="check-row span-2"><input type="checkbox" checked={form.bookingRequired} onChange={e => setForm({ ...form, bookingRequired: e.target.checked })} /> Cư dân phải đặt lịch trước</label>
            {formError && <div className="span-2 mb-4"><Alert tone="danger">{formError}</Alert></div>}
            <div className="row span-2">
              <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu…</> : editingId ? <><Pencil className="w-4 h-4" /> Lưu thay đổi</> : <><Plus className="w-4 h-4" /> Công bố tiện ích</>}</button>
              {editingId && <button className="btn btn-secondary" type="button" onClick={resetForm}><X className="w-4 h-4" /> Hủy sửa</button>}
            </div>
          </form>
        </Panel>

        <section aria-label="Danh sách tiện ích">
          <div className="toolbar">
            <SearchBox value={search} onChange={setSearch} placeholder="Tìm tên hoặc vị trí tiện ích…" />
            <select className="form-input compact" value={activeFilter} onChange={e => setActiveFilter(e.target.value as '' | 'ACTIVE' | 'HIDDEN')} aria-label="Lọc theo trạng thái">
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang mở</option>
              <option value="HIDDEN">Đang ẩn</option>
            </select>
            <span className="ml-auto text-xs text-muted">{visible.length}/{facilities.length} tiện ích</span>
          </div>
          {danhSach()}
        </section>
      </div>
    </div>
  );
}
