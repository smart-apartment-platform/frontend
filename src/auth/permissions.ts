/**
 * Vai trò nào thấy màn hình nào.
 *
 * Bảng này PHẢN CHIẾU luật đang chạy ở api-gateway (SecurityConfig), không thay thế nó.
 * Ẩn menu chỉ để giao diện gọn; chặn thật vẫn nằm ở gateway — người dùng gõ thẳng URL
 * thì trang mở ra nhưng mọi lời gọi API sẽ nhận 403.
 */
export const ROUTE_ROLES: Record<string, string[]> = {
  '/dashboard': ['ADMIN', 'MANAGER'],
  '/accounts': ['ADMIN'],
  '/residents': ['ADMIN', 'MANAGER'],
  '/apartments': ['ADMIN', 'MANAGER'],
  '/households': ['ADMIN', 'MANAGER'],
  '/vehicles': ['ADMIN', 'MANAGER'],
  '/billing': ['ADMIN', 'MANAGER'],
  '/phi-cua-toi': ['RESIDENT'],
  '/cameras': ['ADMIN', 'MANAGER', 'SECURITY'],
  '/profile': [], // rỗng = mọi vai trò đã đăng nhập
};

export function canSee(path: string, roles: string[]): boolean {
  const allowed = ROUTE_ROLES[path];
  if (!allowed || allowed.length === 0) return true;
  return allowed.some(r => roles.includes(r));
}

/**
 * Trang đầu tiên vai trò này vào được — dùng khi điều hướng sau đăng nhập.
 *
 * `/phi-cua-toi` đứng TRƯỚC `/billing`: ADMIN/MANAGER đã dừng lại ở `/accounts` hoặc
 * `/residents` từ trước đó trong danh sách, nên chỉ RESIDENT thật sự chạm tới mục này.
 */
export function landingPath(roles: string[]): string {
  const order = ['/dashboard', '/accounts', '/residents', '/phi-cua-toi', '/billing', '/cameras'];
  return order.find(p => canSee(p, roles)) ?? '/profile';
}
