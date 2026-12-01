import type { CccdOcrResult } from '../../api/residents';

/** Hàm phụ của tab "Xác thực CCCD" trong ProfilePage (tách khỏi file component cho gọn). */

export function formatDate(d: string | null | undefined): string | null {
  if (!d) return null;
  try {
    return new Date(d).toLocaleDateString('vi-VN');
  } catch {
    return d;
  }
}

/**
 * Sửa các lỗi trình bày thường gặp khi OCR trả về nhiều box chữ.
 * Không sửa chính tả/tên địa danh vì không có đủ dữ liệu để tự suy đoán.
 */
function chuanHoaVanBanOcr(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value
    .replace(/ /g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\.(?=[A-Za-zÀ-ỹ])/g, '. ')
    .replace(/([a-zà-ỹ])(\d)/g, '$1 $2')
    .trim();
  return cleaned || null;
}

function chuanHoaGioiTinhOcr(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, '');
  if (['MALE', 'NAM', 'M'].includes(normalized)) return 'MALE';
  if (['FEMALE', 'NU', 'F'].includes(normalized)) return 'FEMALE';
  return value.trim();
}

export function chuanHoaKetQuaOcr(result: CccdOcrResult): CccdOcrResult {
  return {
    ...result,
    gender: chuanHoaGioiTinhOcr(result.gender),
    hometown: chuanHoaVanBanOcr(result.hometown),
    address: chuanHoaVanBanOcr(result.address),
  };
}

export function mapGioiTinh(g: string | null | undefined): string | null {
  if (!g) return null;
  if (g === 'MALE') return 'Nam';
  if (g === 'FEMALE') return 'Nữ';
  return g;
}

/** Date-only validation: Date.parse alone silently accepts 31 February. */
export function loiThongTinCccd(data: CccdOcrResult, homNay?: string): string {
  const now = new Date();
  homNay ??= `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (!data.fullName?.trim()) return 'Vui lòng nhập họ và tên.';
  if (!data.citizenId || !/^(\d{9}|\d{12})$/.test(data.citizenId)) return 'Số CCCD không hợp lệ. Vui lòng chụp lại.';
  for (const [label, value] of [['Ngày sinh', data.dateOfBirth], ['Ngày cấp', data.issueDate], ['Ngày hết hạn', data.expiryDate]]) {
    if (!value) continue;
    const date = new Date(`${value}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      return `${label} phải là ngày hợp lệ theo dạng YYYY-MM-DD.`;
    }
  }
  if (data.dateOfBirth && data.dateOfBirth >= homNay) return 'Ngày sinh phải trước ngày hiện tại.';
  if (data.issueDate && data.issueDate > homNay) return 'Ngày cấp không được ở tương lai.';
  if (data.issueDate && data.dateOfBirth && data.issueDate < data.dateOfBirth) return 'Ngày cấp không được trước ngày sinh.';
  if (data.issueDate && data.expiryDate && data.expiryDate < data.issueDate) return 'Ngày hết hạn không được trước ngày cấp.';
  if (data.gender && !['MALE', 'FEMALE'].includes(data.gender)) return 'Vui lòng chọn giới tính Nam hoặc Nữ.';
  return '';
}
