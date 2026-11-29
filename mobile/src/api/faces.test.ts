import { describe, expect, it, vi } from 'vitest';
import { FaceEnrollError, facesApiFor } from './faces';

vi.mock('expo-file-system', () => ({
  File: class {
    arrayBuffer = async () => new TextEncoder().encode('actual-image-bytes').buffer;
  },
}));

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

const image = (name: string) => ({ uri: `content://faces/${name}`, name, type: 'image/jpeg' });

describe('faces API mobile contract', () => {
  it('sends multiple images and consent for a household member enrollment', async () => {
    apiFetchFormData.mockResolvedValue(new Response(JSON.stringify({ enrolled: 3, rejected: [], qualityAvg: 0.8, enrolledAt: 'now' }), { status: 201 }));

    await expect(facesApiFor('member-1').enroll([image('front.jpg'), image('left.jpg'), image('right.jpg')]))
      .resolves.toMatchObject({ enrolled: 3 });

    const [path, body] = apiFetchFormData.mock.calls[0] as [string, FormData];
    expect(path).toBe('/residence/resident/household/members/member-1/faces');
    expect(body.getAll('images')).toHaveLength(3);
    const photos = body.getAll('images') as File[];
    expect(await photos[0].text()).toBe('actual-image-bytes');
    expect(photos[0].type).toBe('image/jpeg');
    expect(photos[0].name).toBe('khuon-mat-1.jpg');
    expect(body.get('dongY')).toBe('true');
    expect(body.get('strictRegistration')).toBe('true');
  });

  it('preserves rejected-image details from the 422 response', async () => {
    apiFetchFormData.mockResolvedValue(new Response(JSON.stringify({
      detail: 'Có ảnh không đạt',
      rejected: [{ index: 1, reason: 'anh qua toi' }],
    }), { status: 422 }));

    const promise = facesApiFor().enroll([image('front.jpg'), image('left.jpg'), image('right.jpg')]);

    await expect(promise).rejects.toBeInstanceOf(FaceEnrollError);
    await expect(promise).rejects.toMatchObject({
      status: 422,
      detail: 'Có ảnh không đạt',
      rejected: [{ index: 1, reason: 'anh qua toi' }],
    });
  });

  it('maps an unavailable face service to a Vietnamese retry message', async () => {
    apiFetchFormData.mockResolvedValue(new Response('{}', { status: 503 }));

    await expect(facesApiFor().check(image('front.jpg')))
      .rejects.toMatchObject({ status: 503, detail: 'Dịch vụ nhận diện khuôn mặt đang không phản hồi. Hãy thử lại sau giây lát.' });
  });
});
