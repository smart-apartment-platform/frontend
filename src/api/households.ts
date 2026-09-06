import { residentsApi, type Resident } from './residents';
import { apartmentsApi, type Apartment } from './apartments';

/** Một nhóm cư dân sống trong cùng một căn hộ — không có bảng riêng ở backend,
 *  được tổng hợp từ danh sách Resident theo apartmentCode. */
export interface HouseholdGroup {
  apartmentCode: string;
  block: string;
  apartment: Apartment | undefined;
  residents: Resident[];
  headName: string;
  memberCount: number;
}

export const householdsApi = {
  /** Lấy toàn bộ Resident rồi gom nhóm theo apartmentCode. */
  listGroups: async (): Promise<HouseholdGroup[]> => {
    const [residents, apartments] = await Promise.all([
      residentsApi.list(),
      apartmentsApi.list(),
    ]);

    const aptMap = new Map(apartments.map(a => [a.number, a]));
    const groups = new Map<string, Resident[]>();

    for (const r of residents) {
      if (!groups.has(r.apartment)) groups.set(r.apartment, []);
      groups.get(r.apartment)!.push(r);
    }

    return Array.from(groups.entries())
      .map(([code, rs]) => {
        // Ưu tiên tìm chủ hộ (joinDate sớm nhất)
        const sorted = [...rs].sort(
          (a, b) => new Date(a.joinDate).getTime() - new Date(b.joinDate).getTime(),
        );
        const head = sorted[0];
        return {
          apartmentCode: code,
          block: head?.block ?? '',
          apartment: aptMap.get(code),
          residents: rs,
          headName: head?.name ?? '',
          memberCount: rs.length,
        };
      })
      .sort((a, b) => a.apartmentCode.localeCompare(b.apartmentCode));
  },
};
