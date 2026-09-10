import { apartmentsApi } from './apartments';
import { residentsApi } from './residents';
import { invoicesApi } from './invoices';
import { soLieuGia } from '../mocks/api';

/**
 * Số liệu cho bảng điều khiển.
 *
 * Mỗi chỉ số mang theo `that: boolean` — nguồn gốc của con số là một thuộc tính của
 * DỮ LIỆU, không phải thứ giao diện phải tự nhớ. Nhờ vậy không thể lỡ hiển thị một
 * số giả mà quên đánh dấu.
 */
export interface ChiSo {
  giaTri: number;
  that: boolean;
}

export interface SoLieuBangDieuKhien {
  tongCanHo: ChiSo;
  tongCuDan: ChiSo;
  daThu: ChiSo;              // nghìn đồng
  chuaThu: ChiSo;            // nghìn đồng
  yeuCauDangXuLy: ChiSo;
  khachTrongChungCu: ChiSo;
  luotVaoHomNay: ChiSo;
  luotRaHomNay: ChiSo;
}

const todayISO = () => new Date().toISOString().slice(0, 10);

/**
 * "Chưa thu" gồm cả PROCESSING và OVERDUE, và suy ra quá hạn từ `dueDate` — giống hệt
 * cách `BillingManagementPage` tính. Hai màn hình mà đếm khác nhau thì một trong hai sai,
 * và không ai biết là cái nào.
 */
const conNo = (status: string, dueDate: string) =>
  status === 'UNPAID' || status === 'PROCESSING' || status === 'OVERDUE'
  || (status === 'UNPAID' && dueDate < todayISO());

export async function napSoLieu(): Promise<SoLieuBangDieuKhien> {
  const [canHo, cuDan, hoaDon, gia] = await Promise.all([
    apartmentsApi.list(),
    residentsApi.list(),
    invoicesApi.list(),
    soLieuGia(),
  ]);

  const daThu = hoaDon.filter(i => i.status === 'PAID').reduce((s, i) => s + i.total, 0);
  const chuaThu = hoaDon.filter(i => conNo(i.status, i.dueDate)).reduce((s, i) => s + i.total, 0);

  return {
    tongCanHo: { giaTri: canHo.length, that: true },
    tongCuDan: { giaTri: cuDan.length, that: true },
    daThu: { giaTri: daThu, that: true },
    chuaThu: { giaTri: chuaThu, that: true },
    yeuCauDangXuLy: { giaTri: gia.yeuCauDangXuLy, that: false },
    khachTrongChungCu: { giaTri: gia.khachTrongChungCu, that: false },
    luotVaoHomNay: { giaTri: gia.luotVaoHomNay, that: false },
    luotRaHomNay: { giaTri: gia.luotRaHomNay, that: false },
  };
}
