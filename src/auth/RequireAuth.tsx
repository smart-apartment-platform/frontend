import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Chưa biết đăng nhập hay chưa (đang hỏi /auth/me). Đẩy về /login lúc này sẽ làm
  // người dùng bị văng ra mỗi lần F5 dù phiên vẫn còn hiệu lực.
  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', color: 'var(--text-muted)' }}>
        Đang khôi phục phiên đăng nhập…
      </div>
    );
  }

  // `state` giữ lại trang định vào để đăng nhập xong quay lại đúng chỗ.
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  return <>{children}</>;
}
