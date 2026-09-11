import { apiFetch } from './client';
import { tatCaTrang, type PageResponse } from './pageResponse';

/**
 * Nhãn tiếng Việt của mã quan hệ — MỘT chỗ duy nhất.
 *
 * Backend lưu mã (`SPOUSE`…) chứ không lưu chữ tiếng Việt, nên đổi nhãn hiển thị ở đây
 * không đụng gì tới dữ liệu. Trước đây quan hệ là chuỗi tiếng Việt có dấu lưu thẳng
 * xuống DB và "chủ hộ" được nhận ra bằng cách so khớp đúng chuỗi đó.
 */
export const QUAN_HE = {
  SPOUSE: 'Vợ / Chồng',
  CHILD: 'Con',
  PARENT: 'Bố / Mẹ',
  SIBLING: 'Anh / Chị / Em',
  GRANDPARENT: 'Ông / Bà',
  GRANDCHILD: 'Cháu',
  RELATIVE: 'Họ hàng',
  TENANT: 'Người thuê',
  OTHER: 'Khác',
} as const;

export type MaQuanHe = keyof typeof QUAN_HE;

/** Nguyên văn `HouseholdMemberDto` của residence-service. */
interface HouseholdMemberResponse {
  id: string | null;
  name: string;
  isHead: boolean;
  relation: MaQuanHe | null;
  dob: string;
  phone: string | null;
  job: string | null;
}

interface HouseholdApiResponse {
  id: string;
  apartment: string;
  headName: string;
  moveInDate: string;
  status: 'APPROVED' | 'PENDING' | 'MOVED_OUT';
  members: HouseholdMemberResponse[];
}

export interface HouseholdMember {
  id: string;
  name: string;
  /** Chủ hộ không có quan hệ — không ai có quan hệ với chính mình. */
  isHead: boolean;
  relation: MaQuanHe | null;
  dob: string;
  phone?: string;
  job?: string;
}

export interface Household {
  id: string;
  apartment: string;
  /** CHỈ ĐỌC: backend suy ra từ thành viên được đánh dấu chủ hộ, gửi lên cũng bị bỏ qua. */
  headName: string;
  moveInDate: string;
  status: 'APPROVED' | 'PENDING' | 'MOVED_OUT';
  members: HouseholdMember[];
}

export type HouseholdInput = Omit<Household, 'id' | 'headName'>;

function toHousehold(h: HouseholdApiResponse): Household {
  return {
    id: h.id,
    apartment: h.apartment,
    headName: h.headName,
    moveInDate: h.moveInDate,
    status: h.status,
    members: h.members.map((m, i) => ({
      id: m.id ?? `m-${i}`,
      name: m.name,
      isHead: m.isHead,
      relation: m.relation,
      dob: m.dob,
      phone: m.phone ?? undefined,
      job: m.job ?? undefined,
    })),
  };
}

function toPayload(input: Partial<HouseholdInput>) {
  return {
    ...(input.apartment !== undefined && { apartment: input.apartment }),
    ...(input.moveInDate !== undefined && { moveInDate: input.moveInDate }),
    ...(input.status !== undefined && { status: input.status }),
    ...(input.members !== undefined && {
      // `id` do frontend sinh ra cho hàng mới (m-new-…) nên không gửi lên.
      members: input.members.map(m => ({
        name: m.name,
        isHead: m.isHead,
        relation: m.isHead ? null : m.relation,
        dob: m.dob,
        phone: m.phone || null,
        job: m.job || null,
      })),
    }),
  };
}

export const householdsApi = {
  list: async (): Promise<Household[]> =>
    tatCaTrang<HouseholdApiResponse>((page, size) =>
      apiFetch<PageResponse<HouseholdApiResponse>>(`/residence/households?page=${page}&size=${size}`),
    ).then(ds => ds.map(toHousehold)),

  create: async (input: HouseholdInput): Promise<Household> =>
    toHousehold(await apiFetch<HouseholdApiResponse>('/residence/households', {
      method: 'POST',
      body: toPayload(input),
    })),

  update: async (id: string, input: Partial<HouseholdInput>): Promise<Household> =>
    toHousehold(await apiFetch<HouseholdApiResponse>(`/residence/households/${id}`, {
      method: 'PATCH',
      body: toPayload(input),
    })),

  remove: (id: string): Promise<void> =>
    apiFetch<void>(`/residence/households/${id}`, { method: 'DELETE' }),
};
