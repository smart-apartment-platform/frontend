import { apiFetch } from './client';
import { DANH_MUC_QUYEN } from '../auth/quyen';

/** Một mục danh mục quyền như màn hình dùng (nhãn tiếng Việt ưu tiên lấy từ DANH_MUC_QUYEN). */
export interface MucQuyen {
  ma: string;
  ten: string;
  moTa: string;
  /** Vai trò được phép nhận quyền này như quyền bổ sung. */
  capCho: string[];
}

/** Nguyên văn phần tử của `GET /identity/permissions`. */
interface PermissionResponse {
  code: string;
  label: string;
  description: string;
  grantableTo: string[];
}

/** Nguyên văn `GET/PUT /identity/users/{id}/permissions`. */
export interface UserPermissions {
  userId: string;
  roles: string[];
  permissions: string[];
}

export const permissionsApi = {
  /** Danh mục quyền phải lấy từ identity-service; không dựng quyền giả khi endpoint lỗi. */
  catalog: async (): Promise<MucQuyen[]> => {
    const ds = await apiFetch<PermissionResponse[]>('/identity/permissions');
    return ds.map(p => {
      const local = DANH_MUC_QUYEN.find(q => q.ma === p.code);
      return { ma: p.code, ten: local?.ten ?? p.label, moTa: local?.moTa ?? p.description, capCho: p.grantableTo };
    });
  },

  ofUser: (id: string): Promise<UserPermissions> =>
    apiFetch<UserPermissions>(`/identity/users/${id}/permissions`),

  /** Thay TOÀN BỘ tập quyền bổ sung của user. */
  setForUser: (id: string, permissions: string[]): Promise<UserPermissions> =>
    apiFetch<UserPermissions>(`/identity/users/${id}/permissions`, { method: 'PUT', body: { permissions } }),
};
