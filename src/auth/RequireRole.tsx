import { useLocation } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { canSee } from './permissions';
import { useAuth } from './useAuth';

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

  if (user && canSee(location.pathname, user.roles)) return <>{children}</>;

  return (
    <div className="fade-in" style={{ display: 'grid', placeItems: 'center', padding: '4rem 1.5rem', textAlign: 'center' }}>
      <AlertTriangle className="w-10 h-10" style={{ color: 'var(--warning-color)', marginBottom: '1rem' }} />
      <h2 style={{ fontSize: '1.125rem', fontWeight: 700, marginBottom: '0.375rem' }}>Không đủ quyền</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
        Vai trò <b>{user?.roles.join(', ') || 'không xác định'}</b> không truy cập được mục này.
      </p>
    </div>
  );
}
