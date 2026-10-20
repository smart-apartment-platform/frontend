import { apiFetch } from './client';

const P = '/access/security/patrol/admin';

/** Nguyên văn `PatrolDto.KhuVucResponse` của access-service. */
export interface KhuVuc {
  id: string;
  ten: string;
  moTa: string | null;
  dangDung: boolean;
  /** Số điểm kiểm tra ĐANG DÙNG của khu vực. */
  soDiem: number;
}

export interface DiemKiemTra {
  id: string;
  khuVucId: string;
  ten: string;
  huongDan: string | null;
  thuTu: number;
  dangDung: boolean;
}

export interface CaTruc {
  id: string;
  ten: string;
  /** `HH:mm:ss` */
  gioBatDau: string;
  gioKetThuc: string;
  /** Kết thúc trước giờ bắt đầu — kéo sang ngày hôm sau. */
  quaDem: boolean;
  dangDung: boolean;
}

export interface PhanCong {
  id: string;
  /** `YYYY-MM-DD` — ngày BẮT ĐẦU ca. */
  ngay: string;
  caTrucId: string;
  caTrucTen: string;
  khuVucId: string;
  khuVucTen: string;
  baoVeId: string;
  baoVeTen: string;
}

export interface KhuVucInput { ten: string; moTa: string | null; dangDung?: boolean }
export interface DiemInput { ten: string; huongDan: string | null; thuTu: number; dangDung?: boolean }
export interface CaTrucInput { ten: string; gioBatDau: string; gioKetThuc: string; dangDung?: boolean }
export interface PhanCongInput { ngay: string; caTrucId: string; khuVucId: string; baoVeId: string; baoVeTen: string }

export const patrolAdminApi = {
  zones: () => apiFetch<KhuVuc[]>(`${P}/zones`),
  createZone: (i: KhuVucInput) => apiFetch<KhuVuc>(`${P}/zones`, { method: 'POST', body: i }),
  updateZone: (id: string, i: KhuVucInput) => apiFetch<KhuVuc>(`${P}/zones/${id}`, { method: 'PUT', body: i }),
  disableZone: (id: string) => apiFetch<void>(`${P}/zones/${id}`, { method: 'DELETE' }),

  checkpoints: (zoneId: string) => apiFetch<DiemKiemTra[]>(`${P}/zones/${zoneId}/checkpoints`),
  createCheckpoint: (zoneId: string, i: DiemInput) =>
    apiFetch<DiemKiemTra>(`${P}/zones/${zoneId}/checkpoints`, { method: 'POST', body: i }),
  updateCheckpoint: (id: string, i: DiemInput) =>
    apiFetch<DiemKiemTra>(`${P}/checkpoints/${id}`, { method: 'PUT', body: i }),
  disableCheckpoint: (id: string) => apiFetch<void>(`${P}/checkpoints/${id}`, { method: 'DELETE' }),

  shifts: () => apiFetch<CaTruc[]>(`${P}/shifts`),
  createShift: (i: CaTrucInput) => apiFetch<CaTruc>(`${P}/shifts`, { method: 'POST', body: i }),
  updateShift: (id: string, i: CaTrucInput) => apiFetch<CaTruc>(`${P}/shifts/${id}`, { method: 'PUT', body: i }),
  disableShift: (id: string) => apiFetch<void>(`${P}/shifts/${id}`, { method: 'DELETE' }),

  assignments: (from: string, to: string) =>
    apiFetch<PhanCong[]>(`${P}/assignments?from=${from}&to=${to}`),
  assign: (i: PhanCongInput) => apiFetch<PhanCong>(`${P}/assignments`, { method: 'POST', body: i }),
  unassign: (id: string) => apiFetch<void>(`${P}/assignments/${id}`, { method: 'DELETE' }),
};
