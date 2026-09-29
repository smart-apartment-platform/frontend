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

function StatCard({ label, value, detail, icon: Icon, tone }: {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <div className="glass-panel stat-card">
      <div className="stat-header"><span style={{ color: tone }}><Icon className="w-5 h-5" /></span></div>
      <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{value}</div>
      <span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{label}</span>
      <small style={{ display: 'block', color: 'var(--text-secondary)', marginTop: '.35rem' }}>{detail}</small>
    </div>
  );
}

function StatusRow({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const percent = total ? Math.round((value / total) * 100) : 0;
  return (
    <div style={{ display: 'grid', gap: '.35rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.75rem', fontSize: '.82rem' }}>
        <span>{label}</span>
        <strong>{value} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({percent}%)</span></strong>
      </div>
      <div style={{ height: 7, borderRadius: 99, background: 'var(--surface-color)', overflow: 'hidden' }}>
        <div style={{ width: `${percent}%`, height: '100%', borderRadius: 99, background: color, transition: 'width .25s' }} />
      </div>
    </div>
  );
}

function QuickLink({ to, label, detail, icon: Icon }: { to: string; label: string; detail: string; icon: LucideIcon }) {
  return (
    <Link to={to} style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.85rem', border: '1px solid var(--surface-border)', borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', textDecoration: 'none' }}>
      <span style={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: 'var(--radius-md)', background: 'var(--primary-light)', color: 'var(--primary-color)' }}><Icon className="w-4 h-4" /></span>
      <span style={{ flex: 1 }}><strong style={{ display: 'block', fontSize: '.85rem' }}>{label}</strong><small style={{ color: 'var(--text-muted)' }}>{detail}</small></span>
      <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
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
    <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '.25rem' }}>Tổng quan hệ thống</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Số liệu trực tiếp từ tài khoản, cư dân, căn hộ và thu phí.</p>
        </div>
        <button className="btn btn-secondary" onClick={() => void refresh()} disabled={loading || refreshing}>
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> {refreshing ? 'Đang tải…' : 'Làm mới'}
        </button>
      </div>

      {error && <div style={{ padding: '.75rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--danger-color)', background: 'var(--danger-light)', color: 'var(--danger-color)', fontSize: '.85rem' }}>{error}</div>}
      {loading && <div style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>Đang đồng bộ số liệu…</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '1rem' }}>
        <StatCard label="Tài khoản" value={accounts.length} detail={`${activeAccounts} hoạt động · ${lockedAccounts} bị khóa`} icon={Users} tone="var(--primary-color)" />
        <StatCard label="Cư dân đang ở" value={activeResidents} detail={`${verifiedResidents}/${residents.length} hồ sơ đã xác thực`} icon={Home} tone="var(--success-color)" />
        <StatCard label="Căn hộ đang ở" value={occupiedApartments} detail={`${vacantApartments} trống · ${maintenanceApartments} bảo trì`} icon={Building2} tone="var(--warning-color)" />
        <StatCard label="Còn phải thu" value={moneyText(revenue.outstandingAmount)} detail={`${revenue.totalInvoices} hóa đơn · đã thu ${collectedPercent}%`} icon={Wallet} tone="var(--danger-color)" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1.25rem', alignItems: 'start' }}>
        <section className="glass-panel" style={{ padding: '1.25rem', display: 'grid', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.55rem' }}><Activity className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /><h2 style={{ fontSize: '1.05rem', margin: 0 }}>Phân bổ vận hành</h2></div>
          <StatusRow label="Căn hộ đã có người ở" value={occupiedApartments} total={apartments.length} color="var(--success-color)" />
          <StatusRow label="Căn hộ còn trống" value={vacantApartments} total={apartments.length} color="var(--warning-color)" />
          <StatusRow label="Cư dân đã xác thực CCCD" value={verifiedResidents} total={residents.length} color="var(--primary-color)" />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.5rem', paddingTop: '.25rem' }}>
            {Object.entries(roleCounts).map(([role, count]) => <span key={role} className="badge">{role}: {count}</span>)}
            {!accounts.length && <span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>Chưa có tài khoản.</span>}
          </div>
        </section>

        <section className="glass-panel" style={{ padding: '1.25rem', display: 'grid', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.55rem' }}><Receipt className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /><h2 style={{ fontSize: '1.05rem', margin: 0 }}>Tình hình thu phí</h2></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '.75rem' }}>
            <div style={{ padding: '.8rem', borderRadius: 'var(--radius-md)', background: 'rgba(16,185,129,.08)' }}><small style={{ color: 'var(--text-muted)' }}>Đã thu</small><strong style={{ display: 'block', color: 'var(--success-color)', marginTop: '.25rem' }}>{moneyText(revenue.collectedAmount)}</strong></div>
            <div style={{ padding: '.8rem', borderRadius: 'var(--radius-md)', background: 'rgba(245,158,11,.08)' }}><small style={{ color: 'var(--text-muted)' }}>Chờ thu</small><strong style={{ display: 'block', color: 'var(--warning-color)', marginTop: '.25rem' }}>{moneyText(revenue.outstandingAmount)}</strong></div>
            <div style={{ padding: '.8rem', borderRadius: 'var(--radius-md)', background: 'var(--surface-color)' }}><small style={{ color: 'var(--text-muted)' }}>Tổng phải thu</small><strong style={{ display: 'block', marginTop: '.25rem' }}>{moneyText(revenue.billedAmount)}</strong></div>
          </div>
          <StatusRow label="Đã thanh toán" value={revenue.paidInvoices} total={revenue.totalInvoices} color="var(--success-color)" />
          <StatusRow label="Chưa thanh toán" value={revenue.unpaidInvoices} total={revenue.totalInvoices} color="var(--warning-color)" />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.75rem', color: 'var(--text-muted)', fontSize: '.8rem' }}><span><Clock3 className="w-3.5 h-3.5" style={{ verticalAlign: '-.15em', marginRight: '.25rem' }} />Đang xử lý: {revenue.processingInvoices}</span><span>Quá hạn: {revenue.overdueInvoices}</span><span>Đã hủy: {revenue.cancelledInvoices}</span></div>
        </section>
      </div>

      <section className="glass-panel" style={{ padding: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '.55rem', marginBottom: '1rem' }}><ShieldCheck className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /><h2 style={{ fontSize: '1.05rem', margin: 0 }}>Truy cập nhanh</h2></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '.75rem' }}>
          <QuickLink to="/accounts" label="Tài khoản" detail="Phân quyền và trạng thái" icon={Users} />
          <QuickLink to="/residents" label="Cư dân" detail="Hồ sơ và xác thực CCCD" icon={Home} />
          <QuickLink to="/apartments" label="Căn hộ" detail="Danh mục và tình trạng ở" icon={Building2} />
          <QuickLink to="/billing" label="Thu phí" detail="Hóa đơn và thanh toán" icon={Receipt} />
        </div>
      </section>

      {loadedAt && <div style={{ color: 'var(--text-muted)', fontSize: '.75rem', textAlign: 'right' }}>Cập nhật lúc {loadedAt.toLocaleTimeString('vi-VN')}</div>}
    </div>
  );
}

