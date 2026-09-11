export interface Vehicle {
  id: string;
  licensePlate: string; // "29A-123.45"
  type: 'CAR' | 'MOTORBIKE' | 'BICYCLE';
  brand: string;        // "Honda", "Toyota"
  color: string;
  ownerName: string;
  apartment: string;
  status: 'REGISTERED' | 'EXPIRED' | 'PENDING';
  registerDate: string;
}

export interface Camera {
  id: string;
  name: string;      // "Cam Sảnh Chính 01"
  location: string;  // "Sảnh tòa A", "Hành lang tầng 2", "Hầm B1"
  status: 'ONLINE' | 'OFFLINE' | 'MAINTENANCE';
  ipAddress: string;
  resolution: string;// "1080p", "4K"
  brand: string;     // "Hikvision", "Dahua"
}



let vehicles: Vehicle[] = [
  { id: 'veh-1', licensePlate: '29A-123.45', type: 'CAR', brand: 'Toyota', color: 'Trắng', ownerName: 'Nguyễn Thị Hoa', apartment: 'A-101', status: 'REGISTERED', registerDate: '2023-01-15' },
  { id: 'veh-2', licensePlate: '29B1-987.65', type: 'MOTORBIKE', brand: 'Honda', color: 'Đỏ', ownerName: 'Trần Văn Bình', apartment: 'A-201', status: 'REGISTERED', registerDate: '2023-02-20' },
  { id: 'veh-3', licensePlate: '30E-456.78', type: 'CAR', brand: 'Mazda', color: 'Xanh', ownerName: 'Lê Thị Mai', apartment: 'A-301', status: 'EXPIRED', registerDate: '2022-05-10' },
  { id: 'veh-4', licensePlate: '29C2-111.22', type: 'MOTORBIKE', brand: 'Yamaha', color: 'Đen', ownerName: 'Võ Thị Lan', apartment: 'B-101', status: 'REGISTERED', registerDate: '2023-06-05' },
  { id: 'veh-5', licensePlate: 'BMX-001', type: 'BICYCLE', brand: 'Giant', color: 'Vàng', ownerName: 'Đặng Minh Tuấn', apartment: 'B-201', status: 'REGISTERED', registerDate: '2023-07-12' },
  { id: 'veh-6', licensePlate: '30F-999.99', type: 'CAR', brand: 'Mercedes', color: 'Đen', ownerName: 'Hoàng Thị Thu', apartment: 'C-101', status: 'PENDING', registerDate: '2023-10-01' },
];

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
  // --- Vehicle API ---
  getVehicles: async (): Promise<Vehicle[]> => {
    await delay(500);
    return [...vehicles];
  },
  createVehicle: async (data: Omit<Vehicle, 'id'>): Promise<Vehicle> => {
    await delay(600);
    const v: Vehicle = { ...data, id: `veh-${Date.now()}` };
    vehicles = [v, ...vehicles];
    return v;
  },
  updateVehicle: async (id: string, data: Partial<Omit<Vehicle, 'id'>>): Promise<Vehicle> => {
    await delay(500);
    const i = vehicles.findIndex(v => v.id === id);
    if (i === -1) throw new Error('Not found');
    vehicles[i] = { ...vehicles[i], ...data };
    return { ...vehicles[i] };
  },
  deleteVehicle: async (id: string): Promise<void> => {
    await delay(400);
    vehicles = vehicles.filter(v => v.id !== id);
  },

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
};


/* ─────────────────────────────────────────────────────────────────────────────
 * Số liệu GIẢ cho bảng điều khiển.
 *
 * Ba nhóm dưới đây chưa có backend nào đứng sau:
 *  - "Yêu cầu đang xử lý": chưa có feature nào trong toàn bộ hệ thống.
 *  - "Khách trong chung cư" và "Ra/vào": access-service hiện chỉ có đúng một file
 *    (AccessServiceApplication.java) — không controller, không entity, không bảng
 *    nghiệp vụ nào ngoài `outbox`.
 *
 * Giữ ở đây thay vì rải số trong trang, để lúc backend có thật thì chỉ phải xóa
 * một chỗ. Trang điều khiển đánh dấu rõ những ô này là dữ liệu giả.
 * ────────────────────────────────────────────────────────────────────────────*/
export interface SoLieuGia {
  yeuCauDangXuLy: number;
  khachTrongChungCu: number;
  luotVaoHomNay: number;
  luotRaHomNay: number;
}

export const soLieuGia = async (): Promise<SoLieuGia> => {
  await delay(250);
  return { yeuCauDangXuLy: 7, khachTrongChungCu: 12, luotVaoHomNay: 143, luotRaHomNay: 128 };
};

// --- Bảng điều khiển của CƯ DÂN ----------------------------------------------
// Hai mục dưới đây chưa có backend nào: chưa có dịch vụ thông báo, và tính năng
// tiếp nhận yêu cầu cũng chưa tồn tại (access-service vẫn rỗng). Giữ ở đây để màn
// hình có hình hài, nhưng mọi chỗ dùng đều phải đánh dấu là dữ liệu giả.

export type LoaiThongBao = 'BAO_TRI' | 'PHI' | 'CHUNG';

export interface ThongBaoGia {
  id: string;
  tieuDe: string;
  noiDung: string;
  loai: LoaiThongBao;
  ngay: string;      // ISO
  daDoc: boolean;
}

export type TrangThaiYeuCau = 'CHO_DUYET' | 'DANG_XU_LY';

export interface YeuCauGia {
  id: string;
  tieuDe: string;
  trangThai: TrangThaiYeuCau;
  ngayGui: string;   // ISO
}

export const thongBaoGia = async (): Promise<ThongBaoGia[]> => {
  await delay(200);
  return [
    { id: 'tb-1', tieuDe: 'Bảo trì thang máy tòa A1', loai: 'BAO_TRI', ngay: '2026-09-11T08:00:00Z', daDoc: false,
      noiDung: 'Thang máy số 2 tạm ngừng từ 9h đến 15h ngày 13/09 để bảo dưỡng định kỳ.' },
    { id: 'tb-2', tieuDe: 'Nhắc nộp phí quản lý tháng 09', loai: 'PHI', ngay: '2026-09-09T02:30:00Z', daDoc: false,
      noiDung: 'Hạn nộp phí quản lý kỳ 2026-09 là ngày 20/09. Sau hạn sẽ tính phí chậm nộp.' },
    { id: 'tb-3', tieuDe: 'Tạm ngừng cấp nước khu B2', loai: 'CHUNG', ngay: '2026-09-06T11:15:00Z', daDoc: true,
      noiDung: 'Súc rửa bể ngầm ngày 08/09, nước được cấp lại trước 18h cùng ngày.' },
  ];
};

export const yeuCauGia = async (): Promise<YeuCauGia[]> => {
  await delay(200);
  return [
    { id: 'yc-1', tieuDe: 'Sửa vòi nước bồn rửa bếp', trangThai: 'DANG_XU_LY', ngayGui: '2026-09-10T03:20:00Z' },
    { id: 'yc-2', tieuDe: 'Đăng ký thẻ xe máy cho người thân', trangThai: 'CHO_DUYET', ngayGui: '2026-09-08T07:45:00Z' },
  ];
};
