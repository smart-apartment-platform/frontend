import { beforeEach, describe, expect, it, vi } from 'vitest';
import { phiCuaToiApi } from './phiCuaToi';

const { apiFetch, randomUUID } = vi.hoisted(() => ({ apiFetch: vi.fn(), randomUUID: vi.fn() }));

vi.mock('./client', () => ({ apiFetch, apiFetchBlob: vi.fn() }));
vi.mock('./uuid', () => ({ randomUUID }));
vi.mock('./luuFile', () => ({ luuFile: vi.fn() }));

beforeEach(() => {
  apiFetch.mockReset();
  randomUUID.mockReset().mockReturnValue('request-key-1');
});

describe('resident bank transfer API', () => {
  it('loads the configured receiving account from the backend', async () => {
    apiFetch.mockResolvedValue({ bankId: '970415', accountNumber: '123456789012', demo: true });
    await phiCuaToiApi.bankTransferConfig();
    expect(apiFetch).toHaveBeenCalledWith('/billing/bank-transfers/config');
  });

  it('reports a transfer with an idempotency key and does not settle it on the client', async () => {
    apiFetch.mockResolvedValue({ id: 'payment-1', amount: 100000, status: 'PENDING', method: 'BANK_TRANSFER' });
    const result = await phiCuaToiApi.reportBankTransfer('invoice-1');

    expect(apiFetch).toHaveBeenCalledWith('/billing/invoices/toi/invoice-1/bank-transfers', {
      method: 'POST', headers: { 'Idempotency-Key': 'request-key-1' },
    });
    expect(result.status).toBe('PENDING');
  });

  it('reports a manual MoMo wallet transfer through the management review endpoint', async () => {
    apiFetch.mockResolvedValue({ id: 'payment-2', amount: 100000, status: 'PENDING', method: 'BANK_TRANSFER' });
    const result = await phiCuaToiApi.reportBankTransfer('invoice-2', 'MOMO_WALLET');

    expect(apiFetch).toHaveBeenCalledWith('/billing/invoices/toi/invoice-2/bank-transfers?channel=MOMO_WALLET', {
      method: 'POST', headers: { 'Idempotency-Key': 'request-key-1' },
    });
    expect(result.status).toBe('PENDING');
  });
});
