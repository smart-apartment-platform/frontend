import { describe, expect, it } from 'vitest';
import { tongHopSoLieu } from './dashboardLogic';

describe('tongHopSoLieu', () => {
  it('aggregates occupancy, debt and daily access data from service responses', () => {
    const result = tongHopSoLieu({
      canHo: [
        { block: 'S1', status: 'OCCUPIED' },
        { block: 'S1', status: 'VACANT' },
        { block: 'S2', status: 'MAINTENANCE' },
      ],
      cuDan: [{ id: 'r-1' }, { id: 'r-2' }],
      hoaDon: [
        { apartment: 'A-101', status: 'PAID', dueDate: '2026-11-30', total: 200 },
        { apartment: 'A-101', status: 'UNPAID', dueDate: '2026-11-01', total: 300 },
        { apartment: 'A-101', status: 'PROCESSING', dueDate: '2026-11-30', total: 150 },
        { apartment: 'B-201', status: 'OVERDUE', dueDate: '2026-10-01', total: 100 },
        { apartment: 'B-201', status: 'CANCELLED', dueDate: '2026-10-01', total: 900 },
      ],
      quanLy: { openRequests: 2 },
      homNay: { visitorsInside: 3, entriesToday: 4, exitsToday: 1 },
      suCo: [{ status: 'OPEN' }, { status: 'RESOLVED' }],
      canhBao: { soLuong: 5 },
    });

    expect(result.tongCanHo).toEqual({ giaTri: 3, that: true });
    expect(result.tongCuDan).toEqual({ giaTri: 2, that: true });
    expect(result.lapDay).toEqual({ OCCUPIED: 1, VACANT: 1, MAINTENANCE: 1 });
    expect(result.theoToa).toEqual([
      { toa: 'S1', tong: 2, OCCUPIED: 1, VACANT: 1, MAINTENANCE: 0 },
      { toa: 'S2', tong: 1, OCCUPIED: 0, VACANT: 0, MAINTENANCE: 1 },
    ]);
    expect(result.daThu).toEqual({ giaTri: 200, that: true });
    expect(result.chuaThu).toEqual({ giaTri: 550, that: true });
    expect(result.topNo).toEqual([
      { canHo: 'A-101', soTien: 450, soHoaDon: 2 },
      { canHo: 'B-201', soTien: 100, soHoaDon: 1 },
    ]);
    expect(result.yeuCauDangXuLy).toEqual({ giaTri: 2, that: true });
    expect(result.khachTrongChungCu).toEqual({ giaTri: 3, that: true });
    expect(result.luotVaoHomNay).toEqual({ giaTri: 4, that: true });
    expect(result.luotRaHomNay).toEqual({ giaTri: 1, that: true });
    expect(result.suCoDangMo).toEqual({ giaTri: 1, that: true });
    expect(result.canhBaoChuaXuLy).toEqual({ giaTri: 5, that: true });
  });

  it('keeps optional security panels empty when their API calls failed', () => {
    const result = tongHopSoLieu({
      canHo: [],
      cuDan: [],
      hoaDon: [],
      quanLy: { openRequests: 0 },
      homNay: { visitorsInside: 0, entriesToday: 0, exitsToday: 0 },
      suCo: null,
      canhBao: null,
    });

    expect(result.suCoDangMo).toBeNull();
    expect(result.canhBaoChuaXuLy).toBeNull();
    expect(result.topNo).toEqual([]);
  });
});
