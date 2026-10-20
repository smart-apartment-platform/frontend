import { Outlet, Link, useLocation } from 'react-router-dom';
import { Activity, Users, Shield, Bell, LogOut, Settings, Sun, Moon, Menu, X, ChevronDown, User as UserIcon, Home, Building2, Car, Receipt, Video, Wrench, CalendarDays, Bot, ShieldAlert, ClipboardList, ScanFace, LayoutDashboard, AlertTriangle, ChevronRight, LayoutGrid, Package, ScanSearch, History, Users2, Siren, BellRing, DoorOpen, ClipboardCheck, Footprints, FileSpreadsheet } from 'lucide-react';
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

  type NavChild = { path: string; label: string; icon: typeof Users };
  const securityChildren: NavChild[] = [
    { path: '/security', label: 'Tổng quan', icon: LayoutGrid },
    { path: '/security/canh-bao', label: 'Cảnh báo', icon: BellRing },
    { path: '/security/cua', label: 'Cửa tự động', icon: DoorOpen },
    { path: '/security/tuan-tra', label: 'Tuần tra', icon: Footprints },
    { path: '/security/khach', label: 'Khách thăm', icon: Users2 },
    { path: '/security/giao-hang', label: 'Giao hàng', icon: Package },
    { path: '/security/tra-cuu', label: 'Tra cứu & xác minh', icon: ScanSearch },
    { path: '/security/su-co', label: 'Sự cố', icon: AlertTriangle },
    { path: '/security/lich-su', label: 'Lịch sử ra/vào', icon: History },
  ];
  const inSecurity = location.pathname === '/security' || location.pathname.startsWith('/security/');
  const [securityOpen, setSecurityOpen] = useState(inSecurity);
  // Vào /security/* bằng đường khác (link, F5, quay lại) thì nhóm tự mở.
  useEffect(() => { if (inSecurity) setSecurityOpen(true); }, [inSecurity]);

  const navItems = [
    { path: '/admin', icon: Activity, label: 'Tổng quan hệ thống' },
    { path: '/resident', icon: Home, label: 'Tổng quan cư dân' },
    { path: '/resident/apartment', icon: Building2, label: 'Căn hộ của tôi' },
    { path: '/phi-cua-toi', icon: Receipt, label: 'Phí & Hóa đơn' },
    { path: '/resident/visitors', icon: Users, label: 'Khách thăm' },
    { path: '/resident/parcels', icon: Package, label: 'Đơn hàng' },
    { path: '/resident/requests', icon: Wrench, label: 'Yêu cầu dịch vụ' },
    { path: '/resident/notifications', icon: Bell, label: 'Thông báo' },
    { path: '/resident/facilities', icon: CalendarDays, label: 'Tiện ích' },
    { path: '/resident/assistant', icon: Bot, label: 'Trợ lý AI' },
    { path: '/dashboard', icon: LayoutDashboard, label: 'Bảng điều khiển' },
    // Bảng riêng của cư dân, KHÔNG dùng chung với /dashboard: hai vai nhìn hai thứ
    // khác hẳn nhau (cả tòa nhà so với một căn hộ). `canSee` lo phần chỉ RESIDENT mới thấy.
    { path: '/tong-quan', icon: LayoutDashboard, label: 'Tổng quan' },
    { path: '/accounts', icon: Users, label: 'Quản lý tài khoản' },
    { path: '/operations', icon: ClipboardList, label: 'Điều hành ban quản lý' },
    { path: '/parcels', icon: Package, label: 'Đơn hàng' },
    { path: '/residents', icon: Home, label: 'Quản lý cư dân' },
    { path: '/apartments', icon: Building2, label: 'Quản lý căn hộ' },
    { path: '/households', icon: Users, label: 'Quản lý hộ gia đình' },
    { path: '/vehicles', icon: Car, label: 'Quản lý phương tiện' },
    { path: '/billing', icon: Receipt, label: 'Quản lý thu phí' },
    { path: '/security', icon: ShieldAlert, label: 'Kiểm soát ra vào' },
    { path: '/emergencies', icon: Siren, label: 'Khẩn cấp' },
    { path: '/patrol-admin', icon: ClipboardCheck, label: 'Ca trực & tuần tra' },
    { path: '/patrol-reports', icon: FileSpreadsheet, label: 'Báo cáo tuần tra' },
    { path: '/cameras', icon: Video, label: 'Camera An Ninh' },
    { path: '/quet-mat', icon: ScanFace, label: 'Quét mặt tại cổng' },
    { path: '/facilities', icon: CalendarDays, label: 'Quản lý tiện ích' },
    // Đứng cuối vì đây là mục CÁ NHÂN, không phải nghiệp vụ quản lý. Với RESIDENT thì
    // menu trái chỉ còn "Phí của tôi" nên để hồ sơ ở đây cho đỡ trống; `canSee` trả true
    // cho mọi vai trò vì ROUTE_ROLES['/profile'] rỗng.
    { path: '/profile', icon: UserIcon, label: 'Hồ sơ của tôi' },
  ].filter(item => canSee(item.path, user?.roles ?? []));

  // Backend chưa có họ tên/ảnh đại diện trong /auth/me (xem `Me` trong api/auth.ts),
  // nên hiển thị tên đăng nhập và vẽ chữ cái đầu thay cho ảnh.
  const tenHienThi = user?.username ?? '';
  const vaiTro = user?.roles.join(', ') ?? '';
  const chuCaiDau = tenHienThi.slice(0, 1).toUpperCase();

  // Khẩn cấp: bảo vệ xử lý (còi + nút), quản lý chỉ được báo (spec 2026-10-05 mục 6.1).
  const roles = user?.roles ?? [];
  const isGuard = roles.includes('SECURITY');
  const showEmergency = isGuard || roles.includes('MANAGER');
  const badges = useNavBadges(roles, location.pathname);
  // Realtime cảnh báo cổng (spec 2026-10-06): một kết nối cho cả app, chỉ 3 vai trò gateway mở /ws/**.
  const nhanRealtime = isGuard || roles.includes('MANAGER') || roles.includes('ADMIN');
  useEffect(() => (nhanRealtime ? openRealtime() : undefined), [nhanRealtime]);
  // Nhóm đang thu gọn thì mục cha gánh tổng số của các mục con, để không bị khuất.
  const securityTotal = securityChildren.reduce((sum, child) => sum + (badges[child.path] ?? 0), 0);

  return (
    <div className="app-container">
      {isMobileMenuOpen && (
        <div className="mobile-overlay" onClick={() => setIsMobileMenuOpen(false)}></div>
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${isMobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <Shield className="w-6 h-6 icon-glow" />
          <span>SmartRes</span>
          <button className="btn-icon mobile-only" onClick={() => setIsMobileMenuOpen(false)} style={{ marginLeft: 'auto' }}>
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <nav className="sidebar-nav">
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.05em', paddingLeft: '0.5rem' }}>
            Menu Chính
          </div>
          {navItems.map((item) => item.path === '/security' ? (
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
                  {securityChildren.map(child => (
                    <Link
                      key={child.path}
                      to={child.path}
                      className={`nav-item nav-sub-item ${location.pathname === child.path ? 'active' : ''}`}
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
              className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
              <NavBadge count={badges[item.path]} />
            </Link>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {showEmergency && <EmergencyAlertBar canAct={isGuard} />}
        {nhanRealtime && <AlertToasts />}
        <header className="top-header">
          <div className="flex items-center gap-2">
            <button className="btn-icon mobile-only" onClick={() => setIsMobileMenuOpen(true)}>
              <Menu className="w-6 h-6" />
            </button>
            <div className="mobile-only sidebar-logo" style={{ border: 'none', padding: 0 }}>
               <Shield className="w-5 h-5 icon-glow" />
            </div>
          </div>

          <div className="flex items-center gap-2 md-gap-4">
            {/* Theme Toggle */}
            <div className="theme-toggle" onClick={toggleTheme}>
              <div className="theme-toggle-slider" style={{ transform: isDark ? 'translateX(0)' : 'translateX(36px)' }}></div>
              <div className={`theme-icon ${isDark ? 'active' : ''}`}><Moon className="w-4 h-4" /></div>
              <div className={`theme-icon ${!isDark ? 'active' : ''}`}><Sun className="w-4 h-4" /></div>
            </div>
            
            <button className="btn-icon hide-on-mobile"><Bell className="w-5 h-5" /></button>
            <button className="btn-icon hide-on-mobile"><Settings className="w-5 h-5" /></button>
            
            {/* User Profile Dropdown */}
            <div className="user-profile-box" ref={dropdownRef} style={{ position: 'relative' }}>
              <div 
                className="flex items-center gap-3" 
                style={{ cursor: 'pointer', padding: '0.25rem 0.5rem', borderRadius: 'var(--radius-md)', transition: 'background 0.2s' }}
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                onMouseEnter={(e) => e.currentTarget.style.background = 'var(--surface-border)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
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
              </div>

              {/* Dropdown Menu */}
              {isDropdownOpen && (
                <div className="dropdown-menu fade-in">
                  <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--surface-border)', display: 'flex', flexDirection: 'column' }} className="mobile-only">
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{tenHienThi}</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{vaiTro}</span>
                  </div>
                  <Link to="/profile" className="dropdown-item">
                    <UserIcon className="w-4 h-4" /> Hồ sơ của tôi
                  </Link>
                  <div style={{ height: '1px', background: 'var(--surface-border)', margin: '4px 0' }}></div>
                  <button
                    className="dropdown-item text-danger w-full text-left"
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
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
    </div>
  );
}
