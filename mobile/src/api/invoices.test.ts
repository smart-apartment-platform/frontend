import { beforeEach, describe, expect, it, vi } from 'vitest';
import { coChiSo, invoicesApi, tienTheoChiSo } from './invoices';

const { apiFetch, apiFetchBlob, randomUUID } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  apiFetchBlob: vi.fn(),
  randomUUID: vi.fn(),
}));

vi.mock('./client', () => ({
  apiFetch,
  apiFetchBlob,
  ApiError: class MockApiError extends Error { status = 0; },
}));
vi.mock('./trang', () => ({ tatCaTrang: vi.fn() }));
vi.mock('./uuid', () => ({ randomUUID }));
vi.mock('./phiCuaToi', () => ({ TEN_LOAI_PHI: {}, luuFile: vi.fn() }));

beforeEach(() => { apiFetch.mockReset(); apiFetchBlob.mockReset(); });

describe('billing meter calculations', () => {
  it('recognizes meter-based fee lines and calculates VND from the delta', () => {
    const line = { feeTypeCode: 'ELECTRIC', amount: 0, chiSoCu: 120, chiSoMoi: 145, donGia: 3500 };

    expect(coChiSo(line)).toBe(true);
    expect(tienTheoChiSo(line)).toBe(87500);
    expect(tienTheoChiSo({ ...line, donGia: undefined }, 4000)).toBe(100000);
  });

  it('returns null for incomplete, reversed or non-positive meter inputs', () => {
    const line = { feeTypeCode: 'WATER', amount: 0, chiSoCu: 120, chiSoMoi: 145, donGia: 3500 };

    expect(coChiSo({ ...line, chiSoCu: undefined })).toBe(true);
    expect(tienTheoChiSo({ ...line, chiSoMoi: undefined })).toBeNull();
    expect(tienTheoChiSo({ ...line, chiSoMoi: 119 })).toBeNull();
    expect(tienTheoChiSo({ ...line, donGia: 0 })).toBeNull();
    expect(tienTheoChiSo({ ...line, feeTypeCode: 'MANAGEMENT' })).toBeNull();
  });
});

describe('bank transfer manager API', () => {
  it('loads the pending review queue', async () => {
    apiFetch.mockResolvedValue([]);
    await invoicesApi.pendingBankTransfers();
    expect(apiFetch).toHaveBeenCalledWith('/billing/payments/bank-transfers/pending');
  });

  it('posts the manager decision for the selected payment', async () => {
    apiFetch.mockResolvedValue({ status: 'SUCCEEDED' });
    await invoicesApi.reviewBankTransfer('payment-1', true);
    expect(apiFetch).toHaveBeenCalledWith('/billing/payments/bank-transfers/payment-1/review', {
      method: 'POST', body: { approved: true },
    });
  });
});
