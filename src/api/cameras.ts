import { apiFetch } from './client';

export type CameraStatus = 'ONLINE' | 'OFFLINE' | 'MAINTENANCE';
export type CameraResolution = '720p' | '1080p' | '2K' | '4K';
/** KIOSK = webcam trình duyệt ở trang Quét mặt; RTSP = camera IP do ai-service tự đọc. */
export type CameraType = 'KIOSK' | 'RTSP';

export interface Camera {
  id: string;
  name: string;
  location: string;
  status: CameraStatus;
  ipAddress: string;
  resolution: CameraResolution;
  brand: string;
  type: CameraType;
  /** Luôn đã che mật khẩu (`rtsp://user:***@ip...`). Gửi lại nguyên chuỗi có `***` = giữ mật khẩu cũ. */
  rtspUrl: string | null;
  gate: string;
  direction: 'IN' | 'OUT';
  doorId: string | null;
  /** Do ai-service báo khi đọc được khung hình (chỉ có ý nghĩa với RTSP). */
  trucTuyen: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CameraInput = Omit<Camera, 'id' | 'createdAt' | 'updatedAt' | 'trucTuyen'>;

interface CameraResponse extends Omit<Camera, 'resolution' | 'type'> {
  resolution: string;
  type: string | null;
}

function normalizeResolution(value: string): CameraResolution {
  const normalized = value.toLowerCase();
  if (normalized === '720p' || normalized === '1080p') return normalized;
  if (normalized === '2k') return '2K';
  if (normalized === '4k') return '4K';
  return '1080p';
}

function toCamera(value: CameraResponse): Camera {
  return { ...value, resolution: normalizeResolution(value.resolution), type: value.type === 'RTSP' ? 'RTSP' : 'KIOSK' };
}

export const camerasApi = {
  list: async () => (await apiFetch<CameraResponse[]>('/access/security/cameras')).map(toCamera),
  create: async (input: CameraInput) => toCamera(await apiFetch<CameraResponse>('/access/security/cameras', { method: 'POST', body: input })),
  update: async (id: string, input: CameraInput) => toCamera(await apiFetch<CameraResponse>(`/access/security/cameras/${id}`, { method: 'PATCH', body: input })),
  remove: (id: string) => apiFetch<void>(`/access/security/cameras/${id}`, { method: 'DELETE' }),
};
