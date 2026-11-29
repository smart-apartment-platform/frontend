import { apartmentsApi } from './apartments';
import { residentsApi } from './residents';
import { invoicesApi } from './invoices';
import { managerApi } from './manager';
import { accessApi } from './access';
import { alertsApi } from './alerts';
import { tongHopSoLieu, type SoLieuBangDieuKhien } from './dashboardLogic';

export { tongHopSoLieu } from './dashboardLogic';
export type {
  CanNo,
  ChiSo,
  DashboardSourceData,
  PhanBo,
  PhanBoTheoToa,
  SoLieuBangDieuKhien,
  TinhTrang,
} from './dashboardLogic';

/** Số an ninh là phần phụ: lỗi (403/404 khi backend chưa mở quyền) chỉ làm ô đó hiện "—". */
const hoacNull = <T,>(p: Promise<T>): Promise<T | null> => p.catch(() => null);

export async function napSoLieu(): Promise<SoLieuBangDieuKhien> {
  const [canHo, cuDan, hoaDon, quanLy, homNay, suCo, canhBao] = await Promise.all([
    apartmentsApi.list(),
    residentsApi.list(),
    invoicesApi.list(),
    managerApi.overview(),
    accessApi.today(),
    hoacNull(accessApi.incidents()),
    hoacNull(alertsApi.demMoi()),
  ]);

  return tongHopSoLieu({ canHo, cuDan, hoaDon, quanLy, homNay, suCo, canhBao });
}
