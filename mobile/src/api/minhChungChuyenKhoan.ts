import { apiFetchBlob, apiUploadFile, ApiError } from './client';
import type { TepChon } from './files';

const path = (id: string) => `/billing/payments/bank-transfers/${encodeURIComponent(id)}/proof`;

export async function guiMinhChung(paymentId: string, file: TepChon): Promise<void> {
  const response = await apiUploadFile(path(paymentId), file.uri, { fieldName: 'file', mimeType: file.type });
  if (response.status !== 204) {
    let detail = 'Không gửi được ảnh minh chứng.';
    try { detail = JSON.parse(response.body).detail || detail; } catch { /* Keep the public error. */ }
    throw new ApiError(response.status, detail);
  }
}

export async function xemMinhChung(paymentId: string): Promise<string> {
  const blob = await apiFetchBlob(path(paymentId));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được ảnh minh chứng.'));
    reader.readAsDataURL(blob);
  });
}
