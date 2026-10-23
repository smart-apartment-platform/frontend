import { ApiError } from './client';
import { tokens } from './tokens';

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const DUOI_HOP_LE = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'mp4', 'webm', 'mov'];
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

export const filesApi = {
  /** Upload ảnh/video lên máy chủ và nhận về đường dẫn lưu trữ vĩnh viễn */
  upload: async (file: File): Promise<string> => {
    if (!file || file.size === 0) {
      throw new ApiError(400, 'Vui lòng chọn một file hình ảnh hợp lệ.');
    }
    const duoi = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!DUOI_HOP_LE.includes(duoi)) {
      throw new ApiError(400, 'Chỉ chấp nhận ảnh jpg, png, webp, heic hoặc video mp4, webm, mov.');
    }
    const video = VIDEO_TYPES.includes(file.type);
    if (!video && !file.type.startsWith('image/')) {
      throw new ApiError(400, 'Chỉ chấp nhận file hình ảnh hoặc video (mp4, webm, mov).');
    }
    if (!video && file.size > MAX_IMAGE_SIZE) {
      throw new ApiError(413, 'Ảnh không được lớn hơn 10 MB.');
    }
    if (video && file.size > MAX_VIDEO_SIZE) {
      throw new ApiError(413, 'Video không được lớn hơn 50 MB.');
    }

    const formData = new FormData();
    formData.append('file', file);

    const headers: Record<string, string> = {};
    const token = tokens.access();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch('/api/v1/residence/files/upload', {
      method: 'POST',
      headers,
      body: formData,
    });
    
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new ApiError(res.status, data.detail || 'Upload failed');
    }
    
    const data = await res.json();
    return data.url;
  }
};
