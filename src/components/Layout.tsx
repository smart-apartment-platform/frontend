import { Outlet, Link, useLocation } from 'react-router-dom';
import { Activity, Users, Shield, Bell, LogOut, Sun, Moon, Menu, X, ChevronDown, User as UserIcon, Home, Building2, Car, Receipt, Video, Wrench, CalendarDays, Bot, ShieldAlert, ClipboardList, ScanFace, LayoutDashboard, AlertTriangle, ChevronRight, LayoutGrid, Package, ScanSearch, History, Users2, Siren, BellRing, DoorOpen, MoreHorizontal } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../auth/useAuth';
import { canSee } from '../auth/permissions';
import { EmergencyAlertBar } from './emergency/EmergencyAlertBar';
import { useNavBadges } from './useNavBadges';
import { openRealtime } from '../realtime/realtime';
import { AlertToasts } from './realtime/AlertToasts';

/** Số đỏ cạnh mục menu; 0 thì không vẽ gì. */
function NavBadge({ count }: { count?: number }) {
  if (!count) return null;
  return <span className="nav-badge" aria-label={`${count} việc mới`}>{count > 99 ? '99+' : count}</span>;
}

type NavItem = { path: string; label: string; icon: typeof Users };
type NavGroup = { label: string; items: NavItem[] };

const SECURITY_CHILDREN: NavItem[] = [
  { path: '/security', label: 'Tổng quan', icon: LayoutGrid },
  { path: '/security/canh-bao', label: 'Cảnh báo', icon: BellRing },
  { path: '/security/cua', label: 'Cổng ra vào', icon: DoorOpen },
  { path: '/security/khach', label: 'Khách thăm', icon: Users2 },
  { path: '/security/giao-hang', label: 'Giao hàng', icon: Package },
  { path: '/security/tra-cuu', label: 'Tra cứu & xác minh', icon: ScanSearch },
  { path: '/security/su-co', label: 'Sự cố', icon: AlertTriangle },
  { path: '/security/lich-su', label: 'Lịch sử ra/vào', icon: History },
];

/**
 * Menu chia nhóm theo nghiệp vụ. Mỗi vai trò chỉ thấy các mục `canSee` cho phép, nhóm
 * rỗng thì ẩn cả tiêu đề — nên một danh sách dùng chung cho cả bốn vai trò.
 */
const NAV_GROUPS: NavGroup[] = [
  { label: 'Tổng quan', items: [
    { path: '/admin', icon: Activity, label: 'Tổng quan hệ thống' },
    { path: '/dashboard', icon: LayoutDashboard, label: 'Bảng điều khiển tòa nhà' },
    { path: '/operations', icon: ClipboardList, label: 'Điều hành ban quản lý' },
    { path: '/resident', icon: Home, label: 'Tổng quan' },
  ] },
  { label: 'Quản trị hệ thống', items: [
    { path: '/accounts', icon: Users, label: 'Tài khoản' },
  ] },
  { label: 'Cư dân & căn hộ', items: [
    { path: '/residents', icon: Users, label: 'Cư dân' },
    { path: '/apartments', icon: Building2, label: 'Căn hộ' },
    { path: '/households', icon: Users2, label: 'Hộ gia đình' },
    { path: '/vehicles', icon: Car, label: 'Phương tiện' },
  ] },
  { label: 'Thu phí & dịch vụ', items: [
    { path: '/billing', icon: Receipt, label: 'Thu phí' },
    { path: '/parcels', icon: Package, label: 'Đơn hàng' },
    { path: '/facilities', icon: CalendarDays, label: 'Tiện ích' },
  ] },
  { label: 'An ninh', items: [
    { path: '/security', icon: ShieldAlert, label: 'Kiểm soát ra vào' },
    { path: '/quet-mat', icon: ScanFace, label: 'Quét mặt tại cổng' },
    { path: '/cameras', icon: Video, label: 'Camera an ninh' },
    { path: '/emergencies', icon: Siren, label: 'Khẩn cấp' },
  ] },
  { label: 'Căn hộ của tôi', items: [
    { path: '/resident/apartment', icon: Building2, label: 'Căn hộ & thành viên' },
    { path: '/phi-cua-toi', icon: Receipt, label: 'Phí & hóa đơn' },
    { path: '/resident/notifications', icon: Bell, label: 'Thông báo' },
  ] },
  { label: 'Dịch vụ', items: [
    { path: '/resident/visitors', icon: Users, label: 'Khách thăm' },
    { path: '/resident/parcels', icon: Package, label: 'Đơn hàng' },
    { path: '/resident/requests', icon: Wrench, label: 'Yêu cầu dịch vụ' },
    { path: '/resident/facilities', icon: CalendarDays, label: 'Đặt tiện ích' },
    { path: '/resident/assistant', icon: Bot, label: 'Trợ lý AI' },
  ] },
  { label: 'Cá nhân', items: [
    { path: '/profile', icon: UserIcon, label: 'Hồ sơ của tôi' },
  ] },
];

/** Thanh đáy trên điện thoại cho cư dân — bốn việc hay dùng nhất, còn lại nằm trong "Thêm". */
const RESIDENT_BOTTOM: NavItem[] = [
  { path: '/resident', icon: Home, label: 'Tổng quan' },
  { path: '/phi-cua-toi', icon: Receipt, label: 'Hóa đơn' },
  { path: '/resident/visitors', icon: Users, label: 'Khách' },
  { path: '/resident/requests', icon: Wrench, label: 'Yêu cầu' },
];

const ROLE_LABEL: Record<string, string> = { ADMIN: 'Quản trị viên', MANAGER: 'Ban quản lý', SECURITY: 'Bảo vệ', RESIDENT: 'Cư dân' };

/** Mục menu ứng với trang đang mở: khớp tiền tố dài nhất, để '/security/khach' ra "Khách thăm". */
function findCurrent(path: string, groups: NavGroup[]) {
  let best: { group: string; item: NavItem; parent?: NavItem } | undefined;
  const xet = (group: string, item: NavItem, parent?: NavItem) => {
    if ((path === item.path || path.startsWith(item.path + '/')) && (!best || item.path.length > best.item.path.length)) best = { group, item, parent };
  };
  for (const g of groups) for (const item of g.items) {
    xet(g.label, item);
    if (item.path === '/security') for (const c of SECURITY_CHILDREN) xet(g.label, c, item);
  }
  return best;
}

export function Layout() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [isDark, setIsDark] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
      setIsDark(false);
      document.documentElement.setAttribute('data-theme', 'light');
    }

    // Close dropdown on outside click
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsDropdownOpen(false);
  }, [location.pathname]);

  const toggleTheme = () => {
    setIsDark(!isDark);
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('theme', 'dark');
    }
  };

  const inSecurity = location.pathname === '/security' || location.pathname.startsWith('/security/');
  const [securityOpen, setSecurityOpen] = useState(inSecurity);
  // Vào /security/* bằng đường khác (link, F5, quay lại) thì nhóm tự mở.
  useEffect(() => { if (inSecurity) setSecurityOpen(true); }, [inSecurity]);

  const roles = user?.roles ?? [];
  const groups = NAV_GROUPS
    .map(g => ({ ...g, items: g.items.filter(item => canSee(item.path, roles)) }))
    .filter(g => g.items.length > 0);
  const current = findCurrent(location.pathname, groups);

  // Backend chưa có họ tên/ảnh đại diện trong /auth/me (xem `Me` trong api/auth.ts),
  // nên hiển thị tên đăng nhập và vẽ chữ cái đầu thay cho ảnh.
  const tenHienThi = user?.username ?? '';
  const vaiTro = roles.map(r => ROLE_LABEL[r] ?? r).join(', ');
  const chuCaiDau = tenHienThi.slice(0, 1).toUpperCase();

  // Khẩn cấp: bảo vệ xử lý (còi + nút), quản lý chỉ được báo (spec 2026-10-05 mục 6.1).
  const isGuard = roles.includes('SECURITY');
  const isResident = roles.includes('RESIDENT');
  const showEmergency = isGuard || roles.includes('MANAGER');
  const badges = useNavBadges(roles, location.pathname);
  // Realtime cảnh báo cổng (spec 2026-10-06): một kết nối cho cả app, chỉ 3 vai trò gateway mở /ws/**.
  const nhanRealtime = isGuard || roles.includes('MANAGER') || roles.includes('ADMIN');
  useEffect(() => (nhanRealtime ? openRealtime() : undefined), [nhanRealtime]);
  // Nhóm đang thu gọn thì mục cha gánh tổng số của các mục con, để không bị khuất.
  const securityTotal = SECURITY_CHILDREN.reduce((sum, child) => sum + (badges[child.path] ?? 0), 0);
  const isActive = (path: string) => location.pathname === path;
  const bottomItems = isResident ? RESIDENT_BOTTOM.filter(item => canSee(item.path, roles)) : [];
  const canSeeNotifications = canSee('/resident/notifications', roles) && isResident;

  return (
    <div className={`app-container ${bottomItems.length ? 'has-bottom-nav' : ''} ${isGuard ? 'role-security' : ''}`}>
      {isMobileMenuOpen && (
        <div className="mobile-overlay" onClick={() => setIsMobileMenuOpen(false)}></div>
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${isMobileMenuOpen ? 'open' : ''}`} aria-label="Menu chính">
        <div className="sidebar-logo">
          <Shield className="w-6 h-6 icon-glow" />
          <span>SmartRes</span>
          <button className="btn-icon mobile-only" onClick={() => setIsMobileMenuOpen(false)} style={{ marginLeft: 'auto' }} aria-label="Đóng menu">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="sidebar-nav">
          {groups.map(group => (
            <div key={group.label} style={{ display: 'contents' }}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map(item => item.path === '/security' ? (
                <div key={item.path}>
                  <Link
                    to="/security"
                    aria-expanded={securityOpen}
                    onClick={() => { if (inSecurity && securityOpen) setSecurityOpen(false); else setSecurityOpen(true); }}
                    className={`nav-item ${inSecurity ? 'active' : ''}`}
                  >
                    <item.icon className="w-5 h-5" />
                    {item.label}
                    {!securityOpen && <NavBadge count={securityTotal} />}
                    {securityOpen ? <ChevronDown className="w-4 h-4 nav-chevron" /> : <ChevronRight className="w-4 h-4 nav-chevron" />}
                  </Link>
                  {securityOpen && (
                    <div className="nav-sub">
                      {SECURITY_CHILDREN.map(child => (
                        <Link
                          key={child.path}
                          to={child.path}
                          aria-current={isActive(child.path) ? 'page' : undefined}
                          className={`nav-item nav-sub-item ${isActive(child.path) ? 'active' : ''}`}
                        >
                          <child.icon className="w-4 h-4" />
                          {child.label}
                          <NavBadge count={badges[child.path]} />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive(item.path) ? 'page' : undefined}
                  className={`nav-item ${isActive(item.path) ? 'active' : ''}`}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                  <NavBadge count={badges[item.path]} />
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {showEmergency && <EmergencyAlertBar canAct={isGuard} />}
        {nhanRealtime && <AlertToasts />}
        <header className="top-header">
          <div className="flex items-center gap-3" style={{ minWidth: 0 }}>
            <button className="btn-icon mobile-only" onClick={() => setIsMobileMenuOpen(true)} aria-label="Mở menu">
              <Menu className="w-6 h-6" />
            </button>
            {current && (
              <div className="header-title">
                <nav className="breadcrumb hide-on-mobile" aria-label="Vị trí">
                  <span>{current.group}</span>
                  {current.parent && <><ChevronRight className="w-3 h-3" /><Link to={current.parent.path}>{current.parent.label}</Link></>}
                </nav>
                <span className="header-page-title truncate">{current.item.label}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}>
              <div className="theme-toggle-slider" style={{ transform: isDark ? 'translateX(0)' : 'translateX(36px)' }}></div>
              <div className={`theme-icon ${isDark ? 'active' : ''}`}><Moon className="w-4 h-4" /></div>
              <div className={`theme-icon ${!isDark ? 'active' : ''}`}><Sun className="w-4 h-4" /></div>
            </button>

            {canSeeNotifications && (
              <Link to="/resident/notifications" className="btn-icon" aria-label="Thông báo" style={{ position: 'relative' }}>
                <Bell className="w-5 h-5" />
                {!!badges['/resident/notifications'] && <span className="nav-badge" style={{ position: 'absolute', top: 2, right: 2, minWidth: '1rem', height: '1rem', lineHeight: '1rem', fontSize: '.6rem', padding: '0 .25rem' }}>{badges['/resident/notifications']}</span>}
              </Link>
            )}

            {/* User Profile Dropdown */}
            <div className="user-profile-box" ref={dropdownRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="flex items-center gap-3 btn-ghost"
                style={{ cursor: 'pointer', padding: '0.25rem 0.5rem', borderRadius: 'var(--radius-md)', border: 'none', color: 'inherit', font: 'inherit' }}
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                aria-haspopup="menu"
                aria-expanded={isDropdownOpen}
              >
                <div className="hide-on-mobile" style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{tenHienThi}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{vaiTro}</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="avatar" style={{ display: 'grid', placeItems: 'center', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, fontSize: '0.875rem' }}>
                    {chuCaiDau}
                  </div>
                  <ChevronDown className="w-4 h-4 hide-on-mobile" style={{ color: 'var(--text-muted)', transition: 'transform 0.2s', transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0)' }} />
                </div>
              </button>

              {/* Dropdown Menu */}
              {isDropdownOpen && (
                <div className="dropdown-menu fade-in" role="menu">
                  <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--surface-border)', display: 'flex', flexDirection: 'column' }} className="mobile-only">
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{tenHienThi}</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{vaiTro}</span>
                  </div>
                  <Link to="/profile" className="dropdown-item" role="menuitem">
                    <UserIcon className="w-4 h-4" /> Hồ sơ của tôi
                  </Link>
                  <div style={{ height: '1px', background: 'var(--surface-border)', margin: '4px 0' }}></div>
                  <button
                    className="dropdown-item text-danger w-full text-left"
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
                    role="menuitem"
                    onClick={() => { void logout(); }}
                  >
                    <LogOut className="w-4 h-4" /> Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>

      {bottomItems.length > 0 && (
        <nav className="bottom-nav" aria-label="Điều hướng nhanh">
          {bottomItems.map(item => (
            <Link key={item.path} to={item.path} className={isActive(item.path) ? 'active' : ''} aria-current={isActive(item.path) ? 'page' : undefined}>
              <item.icon className="w-5 h-5" />
              {item.label}
              <NavBadge count={badges[item.path]} />
            </Link>
          ))}
          <a href="#menu" onClick={e => { e.preventDefault(); setIsMobileMenuOpen(true); }}>
            <MoreHorizontal className="w-5 h-5" />
            Thêm
          </a>
        </nav>
      )}
    </div>
  );
}
