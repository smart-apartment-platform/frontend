import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors';
import { excelApi } from './excel';

const { apiUploadFile, apiFetch } = vi.hoisted(() => ({ apiUploadFile: vi.fn(), apiFetch: vi.fn() }));
vi.mock('./client', async () => ({ ApiError: (await import('./errors')).ApiError, apiUploadFile, apiFetch, apiFetchBlob: vi.fn() }));
vi.mock('./luuFile', () => ({ luuFile: vi.fn() }));

describe('Excel upload interruption', () => {
  it('does not replay an import through a second transport after an uncertain timeout', async () => {
    apiUploadFile.mockRejectedValue(new ApiError(0, 'Máy chủ không phản hồi; yêu cầu có thể đã xử lý.'));
    await expect(excelApi.nhap('/residence/residents/import', {
      uri: 'content://documents/test.xlsx', name: 'test.xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }, false)).rejects.toMatchObject({ status: 0 });
    expect(apiUploadFile).toHaveBeenCalledTimes(1);
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
