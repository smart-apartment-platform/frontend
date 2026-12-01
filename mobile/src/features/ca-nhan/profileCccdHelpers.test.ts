import { describe, expect, it } from 'vitest';
import { chuanHoaKetQuaOcr, loiThongTinCccd, mapGioiTinh } from './profileCccdHelpers';
import type { CccdOcrResult } from '../../api/residents';

const thongTin: CccdOcrResult = {
  citizenId: '079123456789', fullName: 'QA Resident', dateOfBirth: '2000-01-02', gender: 'MALE',
  nationality: 'Việt Nam', hometown: null, address: null, issueDate: '2020-01-02', expiryDate: '2035-01-02',
};

describe('CCCD OCR presentation helpers', () => {
  it.each(['2020-02-30', '2023-02-29', '2020-13-01', 'not-a-date'])('rejects an invalid date %s', date => {
    expect(loiThongTinCccd({ ...thongTin, issueDate: date }, '2026-11-29')).toContain('phải là ngày hợp lệ');
  });

  it('accepts leap days and allows legacy optional fields', () => {
    expect(loiThongTinCccd({ ...thongTin, issueDate: '2020-02-29' }, '2026-11-29')).toBe('');
    expect(loiThongTinCccd({ ...thongTin, issueDate: null, expiryDate: null }, '2026-11-29')).toBe('');
  });

  it('rejects inconsistent identity fields and date ordering', () => {
    expect(loiThongTinCccd({ ...thongTin, fullName: ' ' })).toContain('họ và tên');
    expect(loiThongTinCccd({ ...thongTin, citizenId: '123' })).toContain('CCCD không hợp lệ');
    expect(loiThongTinCccd({ ...thongTin, gender: 'OTHER' })).toContain('giới tính');
    expect(loiThongTinCccd({ ...thongTin, dateOfBirth: '2026-11-29' }, '2026-11-29')).toContain('Ngày sinh');
    expect(loiThongTinCccd({ ...thongTin, issueDate: '2027-01-01' }, '2026-11-29')).toContain('tương lai');
    expect(loiThongTinCccd({ ...thongTin, expiryDate: '2019-01-01' }, '2026-11-29')).toContain('Ngày hết hạn');
  });
  it('normalizes spacing and punctuation without rewriting content', () => {
    const result = chuanHoaKetQuaOcr({
      citizenId: '079123456789',
      fullName: 'QA Resident',
      dateOfBirth: '2000-01-02',
      gender: 'MALE',
      nationality: 'Việt Nam',
      hometown: 'Hà Nội,Phường 1.Quan 1',
      address: 'So12 Duong QA',
      issueDate: '2020-01-02',
      expiryDate: '2035-01-02',
    });

    expect(result.hometown).toBe('Hà Nội, Phường 1. Quan 1');
    expect(result.address).toBe('So 12 Duong QA');
  });

  it('maps supported gender codes and leaves unknown values visible', () => {
    expect(mapGioiTinh('MALE')).toBe('Nam');
    expect(mapGioiTinh('FEMALE')).toBe('Nữ');
    expect(mapGioiTinh('OTHER')).toBe('OTHER');
    expect(mapGioiTinh(null)).toBeNull();
  });

  it.each([
    ['NAM', 'MALE'],
    ['Nam', 'MALE'],
    [' N am ', 'MALE'],
    ['NỮ', 'FEMALE'],
  ])('normalizes OCR gender %s to %s', (gender, expected) => {
    expect(chuanHoaKetQuaOcr({ ...thongTin, gender }).gender).toBe(expected);
  });
});
