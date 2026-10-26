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
 * Không có số điện thoại / căn hộ / ảnh đại diện: những thứ đó thuộc về **bản ghi cư dân**
 * bên residence-service, không thuộc tài khoản đăng nhập. identity-service chỉ giữ danh tính.
 */
export interface Me {
  userId: string;
  username: string;
  fullName: string;
  email: string | null;
  roles: string[];
  /** Quyền bổ sung ADMIN cấp (mã trong src/auth/quyen.ts). Backend cũ chưa trả thì coi như rỗng. */
  permissions?: string[];
}

/** Người dùng tự sửa hồ sơ của chính mình. Không có vai trò — đổi vai trò là việc của ADMIN. */
export interface UpdateMeInput {
  fullName?: string;
  email?: string;
  currentPassword?: string;
  newPassword?: string;
}

/**
 * Tự đăng ký CHỈ bằng mã mời của chủ hộ. `ngaySinh` (yyyy-MM-dd) phải khớp sổ hộ thì
 * tài khoản mới được gắn vào hồ sơ — việc gắn chạy bất đồng bộ sau vài giây.
 */
export interface RegisterInput {
  username: string;
  password: string;
  fullName: string;
  email?: string;
  inviteCode: string;
  ngaySinh: string;
}

export const authApi = {
  register: (input: RegisterInput) =>
    apiFetch<{ userId: string; username: string; roles: string[] }>('/identity/auth/register', {
      method: 'POST',
      body: input,
      anonymous: true,
    }),

  login: (username: string, password: string) =>
    apiFetch<TokenResponse>('/identity/auth/login', {
      method: 'POST',
      body: { username, password },
      anonymous: true,
    }),

  me: () => apiFetch<Me>('/identity/auth/me'),

  updateMe: (input: UpdateMeInput) =>
    apiFetch<Me>('/identity/auth/me', { method: 'PATCH', body: input }),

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
