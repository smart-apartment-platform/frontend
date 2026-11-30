import { describe, expect, it } from 'vitest';
import { ngayDiaPhuong } from './ngay';

describe('ngayDiaPhuong', () => {
  it('lấy ngày theo giờ máy, không theo UTC', () => {
    // 00:25 ngày 1/12 giờ máy: toISOString() ở UTC+7 sẽ ra 30/11 — hàm phải ra 1/12.
    expect(ngayDiaPhuong(new Date(2026, 11, 1, 0, 25))).toBe('2026-12-01');
  });

  it('đệm 0 cho tháng và ngày một chữ số', () => {
    expect(ngayDiaPhuong(new Date(2026, 0, 5, 12, 0))).toBe('2026-01-05');
  });
});
