import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRole } from './auth/RequireRole';
import { useAuth } from './auth/useAuth';
import { landingPath } from './auth/permissions';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { AccountManagementPage } from './pages/AccountManagementPage';
import { ResidentManagementPage } from './pages/ResidentManagementPage';
import { ApartmentManagementPage } from './pages/ApartmentManagementPage';
import { VehicleManagementPage } from './pages/VehicleManagementPage';
import { BillingManagementPage } from './pages/BillingManagementPage';
import { CameraManagementPage } from './pages/CameraManagementPage';
import { QuetMatPage } from './pages/QuetMatPage';
import { HouseholdManagementPage } from './pages/HouseholdManagementPage';
import BillingReturnPage from './pages/BillingReturnPage';
import DashboardPage from './pages/DashboardPage';
import ResidentDashboardPage from './pages/ResidentDashboardPage';
import ResidentBillingPage from './pages/ResidentBillingPage';

/** Trang gốc tùy vai trò: ADMIN vào /accounts, cư dân vào /phi-cua-toi... */
function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={landingPath(user?.roles ?? [])} replace />;
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route path="/" element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<HomeRedirect />} />

        {/* Mọi vai trò đã đăng nhập */}
        <Route path="profile" element={<ProfilePage />} />

        {/* Các mục nghiệp vụ: chặn thêm theo vai trò, phản chiếu luật của gateway */}
        <Route path="dashboard" element={<RequireRole><DashboardPage /></RequireRole>} />
        <Route path="accounts" element={<RequireRole><AccountManagementPage /></RequireRole>} />
        <Route path="residents" element={<RequireRole><ResidentManagementPage /></RequireRole>} />
        <Route path="apartments" element={<RequireRole><ApartmentManagementPage /></RequireRole>} />
        <Route path="vehicles" element={<RequireRole><VehicleManagementPage /></RequireRole>} />
        <Route path="billing" element={<RequireRole><BillingManagementPage /></RequireRole>} />
        <Route path="tong-quan" element={<RequireRole><ResidentDashboardPage /></RequireRole>} />
        <Route path="phi-cua-toi" element={<RequireRole><ResidentBillingPage /></RequireRole>} />
        {/* Ngoài RequireRole: chỉ cần đăng nhập là xác nhận được giao dịch MoMo. */}
        <Route path="billing/return" element={<BillingReturnPage />} />
        <Route path="cameras" element={<RequireRole><CameraManagementPage /></RequireRole>} />
        <Route path="quet-mat" element={<RequireRole><QuetMatPage /></RequireRole>} />
        <Route path="households" element={<RequireRole><HouseholdManagementPage /></RequireRole>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
