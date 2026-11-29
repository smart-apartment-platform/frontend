/** Bộ luật nhập liệu thuần, không phụ thuộc React Native hay Expo để có thể test tự động. */

/** Ô kỳ hóa đơn trên mobile: `MM/YYYY`, tháng từ 01 đến 12. */
export function isMonthInput(value: string): boolean {
  return /^(0[1-9]|1[0-2])\/\d{4}$/.test(value.trim());
}

/** Kỳ mà API nhận trực tiếp: `YYYY-MM`, tháng từ 01 đến 12. */
export function isPeriodInput(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value.trim());
}

/** Ngày `YYYY-MM-DD`, có kiểm tra ngày thực tế trong lịch. */
export function isCalendarDateInput(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [year, month, day] = m.slice(1).map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** Biến thể dùng cho form thu phí, cho phép khoảng trắng ở hai đầu. */
export function isIsoDate(value: string): boolean {
  return isCalendarDateInput(value.trim());
}

/** Giờ `HH:mm` trong ngày. */
export function isTimeInput(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
