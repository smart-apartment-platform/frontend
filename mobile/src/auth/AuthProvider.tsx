import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi, type Me } from '../api/auth';
import { setOnSessionLost } from '../api/client';
import { tokens } from '../api/tokens';
import { AuthContext } from './AuthContext';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  // Phiên hết hiệu lực giữa chừng: apiFetch đã xóa token, ở đây chỉ dọn state — guard
  // ở src/app/_layout.tsx tự đẩy về màn hình đăng nhập.
  useEffect(() => {
    setOnSessionLost(() => setUser(null));
  }, []);

  // Khôi phục phiên khi mở lại app: nạp token từ SecureStore rồi hỏi backend còn hiệu lực không.
  useEffect(() => {
    let huy = false;
    (async () => {
      await tokens.load();
      // Nếu thiết bị chưa lưu access token thì bỏ qua /me và kết thúc bước kiểm tra phiên.
      if (!tokens.access()) return;
      try {
        const me = await authApi.me();
        if (!huy) setUser(me);
      } catch {
        if (!huy) { tokens.clear(); setUser(null); }
      }
    })().finally(() => { if (!huy) setLoading(false); });
    return () => { huy = true; };
  }, []);

  // [PL2 T14 - Trần Đoàn Khỏe] Khởi tạo phiên và lấy quyền cho ứng dụng di động.
  const login = useCallback(async (username: string, password: string) => {
    const res = await authApi.login(username, password);
    // Lưu token trước để yêu cầu lấy hồ sơ ngay sau đó dùng được phiên vừa đăng nhập.
    tokens.save(res.accessToken, res.refreshToken);
    const me = await authApi.me();
    // Khi user có giá trị, bộ điều hướng mở các màn hình đã đăng nhập và dùng quyền từ hồ sơ để tạo menu.
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokens.refresh();
    // Đăng xuất phía thiết bị phải hoàn tất ngay cả khi gateway đang chậm hoặc
    // refresh token đã hết hạn. Trước đây chờ `authApi.logout()` xong mới dọn
    // state khiến một số phiên (đặc biệt cư dân) bị kẹt ở màn hồ sơ.
    const revoke = refreshToken ? authApi.logout(refreshToken) : Promise.resolve();
    tokens.clear();
    setUser(null);
    try {
      await Promise.race([
        revoke,
        new Promise<void>(resolve => setTimeout(resolve, 3000)),
      ]);
    } catch {
      // Token hỏng/hết hạn thì backend cũng chẳng còn gì để thu hồi — vẫn đăng xuất phía app.
    }
  }, []);

  const updateUser = useCallback((me: Me) => setUser(me), []);

  const value = useMemo(
    () => ({ user, loading, login, logout, updateUser }),
    [user, loading, login, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
