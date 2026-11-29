import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guiMinhChung } from './minhChungChuyenKhoan';
const { upload } = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock('./client', async importOriginal => ({ ...await importOriginal<typeof import('./client')>(), apiUploadFile: upload }));
vi.mock('expo-file-system/legacy', () => ({}));
vi.mock('expo-secure-store', () => ({}));
describe('bank transfer proof native upload', () => {
  beforeEach(() => upload.mockReset());
  it('uses the payment-specific private endpoint', async () => {
    upload.mockResolvedValue({ status: 204, body: '' });
    await guiMinhChung('payment-id', { uri: 'content://proof', name: 'proof.png', type: 'image/png' });
    expect(upload).toHaveBeenCalledWith('/billing/payments/bank-transfers/payment-id/proof', 'content://proof', { fieldName: 'file', mimeType: 'image/png' });
  });
  it('reports permission and validation failures instead of confirming upload', async () => {
    upload.mockResolvedValue({ status: 409, body: JSON.stringify({ detail: 'Đã xử lý' }) });
    await expect(guiMinhChung('payment-id', { uri: 'file://proof', name: 'proof.png', type: 'image/png' }))
      .rejects.toMatchObject({ status: 409, detail: 'Đã xử lý' });
  });
});
