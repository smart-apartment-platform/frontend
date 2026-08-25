const ACCESS_KEY = 'srp.accessToken';
const REFRESH_KEY = 'srp.refreshToken';

/**
 * Token lưu ở localStorage để giữ được phiên khi F5.
 *
 * Đánh đổi: mã JavaScript nào chạy trên trang cũng đọc được, nên nếu dính XSS là mất
 * token. Cách an toàn hơn là refresh token đặt trong cookie httpOnly, nhưng backend
 * hiện trả refresh token trong body (`TokenResponse`) chứ không set cookie — đổi sang
 * cookie phải sửa cả identity-service lẫn CORS/CSRF ở gateway.
 *
 * Giảm nhẹ: access token chỉ sống 15 phút, và đăng xuất thu hồi được ngay qua blacklist
 * `jti` ở gateway.
 */
export const tokens = {
  access: () => localStorage.getItem(ACCESS_KEY),
  refresh: () => localStorage.getItem(REFRESH_KEY),

  save(accessToken: string, refreshToken: string) {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
  },

  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};
