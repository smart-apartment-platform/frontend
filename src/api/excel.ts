import { apiFetch, apiFetchBlob } from './client';
import { luuFile } from './phiCuaToi';

/** Một lỗi của file nhập: dòng trong Excel (tính cả dòng tiêu đề), cột theo tiêu đề. */
export interface ImportRowError { row: number; column: string | null; message: string }

/** Kết quả nhập Excel chung của residence/billing. Có lỗi ở bất kỳ dòng nào ⇒ backend không ghi gì. */
export interface ImportResult {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  errors: ImportRowError[];
  dryRun: boolean;
}

function withQuery(path: string, params?: Record<string, string>): string {
  const q = new URLSearchParams(params ?? {}).toString();
  if (!q) return path;
  return `${path}${path.includes('?') ? '&' : '?'}${q}`;
}

export const excelApi = {
  /** Tải file .xlsx (xuất dữ liệu hoặc file mẫu) qua `apiFetchBlob` — cùng token/refresh như mọi API. */
  tai: async (path: string, tenFile: string, params?: Record<string, string>) => {
    luuFile(await apiFetchBlob(withQuery(path, params)), tenFile);
  },

  /**
   * Gửi file nhập (multipart, field `file`). `apiFetch` đã nhận FormData: bỏ Content-Type để
   * trình duyệt tự gắn boundary, vẫn gắn token và tự gia hạn khi 401.
   */
  nhap: (path: string, file: File, dryRun: boolean, params?: Record<string, string>): Promise<ImportResult> => {
    const form = new FormData();
    form.append('file', file);
    return apiFetch<ImportResult>(withQuery(path, { ...params, dryRun: String(dryRun) }), { method: 'POST', body: form });
  },
};
