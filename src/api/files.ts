import { fetchWithAuth } from './client';

export const filesApi = {
  /** Upload ảnh/file lên máy chủ và nhận về đường dẫn lưu trữ vĩnh viễn */
  upload: async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetchWithAuth('/api/v1/residence/files/upload', {
      method: 'POST',
      body: formData,
    });
    
    const data = await res.json();
    return data.url;
  }
};
