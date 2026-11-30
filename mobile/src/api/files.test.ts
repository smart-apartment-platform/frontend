import { beforeEach, describe, expect, it, vi } from 'vitest';
import { filesApi } from './files';
import { tokens } from './tokens';

const { uploadAsync, createUploadTask } = vi.hoisted(() => ({ uploadAsync: vi.fn(), createUploadTask: vi.fn() }));

vi.mock('expo-file-system/legacy', () => ({
  createUploadTask,
  FileSystemUploadType: { MULTIPART: 'MULTIPART' },
}));
vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn().mockResolvedValue(null),
  setItemAsync: vi.fn().mockResolvedValue(undefined),
  deleteItemAsync: vi.fn().mockResolvedValue(undefined),
}));

describe('filesApi mobile upload contract', () => {
  beforeEach(() => {
    uploadAsync.mockReset();
    createUploadTask.mockReset().mockReturnValue({ uploadAsync, cancelAsync: vi.fn().mockResolvedValue(undefined) });
    tokens.clear();
  });

  it('rejects non-image/video files before touching native upload', async () => {
    await expect(filesApi.upload({ uri: 'content://docs/a.txt', name: 'a.txt', type: 'text/plain' }))
      .rejects.toMatchObject({ status: 400 });

    expect(uploadAsync).not.toHaveBeenCalled();
  });

  it('rejects oversized image and video files client-side', async () => {
    await expect(filesApi.upload({
      uri: 'content://photos/large.jpg', name: 'large.jpg', type: 'image/jpeg', size: 10 * 1024 * 1024 + 1,
    })).rejects.toMatchObject({ status: 413 });
    await expect(filesApi.upload({
      uri: 'content://videos/large.mp4', name: 'large.mp4', type: 'video/mp4', size: 50 * 1024 * 1024 + 1,
    })).rejects.toMatchObject({ status: 413 });

    expect(uploadAsync).not.toHaveBeenCalled();
  });

  it('uses native multipart upload for content URIs and attaches the bearer token', async () => {
    tokens.save('access-token', 'refresh-token');
    uploadAsync.mockResolvedValue({ status: 201, body: JSON.stringify({ url: '/residence/files/qa.jpg' }) });

    await expect(filesApi.upload({
      uri: 'content://media/external/images/42', name: 'qa.jpg', type: 'image/jpeg', size: 2048,
    })).resolves.toBe('/residence/files/qa.jpg');

    expect(createUploadTask).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/residence/files/upload'),
      'content://media/external/images/42',
      expect.objectContaining({
        httpMethod: 'POST',
        uploadType: 'MULTIPART',
        fieldName: 'file',
        mimeType: 'image/jpeg',
        headers: { Authorization: 'Bearer access-token' },
      }),
    );
  });
});
