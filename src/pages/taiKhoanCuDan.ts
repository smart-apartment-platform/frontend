/** Gợi ý tên đăng nhập và sinh mật khẩu khi ban quản lý tạo tài khoản cho cư dân — hàm thuần, bản sao của mobile/src/features/cu-dan-ql/taiKhoanCuDan.ts (test ở phía mobile). */

/**
 * Gợi ý tên đăng nhập dạng `ten.ho`: bỏ dấu (kể cả đ/Đ), chữ thường, chỉ giữ a-z và số.
 * "Nguyễn Minh Khoa" -> "khoa.nguyen"; tên một chữ thì giữ nguyên chữ đó. Chỉ là gợi ý, người dùng sửa được.
 */
export function goiYTenDangNhap(hoTen: string): string {
  const chu = hoTen
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .split(/\s+/)
    .map(t => t.replace(/[^a-z0-9]/g, ''))
    .filter(Boolean);
  if (chu.length <= 1) return chu[0] ?? '';
  return `${chu[chu.length - 1]}.${chu[0]}`;
}

// Bỏ các ký tự dễ nhầm khi đọc cho cư dân (0/O, 1/l/I).
const CHU = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const SO = '23456789';

/** Số ngẫu nhiên trong [0, n): ưu tiên Web Crypto, không có thì dùng Math.random (Expo Go có bản không nạp được crypto). */
function soNgauNhien(n: number): number {
  const webCrypto = globalThis.crypto as { getRandomValues?: (a: Uint32Array) => Uint32Array } | undefined;
  if (webCrypto?.getRandomValues) return webCrypto.getRandomValues(new Uint32Array(1))[0] % n;
  return Math.floor(Math.random() * n);
}

/** Mật khẩu ngẫu nhiên 10 ký tự, luôn có cả chữ và số (đạt chính sách mật khẩu của identity-service). */
export function matKhauNgauNhien(doDai = 10, rand: (n: number) => number = soNgauNhien): string {
  const tatCa = CHU + SO;
  const kyTu = [CHU[rand(CHU.length)], SO[rand(SO.length)]];
  while (kyTu.length < doDai) kyTu.push(tatCa[rand(tatCa.length)]);
  // Trộn để chữ/số bắt buộc không luôn nằm ở hai vị trí đầu.
  for (let i = kyTu.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [kyTu[i], kyTu[j]] = [kyTu[j], kyTu[i]];
  }
  return kyTu.join('');
}
