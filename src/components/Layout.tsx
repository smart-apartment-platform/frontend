import { Outlet, Link, useLocation } from 'react-router-dom';
import { Activity, Users, Shield, Bell, LogOut, Settings, Sun, Moon, Menu, X, ChevronDown, User as UserIcon, Home, Building2, Car, Receipt, Video, Wrench, CalendarDays, Bot, ShieldAlert, ClipboardList, ScanFace, LayoutDashboard, AlertTriangle, ChevronRight, LayoutGrid, Package, ScanSearch, History, Users2, Siren, BellRing, DoorOpen, ClipboardCheck, Footprints, FileSpreadsheet, ConciergeBell, Cpu, CalendarCheck, Hammer, Megaphone, MoreHorizontal, FileSignature, UserCog, ScrollText, BookOpen, MessagesSquare, BarChart3, type LucideIcon } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../auth/useAuth';
import { canSee, vaiTroHieuLuc } from '../auth/permissions';
import { quyenCua } from '../auth/quyen';
import { EmergencyAlertBar } from './emergency/EmergencyAlertBar';
import { useNavBadges } from './useNavBadges';
import { openRealtime } from '../realtime/realtime';
import { AlertToasts } from './realtime/AlertToasts';
import { AgentWidget } from './agent/AgentWidget';
import { AgentChatProvider } from './agent/AgentChatContext';

/** Số đỏ cạnh mục menu; 0 thì không vẽ gì. */
function NavBadge({ count }: { count?: number }) {
  if (!count) return null;
  return <span className="nav-badge" aria-label={`${count} việc mới`}>{count > 99 ? '99+' : count}</span>;
}

type NavLeaf = { path: string; label: string; icon: LucideIcon };
/** `to`: tiêu đề nhóm cũng là một trang (bấm vừa mở nhóm vừa chuyển trang). */
type NavGroup = { key: string; label: string; icon: LucideIcon; to?: string; children: NavLeaf[] };
type NavEntry = NavLeaf | NavGroup;
const isGroup = (e: NavEntry): e is NavGroup => 'children' in e;

/**
 * Menu trái chung cho mọi vai trò; ai thấy mục nào do `canSee` (ROUTE_ROLES) quyết định.
 * Thứ tự đã tính cho từng vai: bảo vệ chỉ thấy "Khẩn cấp" trong nhóm Vận hành nên nhóm đó
 * rút thành mục đơn, đứng ngay sau Thiết bị.
 */
const NAV: NavEntry[] = [
  { path: '/admin', icon: Activity, label: 'Tổng quan hệ thống' },
  { path: '/dashboard', icon: LayoutDashboard, label: 'Bảng điều khiển' },
  // Bảng riêng của cư dân, KHÔNG dùng chung với /dashboard: hai vai nhìn hai thứ khác hẳn nhau.
  { path: '/tong-quan', icon: LayoutDashboard, label: 'Tổng quan' },
  { key: 'can-ho', label: 'Căn hộ', icon: Building2, children: [
    { path: '/resident/apartment', icon: Building2, label: 'Thông tin căn hộ' },
    { path: '/resident/ho-gia-dinh', icon: Users2, label: 'Thành viên hộ' },
    { path: '/resident/phuong-tien', icon: Car, label: 'Phương tiện' },
  ] },
  { path: '/phi-cua-toi', icon: Receipt, label: 'Phí & hóa đơn' },
  { key: 'khach-don', label: 'Khách & đơn hàng', icon: Users, children: [
    { path: '/resident/visitors', icon: Users, label: 'Khách thăm' },
    { path: '/resident/parcels', icon: Package, label: 'Đơn hàng' },
  ] },
  { key: 'dich-vu', label: 'Dịch vụ', icon: ConciergeBell, children: [
    { path: '/resident/requests', icon: Wrench, label: 'Yêu cầu dịch vụ' },
    { path: '/resident/facilities', icon: CalendarDays, label: 'Tiện ích' },
    { path: '/resident/assistant', icon: Bot, label: 'Trợ lý AI' },
  ] },
  { path: '/resident/notifications', icon: Bell, label: 'Thông báo' },
  { key: 'cu-dan', label: 'Cư dân & căn hộ', icon: Home, children: [
    { path: '/residents', icon: Home, label: 'Quản lý cư dân' },
    { path: '/apartments', icon: Building2, label: 'Quản lý căn hộ' },
    { path: '/households', icon: Users, label: 'Hộ gia đình' },
    { path: '/leases', icon: FileSignature, label: 'Hợp đồng thuê' },
    { path: '/vehicles', icon: Car, label: 'Phương tiện' },
  ] },
  { key: 'security', label: 'Kiểm soát ra vào', icon: ShieldAlert, to: '/security', children: [
    { path: '/security', label: 'Tổng quan', icon: LayoutGrid },
    { path: '/security/canh-bao', label: 'Cảnh báo', icon: BellRing },
    { path: '/security/cua', label: 'Cổng ra vào', icon: DoorOpen },
    { path: '/security/tuan-tra', label: 'Tuần tra', icon: Footprints },
    { path: '/security/khach', label: 'Khách thăm', icon: Users2 },
    { path: '/security/giao-hang', label: 'Giao hàng', icon: Package },
    { path: '/security/tra-cuu', label: 'Tra cứu & xác minh', icon: ScanSearch },
    { path: '/security/su-co', label: 'Sự cố', icon: AlertTriangle },
    { path: '/security/yeu-cau', label: 'Yêu cầu được giao', icon: Wrench },
    { path: '/security/lich-su', label: 'Lịch sử ra/vào', icon: History },
  ] },
  { key: 'thiet-bi', label: 'Thiết bị', icon: Cpu, children: [
    { path: '/cameras', icon: Video, label: 'Camera an ninh' },
    { path: '/quet-mat', icon: ScanFace, label: 'Quét mặt tại cổng' },
  ] },
  { key: 'van-hanh', label: 'Vận hành', icon: ClipboardList, children: [
    { path: '/operations', icon: LayoutGrid, label: 'Tổng quan' },
    { path: '/operations/yeu-cau', icon: Wrench, label: 'Yêu cầu' },
    { path: '/operations/khach', icon: Users2, label: 'Duyệt khách' },
    { path: '/operations/dat-cho', icon: CalendarCheck, label: 'Duyệt đặt chỗ' },
    { path: '/operations/lich-bao-tri', icon: Hammer, label: 'Lịch bảo trì' },
    { path: '/operations/thong-bao', icon: Megaphone, label: 'Thông báo' },
    { path: '/operations/doi-thong-tin', icon: UserCog, label: 'Duyệt đổi thông tin' },
    { path: '/parcels', icon: Package, label: 'Đơn hàng' },
    { path: '/facilities', icon: CalendarDays, label: 'Tiện ích' },
    { path: '/emergencies', icon: Siren, label: 'Khẩn cấp' },
  ] },
  { path: '/billing', icon: Receipt, label: 'Thu phí' },
  { key: 'tuan-tra', label: 'Tuần tra', icon: Footprints, children: [
    { path: '/patrol-admin', icon: ClipboardCheck, label: 'Ca trực & tuần tra' },
    { path: '/patrol-reports', icon: FileSpreadsheet, label: 'Báo cáo tuần tra' },
  ] },
  { key: 'he-thong', label: 'Hệ thống', icon: Settings, children: [
    { path: '/accounts', icon: Users, label: 'Quản lý tài khoản' },
    { path: '/audit', icon: ScrollText, label: 'Nhật ký thao tác' },
    { path: '/agent-knowledge', icon: BookOpen, label: 'Kho tri thức AI' },
    { path: '/agent-history', icon: MessagesSquare, label: 'Lịch sử trợ lý AI' },
    { path: '/agent-dashboard', icon: BarChart3, label: 'Thống kê trợ lý AI' },
  ] },
  // Mục cá nhân, đứng cuối; ROUTE_ROLES['/profile'] rỗng nên mọi vai trò đều thấy.
  { path: '/profile', icon: UserIcon, label: 'Hồ sơ của tôi' },
];

/** Lọc theo quyền; nhóm hết con thì bỏ, còn đúng một con thì hiện như mục đơn. */
function visibleNav(roles: string[]): NavEntry[] {
  return NAV.flatMap((e): NavEntry[] => {
    const thay = (c: NavLeaf) => canSee(c.path, roles);
    if (!isGroup(e)) return thay(e) ? [e] : [];
    // Lọc từng mục con vì cùng một nhóm có thể chứa cả trang được xem và trang bị giới hạn.
    const children = e.children.filter(thay);
    if (children.length === 0) return [];
    if (children.length === 1) return [children[0]];
    // Tiêu đề nhóm dẫn tới trang mà vai trò này không vào được (Ban quản lý ở "Kiểm soát ra vào")
    // thì chỉ để mở/đóng nhóm.
    return [{ ...e, children, to: e.to && canSee(e.to, roles) ? e.to : undefined }];
  });
}

/** Thanh đáy trên điện thoại cho cư dân — bốn việc hay dùng nhất, còn lại nằm trong "Thêm". */
const RESIDENT_BOTTOM: NavLeaf[] = [
  { path: '/tong-quan', icon: Home, label: 'Tổng quan' },
  { path: '/phi-cua-toi', icon: Receipt, label: 'Hóa đơn' },
  { path: '/resident/visitors', icon: Users, label: 'Khách' },
  { path: '/resident/requests', icon: Wrench, label: 'Yêu cầu' },
];

/** Các lối tắt trên điện thoại cho nhóm quản trị / ban quản lý. */
const MANAGEMENT_BOTTOM: NavLeaf[] = [
  { path: '/dashboard', icon: LayoutDashboard, label: 'Tổng quan' },
  { path: '/operations', icon: ClipboardList, label: 'Vận hành' },
  { path: '/residents', icon: Home, label: 'Cư dân' },
  { path: '/billing', icon: Receipt, label: 'Thu phí' },
];

/** Bốn thao tác quan trọng nhất của bảo vệ trên màn hình nhỏ. */
const SECURITY_BOTTOM: NavLeaf[] = [
  { path: '/security', icon: ShieldAlert, label: 'Tổng quan' },
  { path: '/security/canh-bao', icon: BellRing, label: 'Cảnh báo' },
  { path: '/security/cua', icon: DoorOpen, label: 'Cổng' },
  { path: '/security/tuan-tra', icon: Footprints, label: 'Tuần tra' },
];

function mobileBottomItems(roles: string[]): NavLeaf[] {
  const source = roles.includes('RESIDENT')
    ? RESIDENT_BOTTOM
    : roles.includes('SECURITY') && !roles.includes('ADMIN')
      ? SECURITY_BOTTOM
      : MANAGEMENT_BOTTOM;
  return source.filter(item => canSee(item.path, roles));
}

const ROLE_LABEL: Record<string, string> = { ADMIN: 'Quản trị viên', MANAGER: 'Ban quản lý', SECURITY: 'Bảo vệ', RESIDENT: 'Cư dân' };

const OPEN_GROUPS_KEY = 'nav-open-groups';
function readOpenGroups(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(OPEN_GROUPS_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : [];
  } catch { return []; }
}

export function Layout() {
  const location = useLocation();
  const { user, logout } = useAuth();
  // Sáng là mặc định (phong cách công sở); index.html đã gắn data-theme='dark' trước khi vẽ nếu người dùng chọn tối.
  const [isDark, setIsDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {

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
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('theme', 'light');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('theme', 'dark');
    }
  };

  const roles = user?.roles ?? [];
  // Vai trò + quyền bổ sung (PERM_*) cho mọi quyết định hiện/ẩn; nhãn vai trò vẫn đọc `roles`.
  const quyen = quyenCua(user);
  // [PL2 T13 - Trần Đoàn Khỏe] Tạo menu theo quyền. RequireRole kiểm tra khi mở trực tiếp.
  const nav = visibleNav(quyen);
  // Gộp các đường dẫn đơn và đường dẫn trong nhóm để tìm mục cần tô sáng theo địa chỉ hiện tại.
  const leafPaths = nav.flatMap(e => isGroup(e) ? e.children.map(c => c.path) : [e.path]);
  // Mục active = đường dẫn menu dài nhất là tiền tố đoạn của URL: /security/khach chọn "Khách thăm"
  // chứ không chọn "Tổng quan" (/security); /resident/ho-gia-dinh/123 chọn "Thành viên hộ".
  const activePath = leafPaths
    .filter(p => location.pathname === p || location.pathname.startsWith(p + '/'))
    .sort((x, y) => y.length - x.length)[0];
  const activeGroup = nav.find(e => isGroup(e) && e.children.some(c => c.path === activePath)) as NavGroup | undefined;

  const [openGroups, setOpenGroups] = useState<string[]>(readOpenGroups);
  // Vào trang thuộc nhóm bằng đường khác (link, F5, quay lại) thì nhóm tự mở.
  const activeGroupKey = activeGroup?.key;
  useEffect(() => {
    if (activeGroupKey) setOpenGroups(cur => cur.includes(activeGroupKey) ? cur : [...cur, activeGroupKey]);
  }, [activeGroupKey]);
  useEffect(() => {
    try { localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(openGroups)); } catch { /* chế độ riêng tư: bỏ qua */ }
  }, [openGroups]);
  const setGroupOpen = (key: string, open: boolean) => setOpenGroups(cur => open ? (cur.includes(key) ? cur : [...cur, key]) : cur.filter(k => k !== key));

  // Backend chưa có họ tên/ảnh đại diện trong /auth/me (xem `Me` trong api/auth.ts),
  // nên hiển thị tên đăng nhập và vẽ chữ cái đầu thay cho ảnh.
  const tenHienThi = user?.username ?? '';
  // /auth/me trả vai trò đã mở rộng (gateway thêm MANAGER,SECURITY cho ADMIN) — nhãn chỉ ghi ADMIN.
  const vaiTro = (roles.includes('ADMIN') ? ['ADMIN'] : roles).map(r => ROLE_LABEL[r] ?? r).join(', ');
  const chuCaiDau = tenHienThi.slice(0, 1).toUpperCase();

  // Khẩn cấp: bảo vệ xử lý (còi + nút), quản lý chỉ được báo (spec 2026-10-05 mục 6.1).
  // ADMIN toàn quyền nên xử lý được như bảo vệ (vaiTroHieuLuc).
  const hieuLuc = vaiTroHieuLuc(roles);
  const isGuard = hieuLuc.includes('SECURITY');
  const showEmergency = isGuard || hieuLuc.includes('MANAGER');
  const badges = useNavBadges(hieuLuc, location.pathname);
  // Realtime cảnh báo cổng (spec 2026-10-06): một kết nối cho cả app, chỉ 3 vai trò gateway mở /ws/**.
  const nhanRealtime = isGuard || roles.includes('MANAGER') || roles.includes('ADMIN');
  useEffect(() => (nhanRealtime ? openRealtime() : undefined), [nhanRealtime]);

  // Tên trang hiện tại trên header (nhóm menu làm breadcrumb) — lấy từ chính mục menu đang active.
  const activeLeaf = nav.flatMap(e => isGroup(e) ? e.children : [e]).find(e => e.path === activePath);
  const isResident = roles.includes('RESIDENT');
  // Mọi vai trò đều có thanh điều hướng nhanh trên điện thoại; các mục còn lại vẫn ở menu "Thêm".
  const bottomItems = mobileBottomItems(quyen);
  const showBell = isResident && canSee('/resident/notifications', quyen);

  return (
    <div className={`app-container ${bottomItems.length ? 'has-bottom-nav' : ''} ${roles.includes('SECURITY') && !roles.includes('ADMIN') ? 'role-security' : ''}`}>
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
          <div className="nav-group-label">Menu chính</div>
          {nav.map(entry => {
            if (!isGroup(entry)) {
              return (
                <Link key={entry.path} to={entry.path} aria-current={activePath === entry.path ? 'page' : undefined} className={`nav-item ${activePath === entry.path ? 'active' : ''}`}>
                  <entry.icon className="w-5 h-5" />
                  {entry.label}
                  <NavBadge count={badges[entry.path]} />
                </Link>
              );
            }
            const open = openGroups.includes(entry.key);
            const inGroup = activeGroup?.key === entry.key;
            // Nhóm đang thu gọn thì mục cha gánh tổng số của các mục con, để không bị khuất.
            const total = entry.children.reduce((sum, child) => sum + (badges[child.path] ?? 0), 0);
            const headerInner = <>
              <entry.icon className="w-5 h-5" />
              {entry.label}
              {!open && <NavBadge count={total} />}
              {open ? <ChevronDown className="w-4 h-4 nav-chevron" /> : <ChevronRight className="w-4 h-4 nav-chevron" />}
            </>;
            const headerClass = `nav-item ${inGroup && (entry.to || !open) ? 'active' : ''}`;
            return (
              <div key={entry.key}>
                {entry.to ? (
                  // Nhóm có trang riêng (Kiểm soát ra vào): tiêu đề vẫn dẫn tới trang tổng quan như cũ.
                  <Link to={entry.to} aria-expanded={open} className={headerClass}
                    onClick={() => setGroupOpen(entry.key, !(inGroup && open))}>
                    {headerInner}
                  </Link>
                ) : (
                  <button type="button" aria-expanded={open} className={headerClass}
                    onClick={() => setGroupOpen(entry.key, !open)}>
                    {headerInner}
                  </button>
                )}
                {open && (
                  <div className="nav-sub">
                    {entry.children.map(child => (
                      <Link key={child.path} to={child.path} aria-current={activePath === child.path ? 'page' : undefined}
                        className={`nav-item nav-sub-item ${activePath === child.path ? 'active' : ''}`}>
                        <child.icon className="w-4 h-4" />
                        {child.label}
                        <NavBadge count={badges[child.path]} />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <AgentChatProvider>
      <main className="main-content">
        {showEmergency && <EmergencyAlertBar canAct={isGuard} />}
        {nhanRealtime && <AlertToasts />}
        {user?.aiAgentEnabled !== false && <AgentWidget />}
        <header className="top-header">
          <div className="flex items-center gap-3" style={{ minWidth: 0 }}>
            <button className="btn-icon mobile-only" onClick={() => setIsMobileMenuOpen(true)} aria-label="Mở menu">
              <Menu className="w-6 h-6" />
            </button>
            {activeLeaf && (
              <div className="header-title">
                {activeGroup && <nav className="breadcrumb hide-on-mobile" aria-label="Vị trí"><span>{activeGroup.label}</span></nav>}
                <span className="header-page-title truncate">{activeLeaf.label}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}>
              <div className="theme-toggle-slider" style={{ transform: isDark ? 'translateX(36px)' : 'translateX(0)' }}></div>
              <div className={`theme-icon ${!isDark ? 'active' : ''}`}><Sun className="w-4 h-4" /></div>
              <div className={`theme-icon ${isDark ? 'active' : ''}`}><Moon className="w-4 h-4" /></div>
            </button>

            {showBell && (
              <Link to="/resident/notifications" className="btn-icon" aria-label="Thông báo" style={{ position: 'relative' }}>
                <Bell className="w-5 h-5" />
                {!!badges['/resident/notifications'] && <span className="nav-badge header-badge">{badges['/resident/notifications']}</span>}
              </Link>
            )}

            {/* User Profile Dropdown */}
            <div className="user-profile-box" ref={dropdownRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="flex items-center gap-3 user-menu-trigger"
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
      </AgentChatProvider>

      {bottomItems.length > 0 && (
        <nav className="bottom-nav" aria-label="Điều hướng nhanh">
          {bottomItems.map(item => (
            <Link key={item.path} to={item.path} className={activePath === item.path ? 'active' : ''} aria-current={activePath === item.path ? 'page' : undefined}>
              <item.icon className="w-5 h-5" />
              {item.label}
              <NavBadge count={badges[item.path]} />
            </Link>
          ))}
          <button type="button" onClick={() => setIsMobileMenuOpen(true)}>
            <MoreHorizontal className="w-5 h-5" />
            Thêm
          </button>
        </nav>
      )}
    </div>
  );
}
