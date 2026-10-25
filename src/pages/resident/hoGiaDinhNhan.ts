import type { ThanhVienHo } from '../../api/hoGiaDinh';

export const NHAN_QUAN_HE: Record<string, string> = {
  SPOUSE: 'Vợ/chồng', CHILD: 'Con', PARENT: 'Bố/mẹ', SIBLING: 'Anh/chị/em', GRANDPARENT: 'Ông/bà',
  GRANDCHILD: 'Cháu', RELATIVE: 'Họ hàng', TENANT: 'Người thuê', OTHER: 'Khác',
};

export function loi(err: unknown, macDinh: string) { return err instanceof Error ? err.message : macDinh; }
export function ngay(v: string) { return new Date(`${v}T00:00:00`).toLocaleDateString('vi-VN'); }
export function quanHe(m: ThanhVienHo) { return m.isHead ? 'Chủ hộ' : NHAN_QUAN_HE[m.relation ?? ''] ?? m.relation ?? '—'; }
