import { Link, useLocation } from 'react-router-dom';
import { Home, ShieldOff } from 'lucide-react';
import { canSee, landingPath } from './permissions';
import { useAuth } from './useAuth';
import { quyenCua } from './quyen';
import { EmptyState } from '../components/ui';

/**
 * Chặn route theo vai trò ở phía giao diện.
 *
 * Đây CHỈ là lớp cho đỡ khó chịu, không phải lớp bảo mật: gateway mới là nơi chặn thật.
 * Ai sửa được localStorage thì cũng qua được lớp này, nhưng mọi lời gọi API của họ vẫn
 * nhận 403 từ gateway.
 */
export function RequireRole({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  if (user && canSee(location.pathname, quyenCua(user))) return <>{children}</>;

  return (
    <div className="fade-in">
      <EmptyState
        icon={<ShieldOff className="w-5 h-5 text-warning" />}
        title="Không đủ quyền"
        description={<>Vai trò <b>{user?.roles.join(', ') || 'không xác định'}</b> không truy cập được mục này.</>}
        action={
          <Link to={landingPath(quyenCua(user))} className="btn btn-primary btn-sm">
            <Home className="w-4 h-4" /> Về trang chủ
          </Link>
        }
      />
    </div>
  );
}
