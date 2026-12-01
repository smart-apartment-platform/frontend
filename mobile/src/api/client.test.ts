import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, apiFetchBlob, apiFetchFormData, apiFetchStream, apiUploadFile, setOnSessionLost } from './client';
import { tokens } from './tokens';

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn().mockResolvedValue(null),
  setItemAsync: vi.fn().mockResolvedValue(undefined),
  deleteItemAsync: vi.fn().mockResolvedValue(undefined),
}));

const { uploadAsync, cancelAsync, createUploadTask } = vi.hoisted(() => ({ uploadAsync: vi.fn(), cancelAsync: vi.fn(), createUploadTask: vi.fn() }));
vi.mock('expo-file-system/legacy', () => ({
  createUploadTask,
  FileSystemUploadType: { MULTIPART: 'MULTIPART' },
}));

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

describe('mobile api client session handling', () => {
  beforeEach(() => {
    tokens.clear();
    setOnSessionLost(() => {});
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    uploadAsync.mockReset();
    cancelAsync.mockReset().mockResolvedValue(undefined);
    createUploadTask.mockReset().mockReturnValue({ uploadAsync, cancelAsync });
  });

  it('preserves the session when refresh fails because the network is unavailable', async () => {
    tokens.save('expired-access', 'valid-refresh');
    const lost = vi.fn();
    setOnSessionLost(lost);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockRejectedValueOnce(new TypeError('Network request failed')));
    await expect(apiFetch('/private')).rejects.toMatchObject({ status: 0 });
    expect(tokens.refresh()).toBe('valid-refresh');
    expect(lost).not.toHaveBeenCalled();
  });

  it.each([429, 500, 503])('preserves the session when refresh returns HTTP %s', async (status) => {
    tokens.save('expired-access', 'valid-refresh');
    const lost = vi.fn();
    setOnSessionLost(lost);
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Máy chủ tạm thời bận' }, status));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiFetch('/private')).rejects.toMatchObject({ status, detail: 'Máy chủ tạm thời bận' });
    expect(tokens.refresh()).toBe('valid-refresh');
    expect(lost).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('can refresh again after a temporary outage without requiring login', async () => {
    tokens.save('expired-access', 'valid-refresh');
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Tạm dừng' }, 503))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({ accessToken: 'new-access', refreshToken: 'new-refresh' }))
      .mockResolvedValueOnce(jsonResponse({ value: 'recovered' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiFetch('/private')).rejects.toMatchObject({ status: 503 });
    await expect(apiFetch('/private')).resolves.toEqual({ value: 'recovered' });
    expect(tokens.refresh()).toBe('new-refresh');
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('shares one refresh request when two API calls receive 401 together', async () => {
    tokens.save('expired-access', 'refresh-token');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({ accessToken: 'new-access', refreshToken: 'new-refresh' }))
      .mockResolvedValueOnce(jsonResponse({ value: 'first' }))
      .mockResolvedValueOnce(jsonResponse({ value: 'second' }));
    vi.stubGlobal('fetch', fetchMock);

    const [first, second] = await Promise.all([
      apiFetch<{ value: string }>('/first'),
      apiFetch<{ value: string }>('/second'),
    ]);

    expect(first.value).toBe('first');
    expect(second.value).toBe('second');
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/identity/auth/refresh'))).toHaveLength(1);
    expect(fetchMock.mock.calls[3][1]?.headers).toMatchObject({ Authorization: 'Bearer new-access' });
    expect(fetchMock.mock.calls[4][1]?.headers).toMatchObject({ Authorization: 'Bearer new-access' });
  });

  it('clears the session and notifies AuthProvider after refresh cannot recover 401', async () => {
    tokens.save('expired-access', 'refresh-token');
    const lost = vi.fn();
    setOnSessionLost(lost);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/private')).rejects.toMatchObject({ status: 401 });

    expect(lost).toHaveBeenCalledTimes(1);
    expect(tokens.access()).toBeNull();
    expect(tokens.refresh()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('keeps per-field validation errors from a 400 ProblemDetail', async () => {
    tokens.save('access-token', 'refresh-token');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({
      detail: 'du lieu gui len khong hop le', errors: { email: 'email khong hop le' },
    }, 400)));

    await expect(apiFetch('/residence/residents', { method: 'POST', body: {} }))
      .rejects.toMatchObject({ status: 400, errors: { email: 'email khong hop le' } });
  });

  it('ignores a non-object errors field', async () => {
    tokens.save('access-token', 'refresh-token');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ detail: 'loi', errors: ['x'] }, 400)));

    await expect(apiFetch('/x', { method: 'POST', body: {} })).rejects.toMatchObject({ errors: undefined });
  });

  it('does not replay a mutating request after a 429 response', async () => {
    tokens.save('access-token', 'refresh-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ detail: 'Quá nhiều yêu cầu' }, 429));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/billing/invoices', { method: 'POST', body: { period: '2026-11' } }))
      .rejects.toMatchObject({ status: 429, detail: 'Quá nhiều yêu cầu' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a GET once after the gateway rate limit window', async () => {
    tokens.save('access-token', 'refresh-token');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ detail: 'rate limited' }, 429))
      .mockResolvedValueOnce(jsonResponse({ items: ['ok'] }));
    vi.stubGlobal('fetch', fetchMock);
    vi.useFakeTimers();

    try {
      const request = apiFetch<{ items: string[] }>('/dashboard');
      await Promise.resolve();
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(1000);
      await expect(request).resolves.toEqual({ items: ['ok'] });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves multipart Content-Type to React Native so the boundary is generated', async () => {
    tokens.save('access-token', 'refresh-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    const form = new FormData();
    form.append('file', 'payload');

    const response = await apiFetchFormData('/residents/import', form);

    expect(response.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, options] = fetchMock.mock.calls[0];
    expect(options?.headers).toMatchObject({ Authorization: 'Bearer access-token' });
    expect(options?.headers).not.toHaveProperty('Content-Type');
    expect(options?.body).toBe(form);
  });

  it('refreshes once before downloading a binary response', async () => {
    tokens.save('expired-access', 'refresh-token');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({ accessToken: 'new-access', refreshToken: 'new-refresh' }))
      .mockResolvedValueOnce(new Response('xlsx-bytes', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const blob = await apiFetchBlob('/billing/reports/revenue.xlsx');

    expect(await blob.text()).toBe('xlsx-bytes');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][1]?.headers).toMatchObject({ Authorization: 'Bearer new-access' });
  });

  it('sends the SSE accept header and JSON payload for assistant streaming', async () => {
    tokens.save('access-token', 'refresh-token');
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('data: {"ok":true}\n\n', {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    const response = await apiFetchStream('/agent/chat/stream', { message: 'Xin chào' });
    const [, options] = fetchMock.mock.calls[0];

    expect(response.status).toBe(200);
    expect(options?.method).toBe('POST');
    expect(options?.headers).toMatchObject({
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
      Authorization: 'Bearer access-token',
    });
    expect(options?.body).toBe(JSON.stringify({ message: 'Xin chào' }));
  });

  it('refreshes an expired token before retrying native multipart upload', async () => {
    tokens.save('expired-access', 'refresh-token');
    uploadAsync
      .mockResolvedValueOnce({ status: 401, body: '' })
      .mockResolvedValueOnce({ status: 201, body: JSON.stringify({ url: '/files/ok.jpg' }) });
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ accessToken: 'new-access', refreshToken: 'new-refresh' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiUploadFile('/residence/files/upload', 'content://media/1', {
      fieldName: 'file', mimeType: 'image/jpeg',
    })).resolves.toMatchObject({ status: 201 });
    expect(uploadAsync).toHaveBeenCalledTimes(2);
    expect(createUploadTask.mock.calls[0][2].headers.Authorization).toBe('Bearer expired-access');
    expect(createUploadTask.mock.calls[1][2].headers.Authorization).toBe('Bearer new-access');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('times out a stalled native upload, cancels it and never resubmits the write', async () => {
    vi.useFakeTimers();
    tokens.save('access-token', 'refresh-token');
    uploadAsync.mockReturnValue(new Promise(() => {}));
    try {
      const request = apiUploadFile('/residence/files/upload', 'content://media/42', { fieldName: 'file', mimeType: 'image/jpeg' });
      const assertion = expect(request).rejects.toMatchObject({ status: 0, detail: expect.stringContaining('có thể đã được máy chủ xử lý') });
      await vi.advanceTimersByTimeAsync(120_000);
      await assertion;
      expect(cancelAsync).toHaveBeenCalledTimes(1);
      expect(createUploadTask).toHaveBeenCalledTimes(1);
      expect(tokens.refresh()).toBe('refresh-token');
    } finally { vi.useRealTimers(); }
  });

  it('limits a JSON body read and preserves the session when the backend stalls', async () => {
    vi.useFakeTimers();
    tokens.save('access-token', 'refresh-token');
    const stalled = new Response(new ReadableStream({ start() {} }), { status: 200 });
    const fetchMock = vi.fn().mockResolvedValue(stalled);
    vi.stubGlobal('fetch', fetchMock);
    try {
      const request = apiFetch('/billing/invoices', { timeoutMs: 1000 });
      const assertion = expect(request).rejects.toMatchObject({ status: 0 });
      await vi.advanceTimersByTimeAsync(1000);
      await assertion;
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(tokens.refresh()).toBe('refresh-token');
    } finally { vi.useRealTimers(); }
  });
});
