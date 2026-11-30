import { apiFetch, apiFetchBlob, apiUploadFile, ApiError } from './client';
import type { TepChon } from './files';
import { luuFile } from './luuFile';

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
    await luuFile(await apiFetchBlob(withQuery(path, params)), tenFile);
  },

  /**
   * Gửi file nhập (multipart, field `file`). Android DocumentsUI thường trả URI
   * `content://`; `fetch(FormData)` trong Expo Go không đọc ổn định loại URI này
   * (lỗi bị hiển thị thành "Không kết nối được máy chủ"). Dùng uploader native như
   * luồng upload ảnh/video để đọc được cả `content://` và `file://`, đồng thời vẫn
   * gửi đúng token/query tới gateway.
   */
  nhap: async (path: string, file: TepChon, dryRun: boolean, params?: Record<string, string>): Promise<ImportResult> => {
    let result: { status: number; body: string };
    try {
      result = await apiUploadFile(withQuery(path, { ...params, dryRun: String(dryRun) }), file.uri, {
        fieldName: 'file',
        mimeType: file.type,
      });
    } catch (nativeError) {
      // A timeout/offline write may already have committed. Do not resend it through fetch.
      if (nativeError instanceof ApiError) throw nativeError;
      // Một số bản Expo Go không cho FileSystem đọc đường dẫn cache của
      // DocumentPicker nhưng fetch/FormData của RN vẫn đọc được URI đó.
      try {
        const localResponse = await fetch(file.uri);
        if (!localResponse.ok) throw new Error(`Không đọc được file cục bộ (${localResponse.status}).`);
        const blob = await localResponse.blob();
        const form = new FormData();
        form.append('file', blob, file.name);
        return await apiFetch<ImportResult>(withQuery(path, { ...params, dryRun: String(dryRun) }), { method: 'POST', body: form });
      } catch (fallbackError) {
        if (fallbackError instanceof ApiError) throw fallbackError;
        console.warn('[excel-import] không đọc được URI bằng native/fetch', { nativeError, fallbackError });
        throw new ApiError(0, 'Không thể đọc file Excel trên thiết bị. Hãy chọn lại file .xlsx rồi thử lại.');
      }
    }

    let data: Partial<ImportResult> & { detail?: string; message?: string } = {};
    try { data = JSON.parse(result.body) as Partial<ImportResult> & { detail?: string; message?: string }; } catch { /* handled below */ }
    if (result.status < 200 || result.status >= 300) {
      throw new ApiError(result.status, data.detail ?? data.message ?? 'Không xử lý được file.');
    }
    if (!Array.isArray(data.errors) || typeof data.total !== 'number') {
      throw new ApiError(502, 'Máy chủ trả về kết quả nhập Excel không hợp lệ.');
    }
    return data as ImportResult;
  },
};
