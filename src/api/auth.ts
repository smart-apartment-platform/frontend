import { apiFetch } from './client';

/** Khớp với `TokenResponse` của identity-service. */
export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

/**
 * Khớp với `MeResponse` của identity-service.
 *
 * Backend hiện CHỈ trả ba trường này — chưa có họ tên, email, số điện thoại, căn hộ,
 * ảnh đại diện. Vì vậy giao diện tạm hiển thị `username` thay cho họ tên và vẽ chữ cái
 * đầu thay cho ảnh. Bổ sung ở bước làm `PATCH /auth/me`.
 */
export interface Me {
  userId: string;
  username: string;
  roles: string[];
}

export const authApi = {
  login: (username: string, password: string) =>
    apiFetch<TokenResponse>('/identity/auth/login', {
      method: 'POST',
      body: { username, password },
      anonymous: true,
    }),

  me: () => apiFetch<Me>('/identity/auth/me'),

  /**
   * Xóa refresh token khỏi Redis và đưa `jti` của access token vào blacklist — access
   * token chết ngay lập tức chứ không đợi hết 15 phút.
   */
  logout: (refreshToken: string) =>
    apiFetch<void>('/identity/auth/logout', {
      method: 'POST',
      body: { refreshToken },
    }),
};
