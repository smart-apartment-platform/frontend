import { afterEach, describe, expect, it, vi } from 'vitest';
import { authApi } from './auth';
import { ApiError } from './client';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));

vi.mock('./client', () => ({
  BASE: 'http://qa.test/api/v1',
  apiFetch,
  ApiError: class MockApiError extends Error {
    readonly status: number;
    readonly detail: string;
    readonly title?: string;
    constructor(status: number, detail: string, title?: string) {
      super(detail);
      this.status = status;
      this.detail = detail;
      this.title = title;
    }
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('public authentication API contract', () => {
  it('stops waiting for an offline/stalled login after twenty seconds', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockReturnValue(new Promise(() => {}));
    vi.stubGlobal('fetch', fetchMock);
    const request = authApi.login('qa-user', 'secret');
    const assertion = expect(request).rejects.toMatchObject({ status: 0, detail: expect.stringContaining('20 giây') });
    await vi.advanceTimersByTimeAsync(20_000);
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
  });
  it('parses login tokens without sending an Authorization header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      accessToken: 'access',
      refreshToken: 'refresh',
      tokenType: 'Bearer',
      expiresIn: 900,
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(authApi.login('qa-user', 'secret')).resolves.toMatchObject({ accessToken: 'access' });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/identity/auth/login'),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'qa-user', password: 'secret' }),
      }),
    );
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('treats a wrong password as a normal 401 without lockout metadata', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      title: 'Unauthorized', detail: 'Sai mật khẩu',
    }), { status: 401, statusText: 'Unauthorized' })));

    const error = await authApi.login('qa-user', 'wrong').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, detail: 'Sai mật khẩu' });
  });

  it('preserves gateway rate-limit errors as 429', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      detail: 'Vượt giới hạn request',
    }), { status: 429, statusText: 'Too Many Requests' })));

    await expect(authApi.login('qa-user', 'secret')).rejects.toMatchObject({ status: 429, detail: 'Vượt giới hạn request' });
  });

  it('treats forgot-password 202 and reset-password 204 as successful empty responses', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 202 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(authApi.forgotPassword('qa@example.test')).resolves.toBeUndefined();
    await expect(authApi.resetPassword('reset-token', 'NewPass123!')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
