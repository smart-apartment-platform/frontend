import type { ComponentType } from 'react';
import { useAuth } from '../../../auth/useAuth';
import { quyenCua } from '../../../auth/quyen';
import { staffLanding } from '../../../auth/nav';
import TongQuanCuDan from '../../../features/tong-quan/TongQuanCuDan';
import { EmptyState, Screen } from '../../../ui';
import AdminScreen from '../admin';
import DashboardScreen from '../dashboard';
import OperationsScreen from '../operations/index';
import SecurityScreen from '../security/index';

/** Màn tổng quan đầu tiên của từng vai trò — cùng thứ tự với landingPath của web. */
const MAN_DAU: Record<string, ComponentType> = {
  '/admin': AdminScreen,
  '/dashboard': DashboardScreen,
  '/operations': OperationsScreen,
  '/security': SecurityScreen,
};

// [PL2 T14 - Trần Đoàn Khỏe] Chọn màn hình tổng quan theo vai trò trên Expo.
export default function TongQuanScreen() {
  const { user } = useAuth();
  // Ưu tiên màn cư dân nếu tài khoản có vai trò RESIDENT, kể cả khi tài khoản còn có vai trò khác.
  if (user?.roles.includes('RESIDENT')) return <TongQuanCuDan />;
  const dau = staffLanding(quyenCua(user));
  // Đổi đường dẫn được phép thành component để hiển thị ngay trong tab Tổng quan, ví dụ /security cho bảo vệ.
  const Man = dau ? MAN_DAU[dau] : null;
  if (Man) return <Man />;
  // Nếu chưa có màn tổng quan phù hợp, hướng người dùng sang tab Chức năng để xem các mục được cấp quyền.
  return <Screen><EmptyState title="Chưa có màn tổng quan cho vai trò này" description="Mở tab Chức năng để vào các mục được phân quyền." /></Screen>;
}
