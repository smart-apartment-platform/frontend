import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRole } from './auth/RequireRole';
import { useAuth } from './auth/useAuth';
import { landingPath } from './auth/permissions';
import { LoginPage } from './pages/LoginPage';
import { DangKyPage } from './pages/DangKyPage';
import { ProfilePage } from './pages/ProfilePage';
import { AccountManagementPage } from './pages/AccountManagementPage';
import { ResidentManagementPage } from './pages/ResidentManagementPage';
import { ApartmentManagementPage } from './pages/ApartmentManagementPage';
import { VehicleManagementPage } from './pages/VehicleManagementPage';
import { BillingManagementPage } from './pages/BillingManagementPage';
import { CameraManagementPage } from './pages/CameraManagementPage';
import { QuetMatPage } from './pages/QuetMatPage';
import { HouseholdManagementPage } from './pages/HouseholdManagementPage';
import { FacilityManagementPage } from './pages/FacilityManagementPage';
import { SecurityLayout } from './pages/security/SecurityLayout';
import { TongQuanTab } from './pages/security/TongQuanTab';
import { CanhBaoTab } from './pages/security/CanhBaoTab';
import { KhachTab } from './pages/security/KhachTab';
import { GiaoHangTab } from './pages/security/GiaoHangTab';
import { TraCuuTab } from './pages/security/TraCuuTab';
import { SuCoTab } from './pages/security/SuCoTab';
import { LichSuTab } from './pages/security/LichSuTab';
import { CuaTab } from './pages/security/CuaTab';
import { QuenMatKhauPage, DatLaiMatKhauPage } from './pages/QuenMatKhauPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { AgentKnowledgePage } from './pages/AgentKnowledgePage';
import { AgentHistoryPage } from './pages/AgentHistoryPage';
import { AgentDashboardPage } from './pages/AgentDashboardPage';
import { LeaseManagementPage } from './pages/LeaseManagementPage';
import { ChangeRequestReviewPage } from './pages/ChangeRequestReviewPage';
import { ManagerOperationsPage } from './pages/ManagerOperationsPage';
import { PatrolAdminPage } from './pages/patrol/PatrolAdminPage';
import { TuanTraTab } from './pages/security/TuanTraTab';
import { YeuCauTab } from './pages/security/YeuCauTab';
import { PatrolReportsPage } from './pages/patrol/PatrolReportsPage';
import { XemAnhPage } from './pages/XemAnhPage';
import { ParcelsPage } from './pages/ParcelsPage';
import { EmergencyPage } from './pages/EmergencyPage';
import BillingReturnPage from './pages/BillingReturnPage';
import DashboardPage from './pages/DashboardPage';
// Bang tong quan cu dan (/tong-quan); trang tong quan cu /resident da gop vao day.
import BangTongQuanCuDan from './pages/ResidentDashboardPage';
import ResidentBillingPage from './pages/ResidentBillingPage';
import { ResidentAssistantPage } from './pages/ResidentAssistantPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ResidentFacilityPage } from './pages/ResidentFacilityPage';
import { ResidentHouseholdPage } from './pages/resident/ThanhVienHo';
import { ResidentMemberDetailPage } from './pages/resident/ChiTietThanhVien';
import { ResidentAddMemberPage } from './pages/resident/ThemThanhVien';
import { ResidentVehiclePage } from './pages/resident/PhuongTien';
import {
  ResidentApartmentPage, ResidentVisitorPage, ResidentParcelPage, ResidentRequestPage,
  ResidentNotificationPage,
} from './pages/ResidentPortalPage';

/** Trang gốc tùy vai trò: ADMIN vào tổng quan hệ thống, cư dân vào portal của mình. */
function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={landingPath(user?.roles ?? [])} replace />;
}

// [PL2 T02 - Trần Đoàn Khỏe] Phân chia trang công khai và trang cần đăng nhập.
function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/quen-mat-khau" element={<QuenMatKhauPage />} />
      <Route path="/dat-lai-mat-khau" element={<DatLaiMatKhauPage />} />
      <Route path="/dang-ky" element={<DangKyPage />} />

      {/* RequireAuth kiểm tra phiên trước khi mở Layout dùng chung cho tất cả các trang con. */}
      <Route path="/" element={<RequireAuth><Layout /></RequireAuth>}>
        {/* Khi người dùng vào đường dẫn gốc, HomeRedirect chọn trang đầu tiên theo vai trò. */}
        <Route index element={<HomeRedirect />} />

        {/* Mọi vai trò đã đăng nhập */}
        <Route path="profile" element={<ProfilePage />} />

        {/* Các mục nghiệp vụ: chặn thêm theo vai trò, phản chiếu luật của gateway */}
        <Route path="admin" element={<RequireRole><AdminDashboardPage /></RequireRole>} />
        <Route path="dashboard" element={<RequireRole><DashboardPage /></RequireRole>} />
        <Route path="accounts" element={<RequireRole><AccountManagementPage /></RequireRole>} />
        <Route path="residents" element={<RequireRole><ResidentManagementPage /></RequireRole>} />
        <Route path="apartments" element={<RequireRole><ApartmentManagementPage /></RequireRole>} />
        <Route path="vehicles" element={<RequireRole><VehicleManagementPage /></RequireRole>} />
        <Route path="billing" element={<RequireRole><BillingManagementPage /></RequireRole>} />
        <Route path="tong-quan" element={<RequireRole><BangTongQuanCuDan /></RequireRole>} />
        <Route path="phi-cua-toi" element={<RequireRole><ResidentBillingPage /></RequireRole>} />
        {/* Tổng quan cư dân gộp về /tong-quan; giữ /resident cho link cũ. */}
        <Route path="resident" element={<Navigate to="/tong-quan" replace />} />
        <Route path="resident/apartment" element={<RequireRole><ResidentApartmentPage /></RequireRole>} />
        <Route path="resident/ho-gia-dinh" element={<RequireRole><ResidentHouseholdPage /></RequireRole>} />
        <Route path="resident/ho-gia-dinh/them" element={<RequireRole><ResidentAddMemberPage /></RequireRole>} />
        <Route path="resident/ho-gia-dinh/:memberId" element={<RequireRole><ResidentMemberDetailPage /></RequireRole>} />
        <Route path="resident/phuong-tien" element={<RequireRole><ResidentVehiclePage /></RequireRole>} />
        <Route path="resident/visitors" element={<RequireRole><ResidentVisitorPage /></RequireRole>} />
        <Route path="resident/parcels" element={<RequireRole><ResidentParcelPage /></RequireRole>} />
        <Route path="resident/requests" element={<RequireRole><ResidentRequestPage /></RequireRole>} />
        <Route path="resident/notifications" element={<RequireRole><ResidentNotificationPage /></RequireRole>} />
        <Route path="resident/facilities" element={<RequireRole><ResidentFacilityPage /></RequireRole>} />
        <Route path="resident/assistant" element={<RequireRole><ResidentAssistantPage /></RequireRole>} />
        {/* Ngoài RequireRole: chỉ cần đăng nhập là xác nhận được giao dịch MoMo. */}
        <Route path="billing/return" element={<BillingReturnPage />} />
        <Route path="cameras" element={<RequireRole><CameraManagementPage /></RequireRole>} />
        <Route path="security" element={<RequireRole><SecurityLayout /></RequireRole>}>
          <Route index element={<TongQuanTab />} />
          <Route path="canh-bao" element={<CanhBaoTab />} />
          <Route path="khach" element={<KhachTab />} />
          <Route path="giao-hang" element={<GiaoHangTab />} />
          <Route path="tra-cuu" element={<TraCuuTab />} />
          <Route path="su-co" element={<SuCoTab />} />
          <Route path="lich-su" element={<LichSuTab />} />
          <Route path="cua" element={<CuaTab />} />
          <Route path="tuan-tra" element={<TuanTraTab />} />
          <Route path="yeu-cau" element={<YeuCauTab />} />
        </Route>
        <Route path="operations" element={<RequireRole><ManagerOperationsPage section="tong-quan" /></RequireRole>} />
        <Route path="operations/yeu-cau" element={<RequireRole><ManagerOperationsPage key="yeu-cau" section="yeu-cau" /></RequireRole>} />
        <Route path="operations/khach" element={<RequireRole><ManagerOperationsPage key="khach" section="khach" /></RequireRole>} />
        <Route path="operations/dat-cho" element={<RequireRole><ManagerOperationsPage key="dat-cho" section="dat-cho" /></RequireRole>} />
        <Route path="operations/lich-bao-tri" element={<RequireRole><ManagerOperationsPage key="lich-bao-tri" section="lich-bao-tri" /></RequireRole>} />
        <Route path="operations/doi-thong-tin" element={<RequireRole><ChangeRequestReviewPage /></RequireRole>} />
        <Route path="operations/thong-bao" element={<RequireRole><ManagerOperationsPage key="thong-bao" section="thong-bao" /></RequireRole>} />
        <Route path="parcels" element={<RequireRole><ParcelsPage /></RequireRole>} />
        <Route path="emergencies" element={<RequireRole><EmergencyPage /></RequireRole>} />
        <Route path="patrol-admin" element={<RequireRole><PatrolAdminPage /></RequireRole>} />
        <Route path="patrol-reports" element={<RequireRole><PatrolReportsPage /></RequireRole>} />
        <Route path="xem-anh" element={<RequireRole><XemAnhPage /></RequireRole>} />
        <Route path="quet-mat" element={<RequireRole><QuetMatPage /></RequireRole>} />
        {/* Duong dan cu cua nhanh main (289866a) — giu de link da chia se van vao dung trang. */}
        <Route path="security/face" element={<Navigate to="/quet-mat" replace />} />
        <Route path="audit" element={<RequireRole><AuditLogPage /></RequireRole>} />
        <Route path="agent-knowledge" element={<RequireRole><AgentKnowledgePage /></RequireRole>} />
        <Route path="agent-history" element={<RequireRole><AgentHistoryPage /></RequireRole>} />
        <Route path="agent-dashboard" element={<RequireRole><AgentDashboardPage /></RequireRole>} />
        <Route path="leases" element={<RequireRole><LeaseManagementPage /></RequireRole>} />
        <Route path="households" element={<RequireRole><HouseholdManagementPage /></RequireRole>} />
        <Route path="facilities" element={<RequireRole><FacilityManagementPage /></RequireRole>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
