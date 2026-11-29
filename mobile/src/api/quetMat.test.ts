import { describe, expect, it, vi } from 'vitest';
import { quetMatApi } from './quetMat';

const { apiFetch, apiFetchFormData } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  apiFetchFormData: vi.fn(),
}));

vi.mock('./client', () => ({
  apiFetch,
  apiFetchFormData,
  ApiError: class MockApiError extends Error {
    readonly status: number;
    readonly detail: string;
    constructor(status: number, detail: string) {
      super(detail);
      this.status = status;
      this.detail = detail;
    }
  },
}));

describe('face identification at gate contract', () => {
  it('sends the frame, gate and direction as multipart fields', async () => {
    apiFetchFormData.mockResolvedValue(new Response(JSON.stringify([{ decision: 'ALLOWED', bbox: [], similarity: 0.9, liveness: 0.9 }]), { status: 200 }));

    await expect(quetMatApi.identify({ uri: 'content://camera/frame', name: 'frame.jpg', type: 'image/jpeg' }, 'CONG_CHINH', 'IN'))
      .resolves.toHaveLength(1);

    const [path, body] = apiFetchFormData.mock.calls[0] as [string, FormData];
    expect(path).toBe('/access/security/face/identify');
    expect(body.get('gate')).toBe('CONG_CHINH');
    expect(body.get('direction')).toBe('IN');
    expect(body.get('image')).toBeTruthy();
  });

  it('fails closed when the recognition service is unavailable', async () => {
    apiFetchFormData.mockResolvedValue(new Response(JSON.stringify({ detail: 'ai down' }), { status: 503 }));

    await expect(quetMatApi.identify({ uri: 'content://camera/frame', name: 'frame.jpg', type: 'image/jpeg' }, 'CONG_CHINH', 'OUT'))
      .rejects.toMatchObject({ status: 503, detail: 'ai down' });
  });
});
