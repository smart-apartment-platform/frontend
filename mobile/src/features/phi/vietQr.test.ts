import { describe, expect, it } from 'vitest';
import { docTaiKhoanNhanMoMo, noiDungVietQr, taoPayloadVietQr } from './vietQr';

describe('VietQR transfer payload', () => {
  it('matches the published VietQR sample payload and CRC', () => {
    expect(taoPayloadVietQr({
      bankId: '970415',
      bankName: 'Demo Bank',
      accountNumber: '113366668888',
      accountName: 'DEMO ACCOUNT',
      demo: true,
    }, 79000, 'Ung Ho Quy Vac Xin')).toBe(
      '00020101021238560010A0000007270126000697041501121133666688880208QRIBFTTA53037045405790005802VN62220818Ung Ho Quy Vac Xin63043ACF',
    );
  });

  it('rejects invalid bank, account, amount, and memo rather than showing a misleading QR', () => {
    const config = { bankId: '970415', bankName: 'Demo Bank', accountNumber: '113366668888', accountName: 'DEMO ACCOUNT', demo: true };
    expect(() => taoPayloadVietQr({ ...config, bankId: 'MB' }, 79000, 'INV-1')).toThrow();
    expect(() => taoPayloadVietQr({ ...config, accountNumber: '123' }, 79000, 'INV-1')).toThrow();
    expect(() => taoPayloadVietQr(config, 0, 'INV-1')).toThrow();
    expect(() => taoPayloadVietQr(config, 79000, 'HÓA ĐƠN')).toThrow();
  });

  it('normalizes invoice codes into a bank-safe transfer memo', () => {
    expect(noiDungVietQr('INV-2026-0007')).toBe('INV20260007');
  });

  it('reads the MoMo receiving account from the QR and rejects a modified checksum', () => {
    const demoQr = '00020101021138630010A000000727013300069710250119PSP00000000000001230208QRIBFTTA53037045802VN6304E049';
    expect(docTaiKhoanNhanMoMo(demoQr)).toBe('PSP0000000000000123');
    expect(docTaiKhoanNhanMoMo(demoQr.replace('0123', '1123'))).toBeUndefined();
  });
});
