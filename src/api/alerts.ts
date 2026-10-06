import { apiFetch } from './client';

export type AlertType = 'NGUOI_LA' | 'XE_CHUA_DANG_KY' | 'KHONG_DU_QUYEN';
export type AlertStatus = 'MOI' | 'DA_XU_LY' | 'DA_CHUYEN_SU_CO';

/** Cảnh báo do máy sinh ở cổng (access-service, spec 2026-10-06). */
export interface SecurityAlert {
  id: string;
  loai: AlertType;
  mucDo: 'CAO' | 'TRUNG_BINH';
  dinhDanh: string;
  tenDoiTuong: string | null;
  canHo: string | null;
  cong: string | null;
  moTa: string;
  accessEventId: string;
  soLan: number;
  lanDau: string;
  lanCuoi: string;
  trangThai: AlertStatus;
  incidentId: string | null;
  xuLyLuc: string | null;
  ghiChu: string | null;
}

export const ALERT_LABEL: Record<AlertType, string> = {
  NGUOI_LA: 'Người lạ',
  XE_CHUA_DANG_KY: 'Xe chưa đăng ký',
  KHONG_DU_QUYEN: 'Không đủ quyền',
};

const ghiChuBody = (ghiChu: string) => ({ ghiChu: ghiChu.trim() || null });

export const alertsApi = {
  list: (trangThai: AlertStatus = 'MOI') =>
    apiFetch<SecurityAlert[]>(`/access/security/alerts?trangThai=${trangThai}`),
  demMoi: () => apiFetch<{ soLuong: number }>('/access/security/alerts/dem-moi'),
  xuLy: (id: string, ghiChu: string) =>
    apiFetch<SecurityAlert>(`/access/security/alerts/${id}/xu-ly`, { method: 'PATCH', body: ghiChuBody(ghiChu) }),
  chuyenSuCo: (id: string, ghiChu: string) =>
    apiFetch<SecurityAlert>(`/access/security/alerts/${id}/chuyen-su-co`, { method: 'POST', body: ghiChuBody(ghiChu) }),
};
