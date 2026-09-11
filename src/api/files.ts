import { ApiError } from './client';
import { tokens } from './tokens';

export const filesApi = {
  /** Upload ảnh/file lên máy chủ và nhận về đường dẫn lưu trữ vĩnh viễn */
  upload: async (file: File): Promise<string> => {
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
