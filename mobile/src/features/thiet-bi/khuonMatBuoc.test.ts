import { describe, expect, it, vi } from 'vitest';
import { goiYGoc, laSo, moTaKhoangCachYaw, soTho } from './khuonMatBuoc';

vi.mock('../../api/faces', () => ({
  NGUONG_YAW_GIUA_MIN: 0.45,
  NGUONG_YAW_GIUA_MAX: 0.55,
  NGUONG_YAW_TRAI: 0.60,
  NGUONG_YAW_PHAI: 0.40,
}));

describe('face capture guidance', () => {
  it('formats finite measurements and hides invalid values', () => {
    expect(laSo(0)).toBe(true);
    expect(laSo(Number.NaN)).toBe(false);
    expect(laSo(Number.POSITIVE_INFINITY)).toBe(false);
    expect(soTho(0.5521)).toBe('0.552');
    expect(soTho(null)).toBe('—');
  });

  it('describes the correct yaw target and optional baseline delta', () => {
    expect(moTaKhoangCachYaw('TRAI', 0.721, 0.501))
      .toBe('0.721 → cần ≥ 0.60 (lệch +0.220 so với chính diện của bạn)');
    expect(moTaKhoangCachYaw('PHAI', 0.321, 0.501))
      .toBe('0.321 → cần ≤ 0.40 (lệch -0.180 so với chính diện của bạn)');
    expect(moTaKhoangCachYaw('GIUA', 0.501, null)).toBe('0.501 → cần 0.45–0.55');
  });

  it('guides the resident toward the requested direction without accepting CHUA_DU', () => {
    expect(goiYGoc('GIUA', 'TRAI')).toContain('nhìn thẳng');
    expect(goiYGoc('TRAI', 'CHUA_DU')).toBe('Quay thêm sang trái một chút rồi chụp lại.');
    expect(goiYGoc('TRAI', 'PHAI')).toBe('Bạn đang quay sang phải — cần quay sang trái.');
    expect(goiYGoc('PHAI', null)).toBe('Chưa đọc được góc mặt. Hãy quay đầu sang phải rồi chụp lại.');
  });
});
