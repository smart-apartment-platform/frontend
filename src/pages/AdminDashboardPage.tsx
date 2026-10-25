import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, Building2, ChevronRight, Clock3, Home, Receipt, RefreshCw,
  ShieldCheck, Users, Wallet, type LucideIcon,
} from 'lucide-react';
import { usersApi, type Account } from '../api/users';
import { residentsApi, type Resident } from '../api/residents';
import { apartmentsApi, type Apartment } from '../api/apartments';
import { managerApi, type ManagerRevenueSummary } from '../api/manager';
import { ApiError } from '../api/client';
import { PageHeader, Panel, Alert, LoadingState, StatCard } from '../components/ui';
import '../styles/quan-tri.css';

const EMPTY_REVENUE: ManagerRevenueSummary = {
  totalInvoices: 0,
  paidInvoices: 0,
  unpaidInvoices: 0,
  processingInvoices: 0,
  overdueInvoices: 0,
  cancelledInvoices: 0,
  billedAmount: 0,
  collectedAmount: 0,
  outstandingAmount: 0,
};

type Snapshot = {
  accounts: Account[];
  residents: Resident[];
  apartments: Apartment[];
  revenue: ManagerRevenueSummary;
};

const EMPTY_SNAPSHOT: Snapshot = { accounts: [], residents: [], apartments: [], revenue: EMPTY_REVENUE };

function errorText(error: unknown) {
  return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.';
}

function moneyText(value: number) {
  return `${new Intl.NumberFormat('vi-VN').format(value)} đ`;
}

function StatusRow({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const percent = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="meter">
      <div className="row text-sm justify-between">
        <span>{label}</span>
        <strong className="tabular">{value} <span className="text-muted font-medium">({percent}%)</span></strong>
      </div>
      <div className="meter-track" role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="meter-fill" style={{ width: `${percent}%`, background: color }} />
      </div>
    </div>
  );
}

function QuickLink({ to, label, detail, icon: Icon }: { to: string; label: string; detail: string; icon: LucideIcon }) {
  return (
    <Link to={to} className="quick-link">
      <span className="ql-icon"><Icon className="w-4 h-4" /></span>
      <span className="flex-1"><strong className="text-sm">{label}</strong><small className="text-muted">{detail}</small></span>
      <ChevronRight className="w-4 h-4 text-muted" />
    </Link>
  );
}

export function AdminDashboardPage() {
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [accounts, residents, apartments, revenue] = await Promise.all([
        usersApi.list(),
        residentsApi.list(),
        apartmentsApi.list(),
        managerApi.revenue(),
      ]);
      setSnapshot({ accounts, residents, apartments, revenue });
      setLoadedAt(new Date());
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const { accounts, residents, apartments, revenue } = snapshot;
  const activeAccounts = accounts.filter(account => account.status === 'ACTIVE').length;
  const lockedAccounts = accounts.filter(account => account.status === 'LOCKED').length;
  const activeResidents = residents.filter(resident => resident.status === 'ACTIVE').length;
  const verifiedResidents = residents.filter(resident => resident.verificationStatus === 'VERIFIED').length;
  const occupiedApartments = apartments.filter(apartment => apartment.status === 'OCCUPIED').length;
  const vacantApartments = apartments.filter(apartment => apartment.status === 'VACANT').length;
  const maintenanceApartments = apartments.filter(apartment => apartment.status === 'MAINTENANCE').length;
  const roleCounts = useMemo(() => accounts.reduce<Record<string, number>>((counts, account) => {
    counts[account.role] = (counts[account.role] ?? 0) + 1;
    return counts;
  }, {}), [accounts]);
  const collectedPercent = revenue.billedAmount ? Math.round((revenue.collectedAmount / revenue.billedAmount) * 100) : 0;

  return (
    <div className="fade-in stack-lg quan-tri-page">
      <PageHeader
        title="Tổng quan hệ thống"
        subtitle="Số liệu trực tiếp từ tài khoản, cư dân, căn hộ và thu phí."
        icon={<Activity className="w-5 h-5" />}
        actions={
          <button className="btn btn-secondary btn-sm" onClick={() => void refresh()} disabled={loading || refreshing}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> {refreshing ? 'Đang tải…' : 'Làm mới'}
          </button>
        }
      />

      {error && (
        <Alert tone="danger" title="Không tải được số liệu"
          action={<button className="btn btn-secondary btn-sm" onClick={() => void refresh()} disabled={refreshing}>Thử lại</button>}>
          {error}
        </Alert>
      )}

      {loading && !loadedAt ? <LoadingState label="Đang đồng bộ số liệu…" /> : <>
        <div className="stat-grid-4">
          <StatCard to="/accounts" label="Tài khoản" value={accounts.length} hint={`${activeAccounts} hoạt động · ${lockedAccounts} bị khóa`} icon={<Users className="w-5 h-5" />} />
          <StatCard to="/residents" label="Cư dân đang ở" value={activeResidents} hint={`${verifiedResidents}/${residents.length} hồ sơ đã xác thực`} icon={<Home className="w-5 h-5" />} tone="success" />
          <StatCard to="/apartments" label="Căn hộ đang ở" value={occupiedApartments} hint={`${vacantApartments} trống · ${maintenanceApartments} bảo trì`} icon={<Building2 className="w-5 h-5" />} tone="warning" />
          <StatCard to="/billing" label="Còn phải thu" value={moneyText(revenue.outstandingAmount)} hint={`${revenue.totalInvoices} hóa đơn · đã thu ${collectedPercent}%`} icon={<Wallet className="w-5 h-5" />} tone="danger" />
        </div>

        <div className="grid-2 items-start">
          <Panel title="Phân bổ vận hành" icon={<Activity className="w-4 h-4 text-accent" />}>
            <div className="stack">
              <StatusRow label="Căn hộ đã có người ở" value={occupiedApartments} total={apartments.length} color="var(--success-color)" />
              <StatusRow label="Căn hộ còn trống" value={vacantApartments} total={apartments.length} color="var(--warning-color)" />
              <StatusRow label="Cư dân đã xác thực CCCD" value={verifiedResidents} total={residents.length} color="var(--primary-color)" />
              <div className="row gap-2">
                {Object.entries(roleCounts).map(([role, count]) => <span key={role} className="badge badge-neutral">{role}: {count}</span>)}
                {!accounts.length && <span className="text-muted text-sm">Chưa có tài khoản.</span>}
              </div>
            </div>
          </Panel>

          <Panel title="Tình hình thu phí" icon={<Receipt className="w-4 h-4 text-accent" />}>
            <div className="stack">
              <div className="grid-3 gap-3">
                <div className="money-tile"><small className="text-muted">Đã thu</small><strong className="text-success tabular">{moneyText(revenue.collectedAmount)}</strong></div>
                <div className="money-tile"><small className="text-muted">Chờ thu</small><strong className="text-warning tabular">{moneyText(revenue.outstandingAmount)}</strong></div>
                <div className="money-tile"><small className="text-muted">Tổng phải thu</small><strong className="tabular">{moneyText(revenue.billedAmount)}</strong></div>
              </div>
              <StatusRow label="Đã thanh toán" value={revenue.paidInvoices} total={revenue.totalInvoices} color="var(--success-color)" />
              <StatusRow label="Chưa thanh toán" value={revenue.unpaidInvoices} total={revenue.totalInvoices} color="var(--warning-color)" />
              <div className="row text-muted text-xs">
                <span className="row gap-1"><Clock3 className="w-3.5 h-3.5" />Đang xử lý: {revenue.processingInvoices}</span>
                <span>Quá hạn: {revenue.overdueInvoices}</span>
                <span>Đã hủy: {revenue.cancelledInvoices}</span>
              </div>
            </div>
          </Panel>
        </div>

        <Panel title="Truy cập nhanh" icon={<ShieldCheck className="w-4 h-4 text-accent" />}>
          <div className="grid-auto">
            <QuickLink to="/accounts" label="Tài khoản" detail="Phân quyền và trạng thái" icon={Users} />
            <QuickLink to="/residents" label="Cư dân" detail="Hồ sơ và xác thực CCCD" icon={Home} />
            <QuickLink to="/apartments" label="Căn hộ" detail="Danh mục và tình trạng ở" icon={Building2} />
            <QuickLink to="/billing" label="Thu phí" detail="Hóa đơn và thanh toán" icon={Receipt} />
          </div>
        </Panel>
      </>}

      {loadedAt && <div className="text-muted text-xs text-right">Cập nhật lúc {loadedAt.toLocaleTimeString('vi-VN')}</div>}
    </div>
  );
}
