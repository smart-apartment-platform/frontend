/**
 * Ngày YYYY-MM-DD theo giờ MÁY người dùng (VN = UTC+7).
 *
 * Đừng dùng `toISOString().slice(0, 10)`: đó là ngày UTC, từ 0h đến 7h sáng ở VN nó ra
 * ngày HÔM QUA (xe đăng ký 00:25 ngày 1/12 hiện "30/11", form mặc định lùi một ngày…).
 */
export function ngayDiaPhuong(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
