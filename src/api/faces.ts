import { apiFetch, ApiError } from './client';
import { tokens } from './tokens';

/** Số ảnh backend chấp nhận cho một lần đăng ký (ai-service: `SO_ANH_TOI_THIEU`/`SO_ANH_TOI_DA`). */
export const ANH_TOI_THIEU = 3;
export const ANH_TOI_DA = 5;

/**
 * Một ảnh bị loại khi đăng ký.
 *
 * `index` là vị trí trong danh sách ảnh gửi lên, ĐẾM TỪ 0 — backend giữ nguyên thứ tự
 * để giao diện đánh dấu đúng tấm ảnh nào hỏng.
 */
export interface FaceRejected {
  index: number;
  reason: string;
}

/** Nguyên văn `FaceEnrollResult` của residence-service. */
export interface FaceEnrollResult {
  enrolled: number;
  rejected: FaceRejected[];
  /**
   * CHỈ có ý nghĩa ở kết quả POST. Với GET, backend không lưu lại điểm chất lượng nên
   * luôn trả 0.0 — đừng hiển thị giá trị này ở màn xem trạng thái, người dùng sẽ tưởng
   * ảnh của mình chất lượng bằng 0.
   */
  qualityAvg: number;
  enrolledAt: string | null;
}

/**
 * Lỗi 422 khi đăng ký khuôn mặt: thân lỗi RFC 7807 có thêm trường `rejected` cho biết
 * ảnh nào bị loại và vì sao (xem `ApiExceptionHandler` của residence-service).
 */
export class FaceEnrollError extends ApiError {
  readonly rejected: FaceRejected[];

  constructor(status: number, detail: string, rejected: FaceRejected[]) {
    super(status, detail);
    this.name = 'FaceEnrollError';
    this.rejected = rejected;
  }
}

export const facesApi = {
  /**
   * Xem trạng thái đăng ký khuôn mặt của chính mình.
   * Gọi: GET /api/v1/residence/residents/me/faces
   */
  getMine: (): Promise<FaceEnrollResult> =>
    apiFetch<FaceEnrollResult>('/residence/residents/me/faces'),

  /**
   * Đăng ký khuôn mặt: gửi nhiều ảnh cùng tên phần `images`.
   *
   * Cần TỐI THIỂU `ANH_TOI_THIEU` ảnh ĐẠT YÊU CẦU, nếu không backend trả 422 và giữ
   * nguyên đăng ký cũ (nó chỉ ghi đè khi đủ ảnh tốt).
   *
   * Gọi: POST /api/v1/residence/residents/me/faces (multipart/form-data)
   */
  enroll: async (images: Blob[]): Promise<FaceEnrollResult> => {
    const formData = new FormData();
    // Đặt tên file tường minh: phần multipart không có filename bị Spring coi là chuỗi
    // chứ không phải MultipartFile.
    images.forEach((anh, i) => formData.append('images', anh, `khuon-mat-${i + 1}.jpg`));

    const headers: Record<string, string> = {};
    const token = tokens.access();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch('/api/v1/residence/residents/me/faces', {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new FaceEnrollError(
        res.status,
        data.detail || 'Đăng ký khuôn mặt thất bại',
        data.rejected ?? []
      );
    }

    return res.json() as Promise<FaceEnrollResult>;
  },

  /**
   * Xóa toàn bộ đăng ký khuôn mặt của chính mình.
   * Gọi: DELETE /api/v1/residence/residents/me/faces
   */
  remove: (): Promise<{ deleted: number }> =>
    apiFetch<{ deleted: number }>('/residence/residents/me/faces', { method: 'DELETE' }),
};
