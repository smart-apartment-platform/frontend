import { apiFetch } from '../api/client';
import { tatCaTrang, type Trang } from '../api/trang';

export interface Camera {
  id: string;
  name: string;      // "Cam Sảnh Chính 01"
  location: string;  // "Sảnh tòa A", "Hành lang tầng 2", "Hầm B1"
  status: 'ONLINE' | 'OFFLINE' | 'MAINTENANCE';
  ipAddress: string;
  resolution: string;// "1080p", "4K"
  brand: string;     // "Hikvision", "Dahua"
}

export interface HouseholdMember {
  id: string;
  name: string;
  relation: string; // "Chủ hộ", "Vợ", "Con", "Bố/Mẹ"
  dob: string;
  phone?: string;
  job?: string;
}

export interface Household {
  id: string;
  apartment: string;
  headName: string;
  moveInDate: string;
  status: 'APPROVED' | 'PENDING' | 'MOVED_OUT';
  members: HouseholdMember[];
}

let cameras: Camera[] = [
  { id: 'cam-1', name: 'Cam Sảnh Chính 01', location: 'Sảnh Tòa A', status: 'ONLINE', ipAddress: '192.168.1.101', resolution: '4K', brand: 'Hikvision' },
  { id: 'cam-2', name: 'Cam Sảnh Lễ Tân', location: 'Sảnh Tòa A', status: 'ONLINE', ipAddress: '192.168.1.102', resolution: '1080p', brand: 'Dahua' },
  { id: 'cam-3', name: 'Cam Hành Lang T1', location: 'Tầng 1 Tòa A', status: 'OFFLINE', ipAddress: '192.168.1.103', resolution: '1080p', brand: 'Hikvision' },
  { id: 'cam-4', name: 'Cam Hầm Gửi Xe B1', location: 'Hầm B1', status: 'ONLINE', ipAddress: '192.168.1.104', resolution: '4K', brand: 'KBVision' },
  { id: 'cam-5', name: 'Cam Thang Máy 1', location: 'Thang Máy Tòa A', status: 'MAINTENANCE', ipAddress: '192.168.1.105', resolution: '1080p', brand: 'Hikvision' },
  { id: 'cam-6', name: 'Cam Sân Chơi Chung', location: 'Khu Nội Khu', status: 'ONLINE', ipAddress: '192.168.1.106', resolution: '1080p', brand: 'Dahua' },
];

// Hàm delay để mô phỏng mạng
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const api = {
  // --- Camera API ---
  getCameras: async (): Promise<Camera[]> => {
    await delay(500);
    return [...cameras];
  },
  createCamera: async (data: Omit<Camera, 'id'>): Promise<Camera> => {
    await delay(600);
    const cam: Camera = { ...data, id: `cam-${Date.now()}` };
    cameras = [cam, ...cameras];
    return cam;
  },
  updateCamera: async (id: string, data: Partial<Omit<Camera, 'id'>>): Promise<Camera> => {
    await delay(500);
    const i = cameras.findIndex(x => x.id === id);
    if (i === -1) throw new Error('Not found');
    cameras[i] = { ...cameras[i], ...data };
    return { ...cameras[i] };
  },
  deleteCamera: async (id: string): Promise<void> => {
    await delay(400);
    cameras = cameras.filter(x => x.id !== id);
  },

  // --- Household API ---
  getHouseholds: async (): Promise<Household[]> => {
    return tatCaTrang<Household>((page, size) => 
      apiFetch<Trang<Household>>(`/residence/households?page=${page}&size=${size}`)
    );
  },
  createHousehold: async (data: Omit<Household, 'id'>): Promise<Household> => {
    return apiFetch<Household>('/residence/households', {
      method: 'POST',
      body: data
    });
  },
  updateHousehold: async (id: string, data: Partial<Omit<Household, 'id'>>): Promise<Household> => {
    return apiFetch<Household>(`/residence/households/${id}`, {
      method: 'PATCH',
      body: data
    });
  },
  deleteHousehold: async (id: string): Promise<void> => {
    return apiFetch<void>(`/residence/households/${id}`, { method: 'DELETE' });
  },
};

