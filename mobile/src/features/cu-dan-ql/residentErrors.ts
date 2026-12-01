import { ApiError } from '../../api/client';

/** Tên trường của CreateResidentRequest/UpdateResidentRequest -> nhãn trên form. */
const NHAN_TRUONG: Record<string, string> = {
  fullName: 'Họ và tên', block: 'Tòa nhà', apartmentCode: 'Căn hộ', phone: 'Số điện thoại',
  email: 'Email', idCard: 'CCCD / CMND', gender: 'Giới tính', status: 'Trạng thái cư trú',
  joinDate: 'Ngày vào cư trú', avatarUrl: 'Ảnh đại diện',
  username: 'Tên đăng nhập', password: 'Mật khẩu',
};

/** Lấy câu giải thích của backend (RFC 7807) thay vì "có lỗi xảy ra". */
export function doiLoi(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Không kết nối được máy chủ.';
  // Lỗi ràng buộc dữ liệu trả kèm chi tiết từng trường — hiện ra để người dùng biết sửa ở đâu.
  const theoTruong = err.errors;
  if (theoTruong) return Object.entries(theoTruong).map(([k, v]) => `${NHAN_TRUONG[k] ?? k}: ${v}`).join(' · ');
  return err.detail;
}
