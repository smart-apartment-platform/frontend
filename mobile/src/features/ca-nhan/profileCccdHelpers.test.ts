import { describe, expect, it } from 'vitest';
import { chuanHoaKetQuaOcr, mapGioiTinh } from './profileCccdHelpers';

describe('CCCD OCR presentation helpers', () => {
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
});
