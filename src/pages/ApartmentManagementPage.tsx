import { useState, useEffect, useCallback, useRef } from 'react';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { ApiError } from '../api/client';
import { Modal, PageHeader, Panel, Badge, EmptyState, Skeleton, Alert, SearchBox, Field, useToast, useConfirm, type Tone } from '../components/ui';
import { ExcelImportModal } from '../components/ExcelImportModal';
import { excelApi } from '../api/excel';
import '../styles/quan-ly-cu-dan.css';
import {
  Home, Building2, Users, Wrench, Plus, Edit, Trash2, X, Save,
  RefreshCw, BedDouble, Bath, SquareEqual, DollarSign, StickyNote, Download, Upload, Loader2,
} from 'lucide-react';
import { ngayDiaPhuong } from '../utils/ngay';

/* ─── Status config ─── */
// Màu trạng thái lấy theo biến giao diện để đổi theo sáng/tối; giữ đúng cặp màu cũ
// (có người = chàm/primary, trống = xanh lá, bảo trì = vàng).
const STATUS_CFG: Record<Apartment['status'], { label: string; tone: Tone; color: string; icon: typeof Users }> = {
  OCCUPIED:    { label: 'Đã có người ở', tone: 'primary', color: 'var(--primary-color)', icon: Users },
  VACANT:      { label: 'Còn trống',     tone: 'success', color: 'var(--success-color)', icon: Home },
  MAINTENANCE: { label: 'Đang bảo trì',  tone: 'warning', color: 'var(--warning-color)', icon: Wrench },
};

/** Chung cư chỉ có một tòa: căn mới luôn thuộc tòa này, không có bộ lọc theo tòa. */
const TOA = 'A1';
const BLOCK_COLORS: Record<string, string> = { [TOA]: '#2f5d9c' };
/** Màu tòa là màu dữ liệu: truyền xuống CSS qua biến --block-color. */
const blockStyle = (block: string) => ({ '--block-color': BLOCK_COLORS[block] ?? 'var(--primary-color)' } as React.CSSProperties);

/* ─── Apartment Card ─── */
function ApartmentCard({ apt, selected, onClick }: { apt: Apartment; selected: boolean; onClick: () => void }) {
  const cfg = STATUS_CFG[apt.status];
  return (
    <button type="button" className="ql-apt-card" aria-pressed={selected} onClick={onClick} style={blockStyle(apt.block)}
      aria-label={`Căn ${apt.number}, tòa ${apt.block}, tầng ${apt.floor}, ${cfg.label}`}>
      <span className="ql-block-tag">Tòa {apt.block}</span>
      <div className="ql-apt-number">{apt.number}</div>
      <div className="text-xs text-muted">Tầng {apt.floor}</div>

      <div className="ql-apt-specs">
        <span><SquareEqual className="w-3.5 h-3.5 text-muted" /> {apt.area}m²</span>
        <span><BedDouble className="w-3.5 h-3.5 text-muted" /> {apt.bedrooms} PN</span>
        <span><Bath className="w-3.5 h-3.5 text-muted" /> {apt.bathrooms} WC</span>
      </div>

      <div className="row ql-between">
        <Badge tone={cfg.tone} dot>{cfg.label}</Badge>
        <span className="ql-apt-fee tabular">{apt.monthlyFee.toLocaleString()}k</span>
      </div>

      {apt.residentName && (
        <div className="ql-apt-resident"><Users className="w-3 h-3" /> {apt.residentName}</div>
      )}
    </button>
  );
}

/* ─── Side Panel ─── */
function SidePanel({ apt, onEdit, onDelete, onClose }: { apt: Apartment; onEdit: () => void; onDelete: () => void; onClose: () => void }) {
  const cfg = STATUS_CFG[apt.status];
  const ref = useRef<HTMLElement>(null);
  // Màn hẹp khung chi tiết nằm trên lưới: cuộn tới để người dùng thấy ngay căn vừa chọn.
  useEffect(() => { ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }, [apt.id]);

  return (
    <aside ref={ref} className="panel ql-apt-detail fade-in" style={blockStyle(apt.block)} aria-label={`Chi tiết căn ${apt.number}`}>
      <div className="ql-apt-detail-head">
        <div className="eyebrow">Thông tin căn hộ</div>
        <button className="btn-icon" onClick={onClose} aria-label="Đóng chi tiết căn hộ"><X className="w-4 h-4" /></button>
        <div className="ql-apt-big">{apt.number}</div>
        <div className="text-sm mt-2">Tòa {apt.block} · Tầng {apt.floor}</div>
      </div>

      <div className="panel-body stack">
        <div className="row">
          <cfg.icon className="w-5 h-5" style={{ color: cfg.color }} />
          <div>
            <div className="eyebrow">Trạng thái</div>
            <Badge tone={cfg.tone} dot>{cfg.label}</Badge>
          </div>
        </div>

        {apt.residentName && (
          <div className="ql-person">
            <span className="ql-avatar" aria-hidden="true">{apt.residentName.charAt(0)}</span>
            <div className="flex-1">
              <div className="eyebrow">Cư dân</div>
              <div className="font-semibold">{apt.residentName}</div>
            </div>
          </div>
        )}

        <dl className="kv-grid">
          <div><dt><SquareEqual className="w-3.5 h-3.5" /> Diện tích</dt><dd>{apt.area} m²</dd></div>
          <div><dt><BedDouble className="w-3.5 h-3.5" /> Phòng ngủ</dt><dd>{apt.bedrooms} phòng</dd></div>
          <div><dt><Bath className="w-3.5 h-3.5" /> Nhà vệ sinh</dt><dd>{apt.bathrooms} phòng</dd></div>
          <div><dt><DollarSign className="w-3.5 h-3.5" /> Phí hàng tháng</dt><dd className="tabular">{apt.monthlyFee.toLocaleString()}k</dd></div>
        </dl>

        {apt.note && (
          <div className="alert alert-warning"><StickyNote /><div className="alert-body">{apt.note}</div></div>
        )}
      </div>

      <div className="panel-footer">
        <button className="btn btn-secondary btn-sm flex-1" onClick={onEdit}>
          <Edit className="w-3.5 h-3.5" /> Chỉnh sửa
        </button>
        <button className="btn-icon danger" onClick={onDelete} aria-label={`Xóa căn hộ ${apt.number}`} title="Xóa căn hộ">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}

/* ─── Form Modal ─── */
/** Lấy câu giải thích của backend (RFC 7807), kèm chi tiết từng trường nếu có. */
function doiLoi(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Không kết nối được máy chủ.';
  const theoTruong = (err as ApiError & { errors?: Record<string, string> }).errors;
  if (theoTruong) return Object.entries(theoTruong).map(([k, v]) => `${k}: ${v}`).join(' · ');
  return err.detail;
}

type NumberField = 'floor' | 'area' | 'bedrooms' | 'bathrooms' | 'monthlyFee';
const NUMBER_FIELDS: { k: NumberField; l: string }[] = [
  { k: 'floor', l: 'Tầng' },
  { k: 'area', l: 'Diện tích (m²)' },
  { k: 'bedrooms', l: 'Phòng ngủ' },
  { k: 'bathrooms', l: 'Nhà vệ sinh' },
  { k: 'monthlyFee', l: 'Phí tháng (nghìn VND)' },
];

function ApartmentFormModal({ apt, onClose, onSave }: { apt?: Apartment; onClose: () => void; onSave: (a: Apartment) => void }) {
  const isEdit = !!apt;
  const initialRoomCode = isEdit && apt.number.startsWith(apt.block + '-')
    ? apt.number.substring(apt.block.length + 1)
    : (isEdit ? apt.number : '');

  const [form, setForm] = useState({
    roomCode: initialRoomCode,
    block: apt?.block ?? TOA,
    floor: apt?.floor ?? 1,
    area: apt?.area ?? 65,
    bedrooms: apt?.bedrooms ?? 2,
    bathrooms: apt?.bathrooms ?? 1,
    status: apt?.status ?? 'VACANT' as Apartment['status'],
    monthlyFee: apt?.monthlyFee ?? 3500,
    note: apt?.note ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [loi, setLoi] = useState('');
  const set = (k: string, v: string | number) => setForm(f => ({ ...f, [k]: v }));

  // [PL2 T04 - Trần Đoàn Khỏe] Chuẩn bị thông tin căn hộ để tạo mới hoặc cập nhật.
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoi('');
    try {
      // Phòng 101 ở hai tòa khác nhau sẽ có hai mã riêng, ví dụ A-101 và B-101.
      const number = `${form.block}-${form.roomCode}`;
      // Giá trị đọc từ ô nhập có thể là chuỗi. Chuyển sang số để API nhận đúng kiểu dữ liệu.
      const data = { ...form, number, floor: Number(form.floor), area: Number(form.area), bedrooms: Number(form.bedrooms), bathrooms: Number(form.bathrooms), monthlyFee: Number(form.monthlyFee) };
      // Khi sửa, API xác định căn bằng ID đã lưu. Khi tạo mới, máy chủ cấp ID cho căn.
      onSave(isEdit ? await apartmentsApi.update(apt!.id, data) : await apartmentsApi.create(data));
      onClose();
    } catch (err) {
      setLoi(doiLoi(err));   // trùng mã căn, sai định dạng mã, thiếu quyền ghi...
    } finally { setSaving(false); }
  };

  return (
    <Modal
      title={isEdit ? `Chỉnh sửa căn hộ ${apt?.number}` : 'Thêm căn hộ mới'}
      onClose={onClose}
      width={560}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
        <button type="submit" form="apartment-form" className="btn btn-primary" disabled={saving}>
          {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Thêm căn hộ'}</>}
        </button>
      </>}
    >
      <form id="apartment-form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <Field label="Mã căn hộ" htmlFor="apt-room" required hint={isEdit ? 'Không đổi được mã căn sau khi tạo.' : undefined}>
            <div className="ql-prefix-input">
              <span className="ql-prefix">{form.block}-</span>
              <input id="apt-room" className="form-input" type="text" placeholder="VD: 101"
                value={form.roomCode}
                onChange={e => set('roomCode', e.target.value)}
                required
                disabled={isEdit} />
            </div>
          </Field>

          <Field label="Tòa nhà" htmlFor="apt-block">
            <input id="apt-block" className="form-input" type="text" value={`Tòa ${form.block}`} readOnly disabled />
          </Field>

          {NUMBER_FIELDS.map(f => (
            <Field key={f.k} label={f.l} htmlFor={`apt-${f.k}`} required>
              <input id={`apt-${f.k}`} className="form-input" type="number"
                value={form[f.k]}
                onChange={e => set(f.k, Number(e.target.value))}
                required min={1} />
            </Field>
          ))}


          <div className="form-group span-2">
            <label className="ql-check">
              <input type="checkbox" checked={form.status === 'MAINTENANCE'}
                     onChange={e => set('status', e.target.checked ? 'MAINTENANCE' : 'VACANT')} />
              Đang bảo trì
            </label>
            <div className="form-hint">Có người ở / Trống do hệ thống tự tính từ danh bạ cư dân, không đặt tay được.</div>
          </div>

          <Field label="Ghi chú" htmlFor="apt-note" className="span-2">
            <input id="apt-note" className="form-input" type="text" placeholder="VD: Đang sửa chữa hệ thống điện" value={form.note} onChange={e => set('note', e.target.value)} />
          </Field>
        </div>

        {loi && <Alert tone="danger">{loi}</Alert>}
      </form>
    </Modal>
  );
}

/* ─── Main Page ─── */
export function ApartmentManagementPage() {
  const [apts, setApts] = useState<Apartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Apartment | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'import' | null>(null);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const [loiTrang, setLoiTrang] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoiTrang('');
    try {
      setApts(await apartmentsApi.list());
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // [PL2 T03 - Trần Đoàn Khỏe] Tra cứu căn hộ theo mã, tên cư dân và trạng thái.
  const filtered = apts.filter(a =>
    // Căn chưa có người ở có thể thiếu residentName. Dùng chuỗi rỗng để vẫn tra được theo mã căn.
    (a.number.toLowerCase().includes(search.toLowerCase()) || (a.residentName ?? '').toLowerCase().includes(search.toLowerCase())) &&
    (statusFilter ? a.status === statusFilter : true)
  );

  const handleSave = (a: Apartment) => {
    setApts(prev => {
      // Nếu ID đã có trong bảng thì thay dữ liệu dòng đó, nếu chưa có thì thêm căn mới ở đầu bảng.
      const idx = prev.findIndex(x => x.id === a.id);
      return idx >= 0 ? prev.map(x => x.id === a.id ? a : x) : [a, ...prev];
    });
    // Nếu đang mở chi tiết căn vừa sửa, cập nhật cả khung chi tiết để khớp với bảng.
    if (selected?.id === a.id) setSelected(a);
    toast.success(modal === 'edit' ? 'Đã cập nhật căn hộ thành công.' : 'Đã thêm căn hộ mới.');
  };

  const handleDelete = async (apt: Apartment) => {
    const ok = await confirm({
      title: `Xóa căn hộ "${apt.number}"?`,
      message: 'Hành động này không thể hoàn tác.',
      confirmText: 'Xác nhận xóa',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await apartmentsApi.remove(apt.id);
      setApts(prev => prev.filter(a => a.id !== apt.id));
      setSelected(null);
      toast.success('Đã xóa căn hộ thành công.');
    } catch (err) {
      // Backend chặn xóa căn đang có người cư trú.
      toast.error(doiLoi(err));
    }
  };

  const xuatExcel = async () => {
    setExporting(true);
    try {
      await excelApi.tai('/residence/apartments/export.xlsx', `can-ho_${ngayDiaPhuong()}.xlsx`);
    } catch (err) {
      toast.error(doiLoi(err));
    } finally {
      setExporting(false);
    }
  };

  const occupiedCount = apts.filter(a => a.status === 'OCCUPIED').length;
  const vacantCount = apts.filter(a => a.status === 'VACANT').length;
  const maintCount = apts.filter(a => a.status === 'MAINTENANCE').length;
  const occupancyRate = apts.length ? Math.round((occupiedCount / apts.length) * 100) : 0;
  const pct = (n: number) => `${apts.length ? (n / apts.length) * 100 : 0}%`;

  return (
    <div className="fade-in stack-lg ql-page">
      {/* Modals */}
      {modal === 'create' && <ApartmentFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <ApartmentFormModal apt={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'import' && (
        <ExcelImportModal title="Nhập căn hộ từ Excel"
          importPath="/residence/apartments/import" templatePath="/residence/apartments/import-template.xlsx" templateFileName="mau-nhap-can-ho.xlsx"
          description="Khớp theo Mã căn hộ: đã có thì cập nhật, chưa có thì tạo mới. Trạng thái ghi Đang ở / Trống / Bảo trì."
          onClose={() => setModal(null)} onDone={() => { setSelected(null); void load(); }} />
      )}

      <PageHeader
        title="Quản lý căn hộ"
        subtitle="Tổng quan tình trạng toàn bộ căn hộ trong tòa nhà."
        actions={<>
          <button className="btn btn-secondary" onClick={() => void xuatExcel()} disabled={exporting}>
            {exporting ? <Loader2 className="w-4 h-4 spin" /> : <Download className="w-4 h-4" />} Xuất Excel
          </button>
          <button className="btn btn-secondary" onClick={() => setModal('import')}><Upload className="w-4 h-4" /> Nhập Excel</button>
          <button className="btn btn-primary" onClick={() => setModal('create')}><Plus className="w-4 h-4" /> Thêm căn hộ</button>
        </>}
      />

      {/* Occupancy Bar */}
      <Panel>
        <div className="row ql-between mb-4">
          <div>
            <div className="eyebrow">Tỷ lệ lấp đầy</div>
            <div className="ql-big-stat text-accent tabular">{loading ? '—' : `${occupancyRate}%`}</div>
          </div>
          <div className="row gap-5">
            {[
              { label: 'Tổng căn hộ', val: apts.length, color: 'var(--text-primary)' },
              { label: 'Đã có người ở', val: occupiedCount, color: STATUS_CFG.OCCUPIED.color },
              { label: 'Còn trống', val: vacantCount, color: STATUS_CFG.VACANT.color },
              { label: 'Bảo trì', val: maintCount, color: STATUS_CFG.MAINTENANCE.color },
            ].map(s => (
              <div key={s.label} className="ql-stat-inline">
                <strong className="tabular" style={{ color: s.color }}>{s.val}</strong>
                <span className="text-xs text-muted">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="ql-occupancy-bar" role="img" aria-label={`Có người ở ${occupiedCount}, bảo trì ${maintCount}, còn trống ${vacantCount}`}>
          <span style={{ width: pct(occupiedCount), background: STATUS_CFG.OCCUPIED.color }} />
          <span style={{ width: pct(maintCount), background: STATUS_CFG.MAINTENANCE.color }} />
          <span className="ql-occupancy-rest" />
        </div>
        <div className="row mt-2">
          <span className="ql-legend"><i style={{ background: STATUS_CFG.OCCUPIED.color }} />Có người ở</span>
          <span className="ql-legend"><i style={{ background: STATUS_CFG.MAINTENANCE.color }} />Bảo trì</span>
          <span className="ql-legend"><i className="ql-occupancy-rest" />Còn trống</span>
        </div>
      </Panel>

      {/* Toolbar */}
      <div className="toolbar">
        <SearchBox value={search} onChange={setSearch} placeholder="Tìm căn hộ, cư dân…" />
        <select className="form-input compact" aria-label="Lọc theo trạng thái" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          <option value="OCCUPIED">Có người</option>
          <option value="VACANT">Trống</option>
          <option value="MAINTENANCE">Bảo trì</option>
        </select>
        <span className="ml-auto text-sm text-muted">{filtered.length} căn hộ</span>
        <button className="btn-icon" onClick={() => void load()} disabled={loading} aria-label="Tải lại danh sách" title="Tải lại">
          <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} />
        </button>
      </div>

      {loiTrang && !loading ? (
        <Alert tone="danger" title="Không tải được danh sách căn hộ" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
          {loiTrang}
        </Alert>
      ) : (
        /* Card grid + side panel */
        <div className={`ql-apt-layout ${selected ? 'has-detail' : ''}`}>
          {loading ? (
            <div className="ql-apt-grid">
              {Array.from({ length: 12 }).map((_, i) => <div key={i} className="panel panel-body"><Skeleton lines={4} /></div>)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="panel">
              {apts.length === 0
                ? <EmptyState icon={<Building2 className="w-5 h-5" />} title="Chưa có căn hộ" description="Thêm căn hộ đầu tiên để bắt đầu quản lý." action={<button className="btn btn-primary btn-sm" onClick={() => setModal('create')}><Plus className="w-4 h-4" /> Thêm căn hộ</button>} />
                : <EmptyState icon={<Building2 className="w-5 h-5" />} title="Không tìm thấy căn hộ nào" description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc." />}
            </div>
          ) : (
            <div className="ql-apt-grid">
              {filtered.map(apt => (
                <ApartmentCard key={apt.id} apt={apt} selected={selected?.id === apt.id} onClick={() => setSelected(apt.id === selected?.id ? null : apt)} />
              ))}
            </div>
          )}

          {selected && (
            <SidePanel
              apt={selected}
              onEdit={() => setModal('edit')}
              onDelete={() => void handleDelete(selected)}
              onClose={() => setSelected(null)}
            />
          )}
        </div>
      )}
    </div>
  );
}
