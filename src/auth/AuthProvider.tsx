import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi, type Me } from '../api/auth';
import { setOnSessionLost } from '../api/client';
import { tokens } from '../api/tokens';
import { AuthContext } from './AuthContext';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  // Phiên hết hiệu lực giữa chừng (token bị thu hồi, refresh hỏng): apiFetch đã xóa
  // token, ở đây chỉ cần dọn state — RequireAuth sẽ tự đẩy về màn hình đăng nhập.
  useEffect(() => {
    setOnSessionLost(() => setUser(null));
  }, []);

  // Khôi phục phiên sau khi F5: có token đã lưu thì hỏi lại backend xem còn hiệu lực không.
  useEffect(() => {
    if (!tokens.access()) {
      setLoading(false);
      return;
    }
    let huy = false;
    authApi
      .me()
      .then(me => { if (!huy) setUser(me); })
      .catch(() => { if (!huy) { tokens.clear(); setUser(null); } })
      .finally(() => { if (!huy) setLoading(false); });
    return () => { huy = true; };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await authApi.login(username, password);
    tokens.save(res.accessToken, res.refreshToken);
    // Lấy vai trò từ /auth/me chứ không tự giải mã JWT ở client: backend là nguồn
    // chân lý, và client không nên tin nội dung token mà chính nó không verify.
    const me = await authApi.me();
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokens.refresh();
    try {
      if (refreshToken) await authApi.logout(refreshToken);
    } catch {
      // Token hỏng/hết hạn thì backend cũng chẳng còn gì để thu hồi. Vẫn đăng xuất
      // phía client để không kẹt lại trong phiên đã chết.
    } finally {
      tokens.clear();
      setUser(null);
    }
  }, []);

  const updateUser = useCallback((me: Me) => setUser(me), []);

  const value = useMemo(
    () => ({ user, loading, login, logout, updateUser }),
    [user, loading, login, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
