export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  apartment: string;
  avatar: string;
  role: string;
}

export interface Account {
  id: string;
  username: string;
  role: 'ADMIN' | 'MANAGER' | 'RESIDENT' | 'SECURITY';
  status: 'ACTIVE' | 'LOCKED';
  createdAt: string;
}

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
  avatar?: string;
}

export interface Apartment {
  id: string;
  number: string;     // e.g. "A1-101"
  block: string;      // "A" | "B" | "C" | "D"
  floor: number;
  area: number;       // m²
  bedrooms: number;
  bathrooms: number;
  status: 'OCCUPIED' | 'VACANT' | 'MAINTENANCE';
  residentName?: string;
  monthlyFee: number; // VND (nghìn)
  note?: string;
}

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

// Giả lập dữ liệu cá nhân
let currentUserProfile: UserProfile = {
  id: 'u-101',
  name: 'Nguyễn Văn A',
  email: 'nguyenvana@example.com',
  phone: '0901234567',
  apartment: 'A1-1205',
  avatar: 'https://i.pravatar.cc/150?u=a042581f4e29026704d',
  role: 'MANAGER'
};

// Giả lập danh sách tài khoản
let accounts: Account[] = [
  { id: 'acc-1', username: 'admin', role: 'ADMIN', status: 'ACTIVE', createdAt: '2023-01-15' },
  { id: 'acc-2', username: 'manager1', role: 'MANAGER', status: 'ACTIVE', createdAt: '2023-02-10' },
  { id: 'acc-3', username: 'resident_A1', role: 'RESIDENT', status: 'ACTIVE', createdAt: '2023-05-20' },
  { id: 'acc-4', username: 'security1', role: 'SECURITY', status: 'LOCKED', createdAt: '2023-06-01' },
  { id: 'acc-5', username: 'resident_B2', role: 'RESIDENT', status: 'ACTIVE', createdAt: '2023-07-11' },
];

// Giả lập dữ liệu cư dân
let residents: Resident[] = [
  { id: 'r-1', name: 'Nguyễn Thị Hoa', block: 'A1', apartment: 'A1-101', phone: '0901111111', email: 'hoa.nguyen@email.com', idCard: '001234567890', gender: 'FEMALE', status: 'ACTIVE', joinDate: '2022-03-15', avatar: 'https://i.pravatar.cc/150?u=r1' },
  { id: 'r-2', name: 'Trần Văn Bình', block: 'A1', apartment: 'A1-202', phone: '0902222222', email: 'binh.tran@email.com', idCard: '001234567891', gender: 'MALE', status: 'ACTIVE', joinDate: '2022-06-01', avatar: 'https://i.pravatar.cc/150?u=r2' },
  { id: 'r-3', name: 'Lê Thị Mai', block: 'B2', apartment: 'B2-305', phone: '0903333333', email: 'mai.le@email.com', idCard: '001234567892', gender: 'FEMALE', status: 'ACTIVE', joinDate: '2023-01-20', avatar: 'https://i.pravatar.cc/150?u=r3' },
  { id: 'r-4', name: 'Phạm Quốc Hùng', block: 'B2', apartment: 'B2-401', phone: '0904444444', email: 'hung.pham@email.com', idCard: '001234567893', gender: 'MALE', status: 'MOVED_OUT', joinDate: '2021-08-10', avatar: 'https://i.pravatar.cc/150?u=r4' },
  { id: 'r-5', name: 'Võ Thị Lan', block: 'C3', apartment: 'C3-105', phone: '0905555555', email: 'lan.vo@email.com', idCard: '001234567894', gender: 'FEMALE', status: 'ACTIVE', joinDate: '2023-05-30', avatar: 'https://i.pravatar.cc/150?u=r5' },
  { id: 'r-6', name: 'Đặng Minh Tuấn', block: 'C3', apartment: 'C3-210', phone: '0906666666', email: 'tuan.dang@email.com', idCard: '001234567895', gender: 'MALE', status: 'ACTIVE', joinDate: '2023-09-01', avatar: 'https://i.pravatar.cc/150?u=r6' },
  { id: 'r-7', name: 'Hoàng Thị Thu', block: 'D4', apartment: 'D4-302', phone: '0907777777', email: 'thu.hoang@email.com', idCard: '001234567896', gender: 'FEMALE', status: 'ACTIVE', joinDate: '2024-01-10', avatar: 'https://i.pravatar.cc/150?u=r7' },
  { id: 'r-8', name: 'Bùi Văn Nam', block: 'D4', apartment: 'D4-410', phone: '0908888888', email: 'nam.bui@email.com', idCard: '001234567897', gender: 'MALE', status: 'MOVED_OUT', joinDate: '2022-11-05', avatar: 'https://i.pravatar.cc/150?u=r8' },
];

// Giả lập dữ liệu căn hộ
let apartments: Apartment[] = [
  { id: 'apt-1',  number: 'A-101', block: 'A', floor: 1, area: 65,  bedrooms: 2, bathrooms: 1, status: 'OCCUPIED',    residentName: 'Nguyễn Thị Hoa',   monthlyFee: 3500 },
  { id: 'apt-2',  number: 'A-102', block: 'A', floor: 1, area: 45,  bedrooms: 1, bathrooms: 1, status: 'VACANT',      monthlyFee: 2800 },
  { id: 'apt-3',  number: 'A-201', block: 'A', floor: 2, area: 80,  bedrooms: 3, bathrooms: 2, status: 'OCCUPIED',    residentName: 'Trần Văn Bình',    monthlyFee: 4200 },
  { id: 'apt-4',  number: 'A-202', block: 'A', floor: 2, area: 65,  bedrooms: 2, bathrooms: 1, status: 'MAINTENANCE', monthlyFee: 3500, note: 'Đang sửa chữa hệ thống điện' },
  { id: 'apt-5',  number: 'A-301', block: 'A', floor: 3, area: 90,  bedrooms: 3, bathrooms: 2, status: 'OCCUPIED',    residentName: 'Lê Thị Mai',       monthlyFee: 4800 },
  { id: 'apt-6',  number: 'A-302', block: 'A', floor: 3, area: 45,  bedrooms: 1, bathrooms: 1, status: 'VACANT',      monthlyFee: 2800 },
  { id: 'apt-7',  number: 'B-101', block: 'B', floor: 1, area: 70,  bedrooms: 2, bathrooms: 2, status: 'OCCUPIED',    residentName: 'Võ Thị Lan',       monthlyFee: 3800 },
  { id: 'apt-8',  number: 'B-102', block: 'B', floor: 1, area: 55,  bedrooms: 2, bathrooms: 1, status: 'VACANT',      monthlyFee: 3200 },
  { id: 'apt-9',  number: 'B-201', block: 'B', floor: 2, area: 100, bedrooms: 4, bathrooms: 2, status: 'OCCUPIED',    residentName: 'Đặng Minh Tuấn',   monthlyFee: 5500 },
  { id: 'apt-10', number: 'B-202', block: 'B', floor: 2, area: 70,  bedrooms: 2, bathrooms: 2, status: 'MAINTENANCE', monthlyFee: 3800, note: 'Sơn lại nội thất' },
  { id: 'apt-11', number: 'B-301', block: 'B', floor: 3, area: 65,  bedrooms: 2, bathrooms: 1, status: 'VACANT',      monthlyFee: 3500 },
  { id: 'apt-12', number: 'C-101', block: 'C', floor: 1, area: 120, bedrooms: 4, bathrooms: 3, status: 'OCCUPIED',    residentName: 'Hoàng Thị Thu',    monthlyFee: 6500 },
  { id: 'apt-13', number: 'C-102', block: 'C', floor: 1, area: 80,  bedrooms: 3, bathrooms: 2, status: 'VACANT',      monthlyFee: 4200 },
  { id: 'apt-14', number: 'C-201', block: 'C', floor: 2, area: 65,  bedrooms: 2, bathrooms: 1, status: 'OCCUPIED',    residentName: 'Phạm Quốc Hùng',   monthlyFee: 3500 },
  { id: 'apt-15', number: 'D-101', block: 'D', floor: 1, area: 55,  bedrooms: 1, bathrooms: 1, status: 'VACANT',      monthlyFee: 3000 },
  { id: 'apt-16', number: 'D-102', block: 'D', floor: 1, area: 90,  bedrooms: 3, bathrooms: 2, status: 'OCCUPIED',    residentName: 'Bùi Văn Nam',      monthlyFee: 4800 },
];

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
  // --- Profile API ---
  getProfile: async (): Promise<UserProfile> => {
    await delay(600);
    return { ...currentUserProfile };
  },
  
  updateProfile: async (data: Partial<UserProfile>): Promise<UserProfile> => {
    await delay(800);
    currentUserProfile = { ...currentUserProfile, ...data };
    return { ...currentUserProfile };
  },

  // --- Account API ---
  getAccounts: async (): Promise<Account[]> => {
    await delay(600);
    return [...accounts];
  },

  // Mật khẩu nằm trong payload nhưng KHÔNG được lưu lại: mock chỉ giữ đúng chữ ký của
  // API thật để form không thể tạo tài khoản thiếu credential như trước.
  createAccount: async (data: Omit<Account, 'id' | 'createdAt'> & { password: string }): Promise<Account> => {
    await delay(800);
    const newAccount: Account = {
      username: data.username,
      role: data.role,
      status: data.status,
      id: `acc-${Date.now()}`,
      createdAt: new Date().toISOString().split('T')[0]
    };
    accounts = [newAccount, ...accounts];
    return newAccount;
  },

  toggleAccountStatus: async (id: string): Promise<Account> => {
    await delay(500);
    const index = accounts.findIndex(a => a.id === id);
    if (index === -1) throw new Error('Account not found');
    accounts[index] = { ...accounts[index], status: accounts[index].status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE' };
    return accounts[index];
  },

  updateAccount: async (id: string, data: Partial<Omit<Account, 'id' | 'createdAt'>>): Promise<Account> => {
    await delay(600);
    const index = accounts.findIndex(a => a.id === id);
    if (index === -1) throw new Error('Account not found');
    accounts[index] = { ...accounts[index], ...data };
    return { ...accounts[index] };
  },

  deleteAccount: async (id: string): Promise<void> => {
    await delay(500);
    accounts = accounts.filter(a => a.id !== id);
  },

  // --- Resident API ---
  getResidents: async (): Promise<Resident[]> => {
    await delay(600);
    return [...residents];
  },

  createResident: async (data: Omit<Resident, 'id'>): Promise<Resident> => {
    await delay(800);
    const newResident: Resident = { ...data, id: `r-${Date.now()}` };
    residents = [newResident, ...residents];
    return newResident;
  },

  updateResident: async (id: string, data: Partial<Omit<Resident, 'id'>>): Promise<Resident> => {
    await delay(600);
    const index = residents.findIndex(r => r.id === id);
    if (index === -1) throw new Error('Resident not found');
    residents[index] = { ...residents[index], ...data };
    return { ...residents[index] };
  },

  deleteResident: async (id: string): Promise<void> => {
    await delay(500);
    residents = residents.filter(r => r.id !== id);
  },

  // --- Apartment API ---
  getApartments: async (): Promise<Apartment[]> => {
    await delay(500);
    return [...apartments];
  },
  createApartment: async (data: Omit<Apartment, 'id'>): Promise<Apartment> => {
    await delay(700);
    const apt: Apartment = { ...data, id: `apt-${Date.now()}` };
    apartments = [apt, ...apartments];
    return apt;
  },
  updateApartment: async (id: string, data: Partial<Omit<Apartment, 'id'>>): Promise<Apartment> => {
    await delay(600);
    const i = apartments.findIndex(a => a.id === id);
    if (i === -1) throw new Error('Not found');
    apartments[i] = { ...apartments[i], ...data };
    return { ...apartments[i] };
  },
  deleteApartment: async (id: string): Promise<void> => {
    await delay(500);
    apartments = apartments.filter(a => a.id !== id);
  },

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

