import { apiFetch } from './client';
import type { Door } from './doors';

/** KIOSK = webcam trình duyệt ở trang Quét mặt; RTSP = camera IP do ai-service tự đọc. */
export type GateCameraType = 'KIOSK' | 'RTSP';
export type GateDirection = 'IN' | 'OUT';

/** Nguyên văn `GateCameraResponse` (plan 2026-10-19 cổng ra vào, Contract REST). */
export interface GateCamera {
  id: string;
  ten: string;
  loai: GateCameraType;
  /** Đã che mật khẩu (`rtsp://user:***@ip...`); null với KIOSK. Gửi lại nguyên chuỗi có `***` = giữ mật khẩu cũ. */
  rtspUrl: string | null;
  direction: GateDirection;
  /** Do ai-service báo khi đọc được khung hình — chỉ có nghĩa với RTSP. */
  trucTuyen: boolean;
  khungCuoiLuc: string | null;
}

/** Nguyên văn `GateResponse`. `ma` sinh từ tên lúc tạo, không đổi — là giá trị `gate` ghi vào nhật ký. */
export interface Gate {
  id: string;
  ten: string;
  ma: string;
  door: Door | null;
  cameras: GateCamera[];
}

export interface GateCameraInput {
  /** Có id = cập nhật camera cũ; không có = tạo mới. Camera cũ không gửi lại sẽ bị xóa. */
  id?: string;
  ten: string;
  loai: GateCameraType;
  rtspUrl?: string | null;
  direction: GateDirection;
}

export interface GateInput {
  ten: string;
  doorId: string | null;
  cameras: GateCameraInput[];
}

export const gatesApi = {
  list: () => apiFetch<Gate[]>('/access/security/gates'),
  create: (input: GateInput) => apiFetch<Gate>('/access/security/gates', { method: 'POST', body: input }),
  /** Thay toàn bộ cổng, kể cả danh sách camera. */
  update: (id: string, input: GateInput) => apiFetch<Gate>(`/access/security/gates/${id}`, { method: 'PUT', body: input }),
  remove: (id: string) => apiFetch<void>(`/access/security/gates/${id}`, { method: 'DELETE' }),
};
