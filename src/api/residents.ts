import { apiFetch } from './client';
import { tatCaTrang, type Trang } from './trang';

/** Nguyên văn `ResidentResponse` của residence-service. */
interface ResidentResponse {
  id: string;
  fullName: string;
  block: string;
  apartmentCode: string;
  phone: string | null;
  email: string | null;
  idCard: string;
  gender: 'MALE' | 'FEMALE';
  status: 'ACTIVE' | 'MOVED_OUT';
  joinDate: string;
  avatarUrl: string | null;
}

/**
 * Dạng cư dân màn hình danh bạ đang dùng.
 *
 * Tên trường khác backend ở ba chỗ (`name`/`fullName`, `apartment`/`apartmentCode`,
 * `avatar`/`avatarUrl`) — giữ tên cũ để không phải sửa toàn bộ giao diện, việc đổi tên
 * gói gọn trong file này.
 */
export interface Resident {
  id: string;
  name: string;
  block: string;
  apartment: string;
  phone: string;
  email: string;
  idCard: string;
  gender: 'MALE' | 'FEMALE';
  status: 'ACTIVE' | 'MOVED_OUT';
  joinDate: string;
  avatar: string;
}

function toResident(r: ResidentResponse): Resident {
  return {
    id: r.id,
    name: r.fullName,
    block: r.block,
    apartment: r.apartmentCode,
    phone: r.phone ?? '',
    email: r.email ?? '',
    idCard: r.idCard,
    gender: r.gender,
    status: r.status,
    joinDate: r.joinDate,
    avatar: r.avatarUrl ?? '',
  };
}

export type ResidentInput = Omit<Resident, 'id'>;

/** Chuỗi rỗng bỏ hẳn khỏi payload: backend đánh @Email/@Pattern, gửi "" sẽ trượt validate. */
function toPayload(input: Partial<ResidentInput>) {
  const rong = (v?: string) => (v && v.trim() ? v.trim() : undefined);
  return {
    ...(input.name !== undefined && { fullName: input.name }),
    ...(input.block !== undefined && { block: input.block }),
    ...(input.apartment !== undefined && { apartmentCode: input.apartment }),
    ...(input.phone !== undefined && { phone: rong(input.phone) }),
    ...(input.email !== undefined && { email: rong(input.email) }),
    ...(input.gender !== undefined && { gender: input.gender }),
    ...(input.status !== undefined && { status: input.status }),
    ...(input.joinDate !== undefined && { joinDate: input.joinDate }),
    ...(input.avatar !== undefined && { avatarUrl: rong(input.avatar) }),
  };
}

export const residentsApi = {
  list: async (): Promise<Resident[]> =>
    tatCaTrang<ResidentResponse>((page, size) =>
      apiFetch<Trang<ResidentResponse>>(`/residence/residents?page=${page}&size=${size}`),
    ).then(ds => ds.map(toResident)),

  create: async (input: ResidentInput): Promise<Resident> =>
    toResident(
      await apiFetch<ResidentResponse>('/residence/residents', {
        method: 'POST',
        // CCCD chỉ gửi lúc tạo — backend không cho đổi, vì đổi CCCD nghĩa là một người khác.
        body: { ...toPayload(input), idCard: input.idCard },
      }),
    ),

  update: async (id: string, input: Partial<ResidentInput>): Promise<Resident> =>
    toResident(
      await apiFetch<ResidentResponse>(`/residence/residents/${id}`, {
        method: 'PATCH',
        body: toPayload(input),
      }),
    ),

  remove: (id: string): Promise<void> =>
    apiFetch<void>(`/residence/residents/${id}`, { method: 'DELETE' }),
};
