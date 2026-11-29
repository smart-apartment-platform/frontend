import { ApiError, apiUploadFile } from './client';

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

/** Tệp chọn từ thư viện/camera (expo-image-picker) — RN gửi multipart bằng `uri`, không có File/Blob. */
export interface TepChon { uri: string; name: string; type: string; size?: number }

export const filesApi = {
  /** Upload ảnh/video lên máy chủ và nhận về đường dẫn lưu trữ vĩnh viễn */
  upload: async (file: TepChon): Promise<string> => {
    const video = VIDEO_TYPES.includes(file.type);
    if (!video && !file.type.startsWith('image/')) {
      throw new ApiError(400, 'Chỉ chấp nhận file hình ảnh hoặc video (mp4, webm, mov).');
    }
    if (file.size != null && !video && file.size > MAX_IMAGE_SIZE) {
      throw new ApiError(413, 'Ảnh không được lớn hơn 10 MB.');
    }
    if (file.size != null && video && file.size > MAX_VIDEO_SIZE) {
      throw new ApiError(413, 'Video không được lớn hơn 50 MB.');
    }

    // Android camera/document providers may return `content://` URIs. Native fetch
    // FormData is not reliable for those URIs in Expo Go, so use Expo's native
    // multipart uploader; it can read both file:// and content:// sources.
    const result = await apiUploadFile('/residence/files/upload', file.uri, {
      fieldName: 'file',
      mimeType: file.type,
    });
    let data: { url?: string; detail?: string } = {};
    try { data = JSON.parse(result.body) as { url?: string; detail?: string }; } catch { /* handled below */ }
    if (result.status < 200 || result.status >= 300) {
      throw new ApiError(result.status, data.detail || 'Upload failed');
    }
    if (!data.url) throw new ApiError(502, 'Máy chủ không trả về đường dẫn tệp.');
    return data.url;
  },
};
