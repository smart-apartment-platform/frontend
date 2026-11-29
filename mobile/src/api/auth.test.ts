import { afterEach, describe, expect, it, vi } from 'vitest';
import { authApi, LoginError } from './auth';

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
});

describe('public authentication API contract', () => {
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

  it('preserves remaining attempts from a bad-password response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      title: 'Unauthorized', detail: 'Sai mật khẩu', remainingAttempts: 2,
    }), { status: 401, statusText: 'Unauthorized' })));

    const error = await authApi.login('qa-user', 'wrong').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LoginError);
    expect(error).toMatchObject({ status: 401, detail: 'Sai mật khẩu', remainingAttempts: 2 });
  });

  it('preserves the lock deadline from a locked-account response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      detail: 'Tài khoản đang bị khóa', lockedUntil: '2026-11-29T10:15:00Z',
    }), { status: 423, statusText: 'Locked' })));

    await expect(authApi.login('qa-user', 'secret')).rejects.toMatchObject({
      status: 423,
      lockedUntil: '2026-11-29T10:15:00Z',
    });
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
