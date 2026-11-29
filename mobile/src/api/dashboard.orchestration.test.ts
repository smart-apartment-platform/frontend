import { beforeEach, describe, expect, it, vi } from 'vitest';
import { napSoLieu } from './dashboard';

const mocks = vi.hoisted(() => ({
  apartmentsList: vi.fn(),
  residentsList: vi.fn(),
  invoicesList: vi.fn(),
  managerOverview: vi.fn(),
  accessToday: vi.fn(),
  accessIncidents: vi.fn(),
  alertCount: vi.fn(),
}));

vi.mock('./apartments', () => ({ apartmentsApi: { list: mocks.apartmentsList } }));
vi.mock('./residents', () => ({ residentsApi: { list: mocks.residentsList } }));
vi.mock('./invoices', () => ({ invoicesApi: { list: mocks.invoicesList } }));
vi.mock('./manager', () => ({ managerApi: { overview: mocks.managerOverview } }));
vi.mock('./access', () => ({ accessApi: { today: mocks.accessToday, incidents: mocks.accessIncidents } }));
vi.mock('./alerts', () => ({ alertsApi: { demMoi: mocks.alertCount } }));

describe('napSoLieu dashboard orchestration', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(mock => mock.mockReset());
    mocks.apartmentsList.mockResolvedValue([{ block: 'S1', status: 'OCCUPIED' }]);
    mocks.residentsList.mockResolvedValue([{ id: 'resident-1' }]);
    mocks.invoicesList.mockResolvedValue([{ apartment: 'A-101', status: 'UNPAID', dueDate: '2026-11-01', total: 100 }]);
    mocks.managerOverview.mockResolvedValue({ openRequests: 1 });
    mocks.accessToday.mockResolvedValue({ visitorsInside: 2, entriesToday: 3, exitsToday: 1 });
    mocks.accessIncidents.mockResolvedValue([{ status: 'OPEN' }]);
    mocks.alertCount.mockResolvedValue({ soLuong: 2 });
  });

  it('loads every source and returns the real-source dashboard shape', async () => {
    const result = await napSoLieu();

    expect(result.tongCanHo).toEqual({ giaTri: 1, that: true });
    expect(result.tongCuDan).toEqual({ giaTri: 1, that: true });
    expect(result.chuaThu).toEqual({ giaTri: 100, that: true });
    expect(result.khachTrongChungCu).toEqual({ giaTri: 2, that: true });
    expect(result.suCoDangMo).toEqual({ giaTri: 1, that: true });
    expect(result.canhBaoChuaXuLy).toEqual({ giaTri: 2, that: true });
    expect(mocks.apartmentsList).toHaveBeenCalledTimes(1);
    expect(mocks.residentsList).toHaveBeenCalledTimes(1);
    expect(mocks.invoicesList).toHaveBeenCalledTimes(1);
    expect(mocks.managerOverview).toHaveBeenCalledTimes(1);
    expect(mocks.accessToday).toHaveBeenCalledTimes(1);
    expect(mocks.accessIncidents).toHaveBeenCalledTimes(1);
    expect(mocks.alertCount).toHaveBeenCalledTimes(1);
  });

  it('does not discard the main dashboard when optional security calls fail', async () => {
    mocks.accessIncidents.mockRejectedValue(new Error('403'));
    mocks.alertCount.mockRejectedValue(new Error('timeout'));

    const result = await napSoLieu();

    expect(result.tongCanHo.giaTri).toBe(1);
    expect(result.suCoDangMo).toBeNull();
    expect(result.canhBaoChuaXuLy).toBeNull();
  });
});
