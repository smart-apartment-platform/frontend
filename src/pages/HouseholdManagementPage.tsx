import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { householdsApi, type Household, type HouseholdInput, type HouseholdMemberInput, type HouseholdStatus } from '../api/households';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { ApiError } from '../api/client';
import { Modal, PageHeader, Badge, EmptyState, LoadingState, Alert, StatCard, SearchBox, Field, useToast, useConfirm, type Tone } from '../components/ui';
import '../styles/quan-ly-cu-dan.css';
import {
  Calendar, ChevronDown, ChevronUp, Edit, Home, Plus, RefreshCw, Save,
  Star, Trash2, User, UserPlus, Users,
} from 'lucide-react';
import { ngayDiaPhuong } from '../utils/ngay';

const TODAY = ngayDiaPhuong();
const STATUS_LABEL: Record<HouseholdStatus, string> = { APPROVED: 'Đã duyệt', PENDING: 'Chờ duyệt', MOVED_OUT: 'Đã chuyển đi' };
const STATUS_TONE: Record<HouseholdStatus, Tone> = { APPROVED: 'success', PENDING: 'warning', MOVED_OUT: 'neutral' };
// Mã quan hệ khớp backend (cùng danh sách với app mobile và cổng cư dân).
const RELATIONS = [
  { value: 'SPOUSE', label: 'Vợ/chồng' },
  { value: 'CHILD', label: 'Con' },
  { value: 'PARENT', label: 'Cha/mẹ' },
  { value: 'SIBLING', label: 'Anh/chị/em' },
  { value: 'GRANDPARENT', label: 'Ông/bà' },
  { value: 'GRANDCHILD', label: 'Cháu' },
  { value: 'RELATIVE', label: 'Người thân' },
  { value: 'TENANT', label: 'Người thuê' },
  { value: 'OTHER', label: 'Khác' },
];
const RELATION_LABEL: Record<string, string> = Object.fromEntries(RELATIONS.map(item => [item.value, item.label]));

function errorText(error: unknown) {
  return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.';
}

function newMember(isHead = false): HouseholdMemberInput {
  return { name: '', isHead, relation: isHead ? null : 'RELATIVE', dob: TODAY, phone: '', job: '' };
}

function HouseholdFormModal({ household, apartments, onClose, onSaved }: { household?: Household; apartments: Apartment[]; onClose: () => void; onSaved: (value: Household) => void }) {
  const isEdit = !!household;
  const [form, setForm] = useState<HouseholdInput>({
    apartment: household?.apartment ?? '',
    moveInDate: household?.moveInDate ?? TODAY,
    status: household?.status ?? 'PENDING',
    // Giữ residentId: thiếu nó thì backend coi như thành viên bị bỏ — mất liên kết hồ sơ,
    // người chưa có tài khoản còn bị chuyển đi và xóa khuôn mặt.
    members: household?.members.map(member => ({ name: member.name, isHead: member.isHead, relation: member.isHead ? null : member.relation, dob: member.dob, phone: member.phone ?? '', job: member.job ?? '', residentId: member.residentId ?? null })) ?? [newMember(true)],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const updateMember = (index: number, patch: Partial<HouseholdMemberInput>) => setForm(current => ({ ...current, members: current.members.map((member, i) => i === index ? { ...member, ...patch } : member) }));
  const addMember = () => setForm(current => ({ ...current, members: [...current.members, newMember()] }));
  const removeMember = (index: number) => setForm(current => ({ ...current, members: current.members.filter((_, i) => i !== index) }));

  // [PL2 T04 - Trần Đoàn Khỏe] Kiểm tra thành viên trước khi lưu hộ gia đình.
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      if (!form.members.length) throw new Error('Hộ gia đình phải có ít nhất một thành viên.');
      // Đếm số người được đánh dấu isHead để phát hiện cả trường hợp thiếu chủ hộ lẫn có nhiều chủ hộ.
      if (form.members.filter(member => member.isHead).length !== 1) throw new Error('Hộ gia đình phải có đúng một Chủ hộ.');
      // Mọi thành viên đều cần họ tên và ngày sinh. Riêng chủ hộ được bỏ trống quan hệ với chủ hộ.
      if (form.members.some(member => !member.name.trim() || !member.dob || (!member.isHead && !member.relation))) throw new Error('Vui lòng nhập họ tên, ngày sinh và quan hệ cho từng thành viên.');
      // Chuẩn hóa dữ liệu từng thành viên trước khi gửi chung với thông tin căn hộ trong một yêu cầu.
      const payload: HouseholdInput = { ...form, apartment: form.apartment.trim(), members: form.members.map(member => ({ ...member, name: member.name.trim(), phone: member.phone?.trim() || '', job: member.job?.trim() || '' })) };
      const saved = isEdit ? await householdsApi.update(household.id, payload) : await householdsApi.create(payload);
      onSaved(saved); onClose();
    } catch (err) { setError(errorText(err)); }
    finally { setSaving(false); }
  }

  return <Modal
    title={isEdit ? 'Chỉnh sửa hộ gia đình' : 'Tạo hộ gia đình'}
    onClose={onClose}
    width={680}
    footer={<>
      <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
      <button type="submit" form="household-form" className="btn btn-primary" disabled={saving}>{saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu…</> : <><Save className="w-4 h-4" /> {isEdit ? 'Lưu thay đổi' : 'Tạo hộ gia đình'}</>}</button>
    </>}
  >
    <form id="household-form" onSubmit={submit} className="stack">
      <div className="form-grid">
        <Field label="Căn hộ" htmlFor="hh-apartment" required>
          <select id="hh-apartment" className="form-input" required value={form.apartment} onChange={event => setForm(current => ({ ...current, apartment: event.target.value }))}>
            <option value="">Chọn căn hộ</option>
            {apartments.map(apartment => <option key={apartment.id} value={apartment.number}>{apartment.number} · Tòa {apartment.block}</option>)}
          </select>
        </Field>
        <Field label="Ngày chuyển vào" htmlFor="hh-move-in" required>
          <input id="hh-move-in" className="form-input" type="date" required value={form.moveInDate} onChange={event => setForm(current => ({ ...current, moveInDate: event.target.value }))} />
        </Field>
        <Field label="Trạng thái" htmlFor="hh-status">
          <select id="hh-status" className="form-input" value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value as HouseholdStatus }))}>
            <option value="PENDING">Chờ duyệt</option>
            <option value="APPROVED">Đã duyệt</option>
            <option value="MOVED_OUT">Đã chuyển đi</option>
          </select>
        </Field>
      </div>

      <div className="row ql-between">
        <strong className="text-sm">Thành viên hộ gia đình ({form.members.length})</strong>
        <button type="button" className="btn btn-secondary btn-sm" onClick={addMember}><UserPlus className="w-3.5 h-3.5" /> Thêm thành viên</button>
      </div>

      {form.members.map((member, index) => (
        <div key={index} className="ql-member">
          <div className="row ql-between mb-4">
            <span className="eyebrow">Thành viên {index + 1}</span>
            <button type="button" className="btn-icon danger" title="Xóa thành viên" aria-label={`Xóa thành viên ${index + 1}`} disabled={form.members.length === 1} onClick={() => removeMember(index)}><Trash2 className="w-4 h-4" /></button>
          </div>
          <div className="form-grid">
            <Field label="Họ tên" htmlFor={`hh-name-${index}`} required>
              <input id={`hh-name-${index}`} className="form-input" required value={member.name} onChange={event => updateMember(index, { name: event.target.value })} placeholder="Nguyễn Văn A" />
            </Field>
            <Field label="Quan hệ" htmlFor={`hh-relation-${index}`}>
              <select id={`hh-relation-${index}`} className="form-input" value={member.isHead ? 'HEAD' : member.relation ?? ''}
                onChange={event => updateMember(index, event.target.value === 'HEAD' ? { isHead: true, relation: null } : { isHead: false, relation: event.target.value })}>
                <option value="HEAD">Chủ hộ</option>
                {RELATIONS.map(relation => <option key={relation.value} value={relation.value}>{relation.label}</option>)}
              </select>
            </Field>
            <Field label="Ngày sinh" htmlFor={`hh-dob-${index}`} required>
              <input id={`hh-dob-${index}`} className="form-input" type="date" required value={member.dob} onChange={event => updateMember(index, { dob: event.target.value })} />
            </Field>
            <Field label="Số điện thoại" htmlFor={`hh-phone-${index}`}>
              <input id={`hh-phone-${index}`} className="form-input" type="tel" value={member.phone ?? ''} onChange={event => updateMember(index, { phone: event.target.value })} placeholder="090..." />
            </Field>
            <Field label="Nghề nghiệp" htmlFor={`hh-job-${index}`} className="span-2">
              <input id={`hh-job-${index}`} className="form-input" value={member.job ?? ''} onChange={event => updateMember(index, { job: event.target.value })} placeholder="Nghề nghiệp" />
            </Field>
          </div>
        </div>
      ))}

      {error && <Alert tone="danger">{error}</Alert>}
    </form>
  </Modal>;
}

function MemberList({ household }: { household: Household }) {
  return <div className="ql-member-list">
    {household.members.map((member, index) => (
      <div key={member.id || `${member.name}-${index}`} className="ql-member-item">
        <span className="ql-avatar" aria-hidden="true">{member.isHead ? <Star className="w-4 h-4" /> : <User className="w-4 h-4" />}</span>
        <div className="flex-1">
          <div className="font-semibold text-sm truncate">{member.name}</div>
          <div className="text-xs text-muted">{member.isHead ? 'Chủ hộ' : RELATION_LABEL[member.relation ?? ''] ?? member.relation ?? '—'} · {member.dob}{member.phone ? ` · ${member.phone}` : ''}</div>
        </div>
      </div>
    ))}
  </div>;
}

export function HouseholdManagementPage() {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<HouseholdStatus | ''>('');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<Household | undefined>();
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const [nextHouseholds, nextApartments] = await Promise.all([householdsApi.list(), apartmentsApi.list()]); setHouseholds(nextHouseholds); setApartments(nextApartments); }
    catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return households.filter(household =>
      (!statusFilter || household.status === statusFilter) &&
      (!keyword || household.apartment.toLowerCase().includes(keyword) || household.headName.toLowerCase().includes(keyword) || household.members.some(member => member.name.toLowerCase().includes(keyword))));
  }, [households, search, statusFilter]);
  const apartmentMap = useMemo(() => new Map(apartments.map(apartment => [apartment.number, apartment])), [apartments]);
  const totalMembers = households.reduce((total, household) => total + household.members.length, 0);
  const pending = households.filter(household => household.status === 'PENDING').length;

  function saved(value: Household) { setHouseholds(current => current.some(item => item.id === value.id) ? current.map(item => item.id === value.id ? value : item) : [value, ...current]); toast.success(modal === 'edit' ? 'Đã cập nhật hộ gia đình.' : 'Đã tạo hộ gia đình.'); }
  async function remove(household: Household) {
    const ok = await confirm({
      title: `Xóa hồ sơ hộ tại căn hộ ${household.apartment}?`,
      message: 'Toàn bộ danh sách thành viên của hộ sẽ bị xóa theo hồ sơ này.',
      confirmText: 'Xác nhận xóa',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await householdsApi.remove(household.id);
      setHouseholds(current => current.filter(item => item.id !== household.id));
      toast.success('Đã xóa hộ gia đình.');
    } catch (err) { toast.error(errorText(err)); }
  }
  const toggle = (id: string) => setExpanded(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const openCreate = () => { setSelected(undefined); setModal('create'); };

  return <div className="fade-in stack-lg ql-page">
    {modal === 'create' && <HouseholdFormModal apartments={apartments} onClose={() => setModal(null)} onSaved={saved} />}
    {modal === 'edit' && selected && <HouseholdFormModal household={selected} apartments={apartments} onClose={() => setModal(null)} onSaved={saved} />}

    <PageHeader
      title="Quản lý hộ gia đình"
      subtitle="Quản lý hồ sơ cư trú, chủ hộ và thành viên theo từng căn hộ."
      actions={<button className="btn btn-primary" onClick={openCreate}><Plus className="w-4 h-4" /> Tạo hộ gia đình</button>}
    />

    <div className="grid-3">
      <StatCard icon={<Home className="w-4 h-4" />} label="Hộ gia đình" value={loading ? '—' : households.length} />
      <StatCard icon={<Users className="w-4 h-4" />} label="Tổng thành viên" value={loading ? '—' : totalMembers} tone="success" />
      <StatCard icon={<Calendar className="w-4 h-4" />} label="Hồ sơ chờ duyệt" value={loading ? '—' : pending} tone="warning" />
    </div>

    <div className="toolbar">
      <SearchBox value={search} onChange={setSearch} placeholder="Tìm căn hộ, chủ hộ hoặc thành viên…" />
      <select className="form-input compact" aria-label="Lọc theo trạng thái" value={statusFilter} onChange={event => setStatusFilter(event.target.value as HouseholdStatus | '')}>
        <option value="">Tất cả trạng thái</option>
        <option value="PENDING">Chờ duyệt</option>
        <option value="APPROVED">Đã duyệt</option>
        <option value="MOVED_OUT">Đã chuyển đi</option>
      </select>
      <span className="ml-auto text-sm text-muted">{filtered.length} hồ sơ</span>
      <button className="btn-icon" onClick={() => void load()} disabled={loading} aria-label="Tải lại danh sách" title="Tải lại">
        <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} />
      </button>
    </div>

    {error && !loading ? (
      <Alert tone="danger" title="Không tải được danh sách hộ gia đình" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>{error}</Alert>
    ) : loading ? (
      <div className="panel"><LoadingState label="Đang tải hộ gia đình…" /></div>
    ) : !filtered.length ? (
      <div className="panel">
        {search || statusFilter
          ? <EmptyState icon={<Users className="w-5 h-5" />} title="Không tìm thấy hồ sơ phù hợp" description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc." />
          : <EmptyState icon={<Users className="w-5 h-5" />} title="Chưa có hộ gia đình" description="Hãy tạo hồ sơ hộ gia đình đầu tiên." action={<button className="btn btn-primary btn-sm" onClick={openCreate}><Plus className="w-4 h-4" /> Tạo hộ gia đình</button>} />}
      </div>
    ) : (
      <div className="table-container panel">
        <table>
          <thead>
            <tr>
              <th>Căn hộ</th>
              <th>Chủ hộ</th>
              <th>Thành viên</th>
              <th>Ngày chuyển vào</th>
              <th>Trạng thái</th>
              <th className="actions">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(household => {
              const apartment = apartmentMap.get(household.apartment);
              const isOpen = expanded.has(household.id);
              return <Fragment key={household.id}>
                <tr>
                  <td className="ql-nowrap">
                    <span className="font-semibold">{household.apartment}</span>
                    <span className="cell-sub">Tòa {apartment?.block ?? '—'}{apartment ? ` · ${apartment.area} m² · ${apartment.bedrooms} PN` : ''}</span>
                  </td>
                  <td>{household.headName}</td>
                  <td className="tabular ql-nowrap">{household.members.length} người</td>
                  <td className="tabular ql-nowrap">{household.moveInDate}</td>
                  <td><Badge tone={STATUS_TONE[household.status]} dot>{STATUS_LABEL[household.status]}</Badge></td>
                  <td className="actions">
                    <button className="btn-icon" onClick={() => toggle(household.id)} aria-expanded={isOpen} aria-label={isOpen ? `Thu gọn thành viên hộ ${household.apartment}` : `Xem thành viên hộ ${household.apartment}`} title={isOpen ? 'Thu gọn' : 'Xem thành viên'}>
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    <button className="btn-icon" onClick={() => { setSelected(household); setModal('edit'); }} aria-label={`Sửa hộ ${household.apartment}`} title="Sửa"><Edit className="w-4 h-4" /></button>
                    <button className="btn-icon danger" onClick={() => void remove(household)} aria-label={`Xóa hộ ${household.apartment}`} title="Xóa hộ gia đình"><Trash2 className="w-4 h-4" /></button>
                  </td>
                </tr>
                {isOpen && <tr className="ql-expand-row"><td colSpan={6}><MemberList household={household} /></td></tr>}
              </Fragment>;
            })}
          </tbody>
        </table>
      </div>
    )}
  </div>;
}
