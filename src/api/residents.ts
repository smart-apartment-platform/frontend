import { apiFetch } from './client';
import { tokens } from './tokens';
import { ApiError } from './client';

// -------------------------------------------------------------------------
// Kiểu dữ liệu
// -------------------------------------------------------------------------

export type VerificationStatus =
  | 'NOT_VERIFIED'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'VERIFICATION_FAILED';

/** Hồ sơ cư dân trả về từ residence-service (GET /residents/me). */
export interface ResidentProfile {
  id: string;
  fullName: string;
  block: string;
  apartmentCode: string;
  phone: string | null;
  email: string | null;
  idCard: string;
  gender: string;
  status: string;
  joinDate: string;         // YYYY-MM-DD
  avatarUrl: string | null;
  userId: string | null;
  verificationStatus: VerificationStatus;
  dateOfBirth: string | null;   // YYYY-MM-DD
  nationality: string | null;
  address: string | null;
  issueDate: string | null;     // YYYY-MM-DD
  expiryDate: string | null;    // YYYY-MM-DD
  verifiedAt: string | null;    // ISO-8601
}

/** Kết quả OCR từ FPT.AI, trả về để cư dân kiểm tra trước khi xác nhận. */
export interface CccdOcrResult {
  citizenId: string | null;
  fullName: string | null;
  dateOfBirth: string | null;   // YYYY-MM-DD
  gender: string | null;
  nationality: string | null;
  address: string | null;
  issueDate: string | null;     // YYYY-MM-DD
  expiryDate: string | null;    // YYYY-MM-DD
}

/** Dữ liệu gửi lên khi cư dân xác nhận thông tin CCCD. */
export interface ConfirmCccdRequest {
  citizenId: string;
  fullName: string;
  dateOfBirth: string | null;
  gender: string | null;
  nationality: string | null;
  address: string | null;
  issueDate: string | null;
  expiryDate: string | null;
}

// -------------------------------------------------------------------------
// API client
// -------------------------------------------------------------------------

export const residentsApi = {
  /**
   * Cư dân xem hồ sơ của mình.
   * Gọi: GET /api/v1/residence/residents/me
   */
  getMe: (): Promise<ResidentProfile> =>
    apiFetch<ResidentProfile>('/residence/residents/me'),

  /**
   * Bước 1 xác thực CCCD: upload ảnh để OCR.
   * Backend gọi FPT.AI và trả về kết quả để cư dân kiểm tra.
   * CHƯA lưu chính thức vào hồ sơ.
   * Gọi: POST /api/v1/residence/residents/me/verify-cccd (multipart/form-data)
   */
  verifyCccd: async (image: File): Promise<CccdOcrResult> => {
    const formData = new FormData();
    formData.append('image', image);

    const headers: Record<string, string> = {};
    const token = tokens.access();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch('/api/v1/residence/residents/me/verify-cccd', {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new ApiError(res.status, data.detail || 'OCR CCCD thất bại');
    }

    return res.json() as Promise<CccdOcrResult>;
  },

  /**
   * Bước 2 xác thực CCCD: cư dân xác nhận thông tin sau khi kiểm tra.
   * Backend lưu chính thức và chuyển verificationStatus = VERIFIED.
   * Gọi: POST /api/v1/residence/residents/me/confirm-cccd
   */
  confirmCccd: (req: ConfirmCccdRequest): Promise<ResidentProfile> =>
    apiFetch<ResidentProfile>('/residence/residents/me/confirm-cccd', {
      method: 'POST',
      body: req,
    }),
};
