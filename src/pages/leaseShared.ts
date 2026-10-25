/* Hàm định dạng dùng chung cho trang Hợp đồng thuê và các modal của nó. */

/** Ngày hôm nay theo giờ máy (không dùng toISOString vì lệch ngày trước 7h sáng ở VN). */
export function homNay(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function ngayVN(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function vnd(v: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(v)} đ`;
}
