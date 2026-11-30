import type { Apartment } from './apartments';
import type { Resident } from './residents';
import type { Invoice } from './invoices';
import type { ManagerOverview } from './manager';
import type { SecurityIncident, TodayOverview } from './access';
import { ngayDiaPhuong } from '../utils/ngay';

export interface ChiSo { giaTri: number; that: boolean }
export type TinhTrang = 'OCCUPIED' | 'VACANT' | 'MAINTENANCE';
export interface PhanBo { OCCUPIED: number; VACANT: number; MAINTENANCE: number }
export interface PhanBoTheoToa extends PhanBo { toa: string; tong: number }
export interface CanNo { canHo: string; soTien: number; soHoaDon: number }

export interface SoLieuBangDieuKhien {
  topNo: CanNo[];
  lapDay: PhanBo;
  theoToa: PhanBoTheoToa[];
  tongCanHo: ChiSo;
  tongCuDan: ChiSo;
  daThu: ChiSo;
  chuaThu: ChiSo;
  yeuCauDangXuLy: ChiSo;
  khachTrongChungCu: ChiSo;
  luotVaoHomNay: ChiSo;
  luotRaHomNay: ChiSo;
  suCoDangMo: ChiSo | null;
  canhBaoChuaXuLy: ChiSo | null;
}

const todayISO = () => ngayDiaPhuong();
const conNo = (status: string, dueDate: string) =>
  status === 'UNPAID' || status === 'PROCESSING' || status === 'OVERDUE'
  || (status === 'UNPAID' && dueDate < todayISO());

export interface DashboardSourceData {
  canHo: Pick<Apartment, 'block' | 'status'>[];
  cuDan: Pick<Resident, 'id'>[];
  hoaDon: Pick<Invoice, 'status' | 'dueDate' | 'apartment' | 'total'>[];
  quanLy: Pick<ManagerOverview, 'openRequests'>;
  homNay: Pick<TodayOverview, 'visitorsInside' | 'entriesToday' | 'exitsToday'>;
  suCo: Pick<SecurityIncident, 'status'>[] | null;
  canhBao: { soLuong: number } | null;
}

/** Tổng hợp dữ liệu đã đọc từ các service; không tự sinh số liệu thay thế. */
export function tongHopSoLieu({ canHo, cuDan, hoaDon, quanLy, homNay, suCo, canhBao }: DashboardSourceData): SoLieuBangDieuKhien {
  const daThu = hoaDon.filter(i => i.status === 'PAID').reduce((s, i) => s + i.total, 0);
  const chuaThu = hoaDon.filter(i => conNo(i.status, i.dueDate)).reduce((s, i) => s + i.total, 0);

  const dem = (ds: { status: string }[]): PhanBo => ({
    OCCUPIED: ds.filter(a => a.status === 'OCCUPIED').length,
    VACANT: ds.filter(a => a.status === 'VACANT').length,
    MAINTENANCE: ds.filter(a => a.status === 'MAINTENANCE').length,
  });
  const theoToa = [...new Set(canHo.map(a => a.block))].sort().map(toa => {
    const ds = canHo.filter(a => a.block === toa);
    return { toa, tong: ds.length, ...dem(ds) };
  });
  const goNo = new Map<string, CanNo>();
  for (const i of hoaDon.filter(x => conNo(x.status, x.dueDate))) {
    const cu = goNo.get(i.apartment) ?? { canHo: i.apartment, soTien: 0, soHoaDon: 0 };
    goNo.set(i.apartment, { ...cu, soTien: cu.soTien + i.total, soHoaDon: cu.soHoaDon + 1 });
  }

  return {
    topNo: [...goNo.values()].sort((a, b) => b.soTien - a.soTien),
    lapDay: dem(canHo),
    theoToa,
    tongCanHo: { giaTri: canHo.length, that: true },
    tongCuDan: { giaTri: cuDan.length, that: true },
    daThu: { giaTri: daThu, that: true },
    chuaThu: { giaTri: chuaThu, that: true },
    yeuCauDangXuLy: { giaTri: quanLy.openRequests, that: true },
    khachTrongChungCu: { giaTri: homNay.visitorsInside, that: true },
    luotVaoHomNay: { giaTri: homNay.entriesToday, that: true },
    luotRaHomNay: { giaTri: homNay.exitsToday, that: true },
    suCoDangMo: suCo && {
      giaTri: suCo.filter(i => i.status === 'OPEN' || i.status === 'INVESTIGATING').length, that: true,
    },
    canhBaoChuaXuLy: canhBao && { giaTri: canhBao.soLuong, that: true },
  };
}
