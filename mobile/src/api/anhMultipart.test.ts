import { beforeEach, describe, expect, it, vi } from 'vitest';
import { themAnhMultipart } from './anhMultipart';
import { residentsApi } from './residents';
import { convertFormDataAsync } from '../../node_modules/expo/src/winter/fetch/convertFormData';

const { read, apiFetch } = vi.hoisted(() => ({ read: vi.fn(), apiFetch: vi.fn() }));
vi.mock('expo-file-system', () => ({ File: class { arrayBuffer = read; } }));
vi.mock('./client', () => ({
  apiFetch,
  ApiError: class extends Error {
    readonly status: number;
    readonly detail: string;
    constructor(status: number, detail: string) { super(detail); this.status = status; this.detail = detail; }
  },
}));
vi.mock('./trang', () => ({ tatCaTrang: vi.fn() }));
const image = { uri: 'content://photos/1', name: 'front.png', type: 'image/png' };

describe('CCCD/face multipart with the installed Expo SDK serializer', () => {
  beforeEach(() => { read.mockReset(); apiFetch.mockReset(); });

  it('serializes the actual file bytes, MIME and filename using Expo 58, including repeated fields', async () => {
    read.mockResolvedValue(new Uint8Array([137, 80, 78, 71, 0, 255]).buffer);
    const form = new FormData();
    await themAnhMultipart(form, 'images', image);
    await themAnhMultipart(form, 'images', { ...image, name: 'back.png' });
    const encoded = await convertFormDataAsync(form, 'qa-boundary');
    const text = new TextDecoder().decode(encoded.body);
    expect(text).toContain('name="images"; filename="front.png"');
    expect(text).toContain('name="images"; filename="back.png"');
    expect(text).toContain('content-type: image/png');
    expect(text).not.toContain('[object Object]');
    expect(encoded.body.filter(v => v === 255)).toHaveLength(2);
  });

  it('uploads both CCCD sides with bytes and the existing API contract', async () => {
    read.mockResolvedValueOnce(new TextEncoder().encode('FRONT').buffer)
      .mockResolvedValueOnce(new TextEncoder().encode('BACK').buffer);
    apiFetch.mockResolvedValue({ citizenId: '001234567890' });
    await residentsApi.verifyCccd(image, { ...image, uri: 'file:///cache/back.png', name: 'back.png' });
    const [path, options] = apiFetch.mock.calls[0];
    expect(path).toBe('/residence/residents/me/verify-cccd');
    expect(await options.body.get('frontImage').text()).toBe('FRONT');
    expect(await options.body.get('backImage').text()).toBe('BACK');
  });

  it.each([0, 5 * 1024 * 1024 + 1])('rejects actual byte length %s even if picker metadata says small', async size => {
    read.mockResolvedValue(new ArrayBuffer(size));
    await expect(themAnhMultipart(new FormData(), 'image', { ...image, size: 1 }))
      .rejects.toMatchObject({ status: size ? 413 : 400 });
  });

  it('does not submit OCR if a local image is unreadable', async () => {
    read.mockRejectedValue(new Error('permission denied'));
    await expect(residentsApi.verifyCccd(image, image)).rejects.toMatchObject({ status: 0 });
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
