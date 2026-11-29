import { afterEach, describe, expect, it, vi } from 'vitest';
import { moTrangMoMo, timDonDangCho, xacNhan } from './thanhToanMoMo';

const mocks = vi.hoisted(() => ({
  openAuthSessionAsync: vi.fn(),
  apiFetch: vi.fn(),
  lichSu: vi.fn(),
}));

vi.mock('expo-web-browser', () => ({ openAuthSessionAsync: mocks.openAuthSessionAsync }));
vi.mock('../../api/client', () => ({ apiFetch: mocks.apiFetch }));
vi.mock('../../api/phiCuaToi', () => ({ phiCuaToiApi: { lichSu: mocks.lichSu } }));

describe('luồng thanh toán MoMo trên mobile', () => {
  afterEach(() => vi.clearAllMocks());

  it('lấy orderId từ deep link quay về sau khi thanh toán', async () => {
    mocks.openAuthSessionAsync.mockResolvedValue({
      type: 'success',
      url: 'smartres://billing/return?orderId=ORD-INV%2D1&resultCode=0',
    });

    await expect(moTrangMoMo('https://test-payment.momo.vn/pay/abc')).resolves.toBe('ORD-INV-1');
    expect(mocks.openAuthSessionAsync).toHaveBeenCalledWith(
      'https://test-payment.momo.vn/pay/abc', 'smartres://billing/return',
    );
  });

  it('trả null khi người dùng đóng trang thanh toán trước khi redirect', async () => {
    mocks.openAuthSessionAsync.mockResolvedValue({ type: 'dismiss' });

    await expect(moTrangMoMo('https://test-payment.momo.vn/pay/abc')).resolves.toBeNull();
  });

  it('chọn đúng đơn MoMo PENDING mới nhất của hóa đơn được yêu cầu', async () => {
    mocks.lichSu.mockResolvedValue({ items: [
      { invoiceId: 'invoice-1', method: 'MOMO', status: 'PENDING', orderId: 'ORD-OLD', createdAt: '2026-11-01T10:00:00Z' },
      { invoiceId: 'invoice-2', method: 'MOMO', status: 'PENDING', orderId: 'ORD-OTHER', createdAt: '2026-11-03T10:00:00Z' },
      { invoiceId: 'invoice-1', method: 'MOMO', status: 'SUCCEEDED', orderId: 'ORD-DONE', createdAt: '2026-11-04T10:00:00Z' },
      { invoiceId: 'invoice-1', method: 'MOMO', status: 'PENDING', orderId: 'ORD-NEW', createdAt: '2026-11-02T10:00:00Z' },
    ] });

    await expect(timDonDangCho('invoice-1')).resolves.toBe('ORD-NEW');
    expect(mocks.lichSu).toHaveBeenCalledOnce();
  });

  it('xác nhận đơn bằng API billing có bearer của phiên cư dân', async () => {
    mocks.apiFetch.mockResolvedValue({ id: 'payment-1', status: 'SUCCEEDED' });

    await xacNhan('ORD-INV-1');

    expect(mocks.apiFetch).toHaveBeenCalledWith('/billing/payments/ORD-INV-1/confirm');
  });
});
