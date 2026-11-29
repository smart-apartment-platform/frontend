import { describe, expect, it, vi } from 'vitest';
import { alertSubject, type SecurityAlert } from './alerts';

vi.mock('./client', () => ({ apiFetch: vi.fn() }));

const alert = (overrides: Partial<SecurityAlert>): SecurityAlert => ({
  id: 'alert-1',
  loai: 'NGUOI_LA',
  mucDo: 'TRUNG_BINH',
  dinhDanh: 'visitor-code',
  tenDoiTuong: null,
  canHo: 'A-101',
  cong: 'CONG_CHINH',
  moTa: 'qa',
  accessEventId: 'event-1',
  soLan: 1,
  lanDau: '2026-11-29T00:00:00Z',
  lanCuoi: '2026-11-29T00:00:00Z',
  trangThai: 'MOI',
  incidentId: null,
  xuLyLuc: null,
  ghiChu: null,
  ...overrides,
});

describe('alertSubject', () => {
  it('shows a real subject name for an unknown-person alert', () => {
    expect(alertSubject(alert({ tenDoiTuong: 'Nguyễn Văn QA' }))).toBe('Nguyễn Văn QA');
  });

  it('keeps the identifier when a vehicle has no useful owner name', () => {
    expect(alertSubject(alert({ loai: 'XE_CHUA_DANG_KY', dinhDanh: '59A1-999.99', tenDoiTuong: 'KHONG XAC DINH' })))
      .toBe('59A1-999.99');
    expect(alertSubject(alert({ loai: 'XE_CHUA_DANG_KY', dinhDanh: '59A1-888.88', tenDoiTuong: 'Chủ xe QA' })))
      .toBe('59A1-888.88 · Chủ xe QA');
  });

  it('does not display UNKNOWN as if it were a meaningful identity', () => {
    expect(alertSubject(alert({ dinhDanh: 'UNKNOWN' }))).toBe('Không xác định');
    expect(alertSubject(alert({ loai: 'KHONG_DU_QUYEN', dinhDanh: 'cccd-qa', tenDoiTuong: 'Cư dân chưa xác minh' })))
      .toBe('cccd-qa');
  });
});
