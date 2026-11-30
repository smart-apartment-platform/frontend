import { afterEach, describe, expect, it, vi } from 'vitest';
import { agentAdminApi } from './agentAdmin';

const { apiFetch, apiUploadFile } = vi.hoisted(() => ({ apiFetch: vi.fn(), apiUploadFile: vi.fn() }));

vi.mock('./client', async () => ({ apiFetch, apiUploadFile, ApiError: (await import('./errors')).ApiError }));

afterEach(() => vi.clearAllMocks());

describe('agent admin conversation filters', () => {
  it('uploads a native document URI and reads the server result', async () => {
    apiUploadFile.mockResolvedValue({ status: 200, body: JSON.stringify({ versionId: 'v1', fileName: 'qa.md', chunkCount: 2 }) });
    await expect(agentAdminApi.upload({ uri: 'content://documents/qa', name: 'qa.md', type: 'text/markdown' }))
      .resolves.toMatchObject({ versionId: 'v1', chunkCount: 2 });
    expect(apiUploadFile).toHaveBeenCalledWith('/agent/admin/knowledge', 'content://documents/qa', { fieldName: 'file', mimeType: 'text/markdown' });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('keeps an upload server error and rejects malformed success data', async () => {
    apiUploadFile.mockResolvedValueOnce({ status: 503, body: JSON.stringify({ detail: 'Đang bảo trì' }) })
      .mockResolvedValueOnce({ status: 200, body: '{}' });
    const file = { uri: 'content://documents/qa', name: 'qa.md', type: 'text/markdown' };
    await expect(agentAdminApi.upload(file)).rejects.toMatchObject({ status: 503, detail: 'Đang bảo trì' });
    await expect(agentAdminApi.upload(file)).rejects.toMatchObject({ status: 502 });
  });
  it('sends feedback rating filter to the backend', async () => {
    apiFetch.mockResolvedValue({ items: [], total: 0, page: 0, size: 20 });

    await agentAdminApi.conversations({ role: 'ADMIN', feedback: 'DOWN', page: 0, size: 20 });

    expect(apiFetch).toHaveBeenCalledWith(
      '/agent/admin/conversations?role=ADMIN&feedback=DOWN&page=0&size=20',
    );
  });

  it('does not send an empty feedback filter', async () => {
    apiFetch.mockResolvedValue({ items: [], total: 0, page: 0, size: 20 });

    await agentAdminApi.conversations({ page: 0, size: 20 });

    expect(apiFetch).toHaveBeenCalledWith('/agent/admin/conversations?page=0&size=20');
  });
});
