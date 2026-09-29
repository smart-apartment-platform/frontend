/**
 * Vai trò nào thấy màn hình nào.
 *
 * Bảng này PHẢN CHIẾU luật đang chạy ở api-gateway (SecurityConfig), không thay thế nó.
 * Ẩn menu chỉ để giao diện gọn; chặn thật vẫn nằm ở gateway — người dùng gõ thẳng URL
 * thì trang mở ra nhưng mọi lời gọi API sẽ nhận 403.
 */
export const ROUTE_ROLES: Record<string, string[]> = {
  '/dashboard': ['ADMIN', 'MANAGER'],
  '/tong-quan': ['RESIDENT'],
  '/accounts': ['ADMIN'],
  '/residents': ['ADMIN', 'MANAGER'],
  '/apartments': ['ADMIN', 'MANAGER'],
  '/households': ['ADMIN', 'MANAGER'],
  '/vehicles': ['ADMIN', 'MANAGER'],
  '/billing': ['ADMIN', 'MANAGER'],
  '/phi-cua-toi': ['RESIDENT'],
  '/cameras': ['ADMIN', 'MANAGER', 'SECURITY'],
  // Chỉ SECURITY: gateway đặt /api/v1/access/** là hasRole("SECURITY"), cư dân và
  // cả ADMIN/MANAGER đều bị 403. Cho họ thấy menu chỉ tổ dẫn vào màn hình chết.
  '/quet-mat': ['SECURITY'],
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
 * `/tong-quan` và `/phi-cua-toi` đứng TRƯỚC `/billing`: ADMIN/MANAGER đã dừng lại ở
 * `/dashboard` từ đầu danh sách, nên chỉ RESIDENT thật sự chạm tới hai mục này — và
 * RESIDENT vào thẳng bảng tổng quan thay vì rơi giữa màn hóa đơn.
 */
export function landingPath(roles: string[]): string {
  const order = ['/dashboard', '/accounts', '/residents', '/tong-quan', '/phi-cua-toi', '/billing', '/cameras'];
  return order.find(p => canSee(p, roles)) ?? '/profile';
}
