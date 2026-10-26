import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Edit, FileSignature, FileX, Plus, RefreshCw, StopCircle } from 'lucide-react';
import { leasesApi, type Lease, type LeaseStatus } from '../api/leases';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { residentsApi, type Resident } from '../api/residents';
import { Alert, Badge, EmptyState, PageHeader, SearchBox, Skeleton, StatCard, useToast, type Tone } from '../components/ui';
import { LeaseFormModal, LeaseTerminateModal } from './LeaseFormModal';
import { ngayVN, vnd } from './leaseShared';
import { doiLoi } from './residentErrors';
import '../styles/van-hanh.css';
import '../styles/hop-dong.css';

const STATUS_CFG: Record<LeaseStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: 'Đang hiệu lực', tone: 'success' },
  ENDED: { label: 'Đã hết hạn', tone: 'neutral' },
  TERMINATED: { label: 'Đã chấm dứt', tone: 'danger' },
};

function ConLai({ l }: { l: Lease }) {
  if (l.status === 'TERMINATED') return <span className="text-muted">Chấm dứt {ngayVN(l.terminatedAt)}</span>;
  if (l.status === 'ENDED' || l.daysLeft < 0) return <span className="text-muted">Đã hết hạn</span>;
  return <span className={l.expiringSoon ? 'text-warning font-semibold' : ''}>Còn {l.daysLeft} ngày</span>;
}

/** Hợp đồng thuê căn hộ: ban quản lý theo dõi thời hạn, tiền thuê, cọc; chấm dứt sớm có lý do. */
export function LeaseManagementPage() {
  const [leases, setLeases] = useState<Lease[]>([]);
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeaseStatus | ''>('');
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [modal, setModal] = useState<'create' | 'edit' | 'terminate' | null>(null);
  const [selected, setSelected] = useState<Lease | null>(null);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Tải hết một lần: cả thẻ số liệu lẫn bộ lọc đều tính trên cùng danh sách.
      setLeases(await leasesApi.list());
    } catch (err) { setError(doiLoi(err)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // Căn hộ và cư dân chỉ cần cho Modal tạo/sửa — lỗi thì Modal vẫn mở được với danh sách rỗng.
  useEffect(() => {
    apartmentsApi.list().then(setApartments).catch(() => {});
    residentsApi.list().then(setResidents).catch(() => {});
  }, []);

  const q = search.trim().toLowerCase();
  const filtered = leases.filter(l =>
    (!q || l.tenantName.toLowerCase().includes(q) || (l.tenantPhone ?? '').includes(q) || l.apartmentCode.toLowerCase().includes(q)) &&
    (!statusFilter || l.status === statusFilter) &&
    (!expiringOnly || l.expiringSoon));

  const activeCount = leases.filter(l => l.status === 'ACTIVE').length;
  const expiringCount = leases.filter(l => l.expiringSoon).length;
  const endedCount = leases.filter(l => l.status !== 'ACTIVE').length;

  const onSaved = (l: Lease, created: boolean) => {
    setLeases(prev => {
      const next = created ? [...prev, l] : prev.map(x => x.id === l.id ? l : x);
      return next.sort((a, b) => a.endDate.localeCompare(b.endDate));
    });
    toast.success(created ? `Đã tạo hợp đồng căn ${l.apartmentCode}.` : 'Đã cập nhật hợp đồng.');
  };

  const onTerminated = (l: Lease) => {
    setLeases(prev => prev.map(x => x.id === l.id ? l : x));
    toast.success(`Đã chấm dứt hợp đồng căn ${l.apartmentCode}.`);
  };

  const danhSach = () => {
    if (loading && !leases.length) return <div className="panel panel-body"><Skeleton lines={6} /></div>;
    if (error && !leases.length) return null;
    if (!filtered.length) {
      return (
        <div className="panel">
          {leases.length
            ? <EmptyState icon={<FileSignature className="w-6 h-6" />} title="Không có hợp đồng phù hợp" description="Thử đổi từ khóa hoặc bộ lọc." />
            : <EmptyState icon={<FileSignature className="w-6 h-6" />} title="Chưa có hợp đồng thuê nào"
                description="Ghi nhận hợp đồng để theo dõi thời hạn, tiền thuê và tiền cọc của từng căn hộ."
                action={<button className="btn btn-primary" onClick={() => setModal('create')}><Plus className="w-4 h-4" /> Tạo hợp đồng</button>} />}
        </div>
      );
    }
    return (
      <div className="table-container panel ops-table lease-table">
        <table>
          <thead>
            <tr><th>Căn hộ</th><th>Bên thuê</th><th>Thời hạn</th><th>Còn lại</th><th className="text-right">Tiền thuê/tháng</th><th className="text-right">Tiền cọc</th><th>Trạng thái</th><th className="actions">Thao tác</th></tr>
          </thead>
          <tbody>
            {filtered.map(l => {
              const st = STATUS_CFG[l.status];
              return (
                <tr key={l.id} className={l.expiringSoon ? 'lease-expiring' : undefined}>
                  <td className="font-semibold nowrap">{l.apartmentCode}</td>
                  <td><span className="font-medium">{l.tenantName}</span><span className="cell-sub">{l.tenantPhone || 'Chưa có SĐT'}</span></td>
                  <td className="tabular">{ngayVN(l.startDate)} – {ngayVN(l.endDate)}</td>
                  <td className="nowrap"><ConLai l={l} /></td>
                  <td className="text-right tabular">{vnd(l.monthlyRent)}</td>
                  <td className="text-right tabular">{vnd(l.deposit)}</td>
                  <td>
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {l.expiringSoon && <span className="cell-sub text-warning">Sắp hết hạn</span>}
                  </td>
                  <td className="actions">
                    <span className="row-actions">
                      <button className="btn-icon" title="Sửa" aria-label={`Sửa hợp đồng căn ${l.apartmentCode}`} onClick={() => { setSelected(l); setModal('edit'); }}><Edit className="w-4 h-4" /></button>
                      {l.status === 'ACTIVE' && (
                        <button className="btn btn-outline-danger btn-sm" onClick={() => { setSelected(l); setModal('terminate'); }}><StopCircle className="w-4 h-4" /> Chấm dứt</button>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="fade-in ops-page">
      {modal === 'create' && <LeaseFormModal apartments={apartments} residents={residents} onClose={() => setModal(null)} onSaved={onSaved} />}
      {modal === 'edit' && selected && <LeaseFormModal lease={selected} apartments={apartments} residents={residents} onClose={() => setModal(null)} onSaved={onSaved} />}
      {modal === 'terminate' && selected && <LeaseTerminateModal lease={selected} onClose={() => setModal(null)} onDone={onTerminated} />}

      <PageHeader
        title="Hợp đồng thuê"
        subtitle="Theo dõi thời hạn, tiền thuê và tiền cọc của các căn hộ cho thuê."
        actions={<>
          <button className="btn btn-secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới
          </button>
          <button className="btn btn-primary" onClick={() => setModal('create')}><Plus className="w-4 h-4" /> Tạo hợp đồng</button>
        </>}
      />

      <div className="stack">
        {error && (
          <Alert tone="danger" title="Không tải được danh sách hợp đồng" onClose={() => setError('')}
            action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}>Thử lại</button>}>
            {error}
          </Alert>
        )}

        <div className="ops-stats">
          <StatCard tone="success" icon={<FileSignature className="w-5 h-5" />} label="Đang hiệu lực" value={activeCount} />
          <StatCard tone="warning" icon={<CalendarClock className="w-5 h-5" />} label="Sắp hết hạn (30 ngày)" value={expiringCount} />
          <StatCard icon={<FileX className="w-5 h-5" />} label="Đã kết thúc" value={endedCount} hint="Hết hạn hoặc chấm dứt" />
        </div>

        <div>
          <div className="toolbar">
            <SearchBox value={search} onChange={setSearch} placeholder="Tìm tên, SĐT, căn hộ…" />
            <select className="form-input compact" value={statusFilter} onChange={e => setStatusFilter(e.target.value as LeaseStatus | '')} aria-label="Lọc theo trạng thái">
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang hiệu lực</option>
              <option value="ENDED">Đã hết hạn</option>
              <option value="TERMINATED">Đã chấm dứt</option>
            </select>
            <button type="button" className={`btn btn-sm ${expiringOnly ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={expiringOnly} onClick={() => setExpiringOnly(v => !v)}>
              <CalendarClock className="w-4 h-4" /> Sắp hết hạn (30 ngày)
            </button>
            <span className="ml-auto text-xs text-muted">Hiển thị {filtered.length} hợp đồng</span>
          </div>
          {danhSach()}
        </div>
      </div>
    </div>
  );
}
