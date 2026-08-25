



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

export interface Invoice {
  id: string;
  apartment: string;
  residentName: string;
  month: string; // "10/2023"
  items: { name: string; amount: number }[];
  total: number;
  status: 'UNPAID' | 'PAID' | 'OVERDUE';
  dueDate: string;
  paidDate?: string;
  note?: string;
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





let vehicles: Vehicle[] = [
  { id: 'veh-1', licensePlate: '29A-123.45', type: 'CAR', brand: 'Toyota', color: 'Trắng', ownerName: 'Nguyễn Thị Hoa', apartment: 'A-101', status: 'REGISTERED', registerDate: '2023-01-15' },
  { id: 'veh-2', licensePlate: '29B1-987.65', type: 'MOTORBIKE', brand: 'Honda', color: 'Đỏ', ownerName: 'Trần Văn Bình', apartment: 'A-201', status: 'REGISTERED', registerDate: '2023-02-20' },
  { id: 'veh-3', licensePlate: '30E-456.78', type: 'CAR', brand: 'Mazda', color: 'Xanh', ownerName: 'Lê Thị Mai', apartment: 'A-301', status: 'EXPIRED', registerDate: '2022-05-10' },
  { id: 'veh-4', licensePlate: '29C2-111.22', type: 'MOTORBIKE', brand: 'Yamaha', color: 'Đen', ownerName: 'Võ Thị Lan', apartment: 'B-101', status: 'REGISTERED', registerDate: '2023-06-05' },
  { id: 'veh-5', licensePlate: 'BMX-001', type: 'BICYCLE', brand: 'Giant', color: 'Vàng', ownerName: 'Đặng Minh Tuấn', apartment: 'B-201', status: 'REGISTERED', registerDate: '2023-07-12' },
  { id: 'veh-6', licensePlate: '30F-999.99', type: 'CAR', brand: 'Mercedes', color: 'Đen', ownerName: 'Hoàng Thị Thu', apartment: 'C-101', status: 'PENDING', registerDate: '2023-10-01' },
];

let invoices: Invoice[] = [
  { id: 'inv-1', apartment: 'A-101', residentName: 'Nguyễn Thị Hoa', month: '10/2023', items: [{ name: 'Phí quản lý', amount: 800 }, { name: 'Phí gửi xe', amount: 120 }, { name: 'Phí nước', amount: 150 }], total: 1070, status: 'PAID', dueDate: '2023-10-15', paidDate: '2023-10-10' },
  { id: 'inv-2', apartment: 'A-201', residentName: 'Trần Văn Bình', month: '10/2023', items: [{ name: 'Phí quản lý', amount: 950 }, { name: 'Phí khác', amount: 1200 }, { name: 'Phí gửi xe', amount: 120 }], total: 2270, status: 'UNPAID', dueDate: '2023-10-15' },
  { id: 'inv-3', apartment: 'B-101', residentName: 'Võ Thị Lan', month: '10/2023', items: [{ name: 'Phí quản lý', amount: 850 }, { name: 'Phí nước', amount: 200 }], total: 1050, status: 'OVERDUE', dueDate: '2023-10-05' },
  { id: 'inv-4', apartment: 'C-101', residentName: 'Hoàng Thị Thu', month: '10/2023', items: [{ name: 'Phí quản lý', amount: 1500 }, { name: 'Phí gửi xe', amount: 1200 }], total: 2700, status: 'UNPAID', dueDate: '2023-10-20', note: 'Chủ nhà đi công tác' },
];

let cameras: Camera[] = [
  { id: 'cam-1', name: 'Cam Sảnh Chính 01', location: 'Sảnh Tòa A', status: 'ONLINE', ipAddress: '192.168.1.101', resolution: '4K', brand: 'Hikvision' },
  { id: 'cam-2', name: 'Cam Sảnh Lễ Tân', location: 'Sảnh Tòa A', status: 'ONLINE', ipAddress: '192.168.1.102', resolution: '1080p', brand: 'Dahua' },
  { id: 'cam-3', name: 'Cam Hành Lang T1', location: 'Tầng 1 Tòa A', status: 'OFFLINE', ipAddress: '192.168.1.103', resolution: '1080p', brand: 'Hikvision' },
  { id: 'cam-4', name: 'Cam Hầm Gửi Xe B1', location: 'Hầm B1', status: 'ONLINE', ipAddress: '192.168.1.104', resolution: '4K', brand: 'KBVision' },
  { id: 'cam-5', name: 'Cam Thang Máy 1', location: 'Thang Máy Tòa A', status: 'MAINTENANCE', ipAddress: '192.168.1.105', resolution: '1080p', brand: 'Hikvision' },
  { id: 'cam-6', name: 'Cam Sân Chơi Chung', location: 'Khu Nội Khu', status: 'ONLINE', ipAddress: '192.168.1.106', resolution: '1080p', brand: 'Dahua' },
];

let households: Household[] = [
  {
    id: 'hh-1', apartment: 'A-101', headName: 'Nguyễn Văn A', moveInDate: '2023-01-15', status: 'APPROVED',
    members: [
      { id: 'm-1', name: 'Nguyễn Văn A', relation: 'Chủ hộ', dob: '1985-05-12', phone: '0901234567', job: 'Kỹ sư IT' },
      { id: 'm-2', name: 'Trần Thị B', relation: 'Vợ', dob: '1987-08-22', phone: '0912345678', job: 'Giáo viên' },
      { id: 'm-3', name: 'Nguyễn Bảo C', relation: 'Con', dob: '2015-03-10', job: 'Học sinh' },
    ]
  },
  {
    id: 'hh-2', apartment: 'B-201', headName: 'Lê Hoàng D', moveInDate: '2023-03-20', status: 'APPROVED',
    members: [
      { id: 'm-4', name: 'Lê Hoàng D', relation: 'Chủ hộ', dob: '1990-11-05', phone: '0987654321', job: 'Kinh doanh tự do' },
      { id: 'm-5', name: 'Phạm Thị E', relation: 'Vợ', dob: '1992-01-15', phone: '0976543210', job: 'Kế toán' },
    ]
  },
  {
    id: 'hh-3', apartment: 'C-305', headName: 'Đinh Xuân F', moveInDate: '2023-11-01', status: 'PENDING',
    members: [
      { id: 'm-6', name: 'Đinh Xuân F', relation: 'Chủ hộ', dob: '1995-07-30', phone: '0868686868', job: 'Nhân viên văn phòng' }
    ]
  }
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

  // --- Invoice API ---
  getInvoices: async (): Promise<Invoice[]> => {
    await delay(500);
    return [...invoices];
  },
  createInvoice: async (data: Omit<Invoice, 'id'>): Promise<Invoice> => {
    await delay(600);
    const inv: Invoice = { ...data, id: `inv-${Date.now()}` };
    invoices = [inv, ...invoices];
    return inv;
  },
  updateInvoice: async (id: string, data: Partial<Omit<Invoice, 'id'>>): Promise<Invoice> => {
    await delay(500);
    const i = invoices.findIndex(x => x.id === id);
    if (i === -1) throw new Error('Not found');
    invoices[i] = { ...invoices[i], ...data };
    return { ...invoices[i] };
  },
  deleteInvoice: async (id: string): Promise<void> => {
    await delay(400);
    invoices = invoices.filter(x => x.id !== id);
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

  // --- Household API ---
  getHouseholds: async (): Promise<Household[]> => {
    await delay(500);
    return [...households];
  },
  createHousehold: async (data: Omit<Household, 'id'>): Promise<Household> => {
    await delay(600);
    const hh: Household = { ...data, id: `hh-${Date.now()}` };
    households = [hh, ...households];
    return hh;
  },
  updateHousehold: async (id: string, data: Partial<Omit<Household, 'id'>>): Promise<Household> => {
    await delay(500);
    const i = households.findIndex(x => x.id === id);
    if (i === -1) throw new Error('Not found');
    households[i] = { ...households[i], ...data };
    return { ...households[i] };
  },
  deleteHousehold: async (id: string): Promise<void> => {
    await delay(400);
    households = households.filter(x => x.id !== id);
  },
};

