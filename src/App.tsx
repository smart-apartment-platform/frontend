import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProfilePage } from './pages/ProfilePage';
import { AccountManagementPage } from './pages/AccountManagementPage';
import { ResidentManagementPage } from './pages/ResidentManagementPage';
import { ApartmentManagementPage } from './pages/ApartmentManagementPage';
import { VehicleManagementPage } from './pages/VehicleManagementPage';
import { BillingManagementPage } from './pages/BillingManagementPage';
import { CameraManagementPage } from './pages/CameraManagementPage';
import { HouseholdManagementPage } from './pages/HouseholdManagementPage';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        {/* Redirect root to accounts default since profile is moved to dropdown */}
        <Route index element={<Navigate to="/accounts" replace />} />
        
        <Route path="profile" element={<ProfilePage />} />
        <Route path="accounts" element={<AccountManagementPage />} />
        <Route path="residents" element={<ResidentManagementPage />} />
        <Route path="apartments" element={<ApartmentManagementPage />} />
        <Route path="vehicles" element={<VehicleManagementPage />} />
        <Route path="billing" element={<BillingManagementPage />} />
        <Route path="cameras" element={<CameraManagementPage />} />
        <Route path="households" element={<HouseholdManagementPage />} />
      </Route>
    </Routes>
  );
}

export default App;
