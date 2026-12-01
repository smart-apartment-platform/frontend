import { describe, expect, it } from 'vitest';
import { goiYTenDangNhap, matKhauNgauNhien } from './taiKhoanCuDan';
import { quyTacMatKhau } from '../ca-nhan/passwordPolicy';

describe('goiYTenDangNhap', () => {
  it('bỏ dấu, chữ thường, dạng ten.ho', () => {
    expect(goiYTenDangNhap('Nguyễn Minh Khoa')).toBe('khoa.nguyen');
  });

  it('bỏ dấu cả đ/Đ', () => {
    expect(goiYTenDangNhap('Đặng Văn Đức')).toBe('duc.dang');
  });

  it('khoảng trắng thừa và ký tự lạ bị bỏ', () => {
    expect(goiYTenDangNhap('  Trần   Thị  Ánh-Tuyết ')).toBe('anhtuyet.tran');
  });

  it('tên một chữ giữ nguyên, rỗng trả rỗng', () => {
    expect(goiYTenDangNhap('Hùng')).toBe('hung');
    expect(goiYTenDangNhap('   ')).toBe('');
  });
});

describe('matKhauNgauNhien', () => {
  it('10 ký tự, chỉ chữ và số, đạt chính sách mật khẩu', () => {
    for (let i = 0; i < 50; i++) {
      const mk = matKhauNgauNhien();
      expect(mk).toMatch(/^[a-zA-Z0-9]{10}$/);
      expect(quyTacMatKhau(mk, 'khoa.nguyen').every(q => q.dat)).toBe(true);
    }
  });

  it('vẫn có cả chữ và số khi nguồn ngẫu nhiên luôn trả 0', () => {
    const mk = matKhauNgauNhien(10, () => 0);
    expect(mk).toHaveLength(10);
    expect(mk).toMatch(/[a-zA-Z]/);
    expect(mk).toMatch(/\d/);
  });
});
