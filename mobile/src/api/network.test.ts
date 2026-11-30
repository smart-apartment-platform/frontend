import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors';
import { networkRequest } from './network';

afterEach(() => { vi.useRealTimers(); });

describe('mobile transport deadlines', () => {
  it('returns data and removes the deadline after success', async () => {
    vi.useFakeTimers();
    await expect(networkRequest(async () => ({ value: 42 }))).resolves.toEqual({ value: 42 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reports an offline backend without inventing an authentication failure', async () => {
    const error = await networkRequest(async () => { throw new TypeError('Network request failed'); }).catch(e => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0 });
    expect(error.detail).toContain('Không kết nối được máy chủ');
  });

  it('aborts and rejects a request that never settles, even if transport ignores abort', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const work = vi.fn((value: AbortSignal) => { signal = value; return new Promise<never>(() => {}); });
    const result = networkRequest(work, { timeoutMs: 1000 });
    const assertion = expect(result).rejects.toMatchObject({ status: 0, detail: expect.stringContaining('1 giây') });
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
    expect(signal?.aborted).toBe(true);
    expect(work).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the deadline active when headers arrive but reading the body stalls', async () => {
    vi.useFakeTimers();
    const readBody = new Promise<never>(() => {});
    const result = networkRequest(async () => { await Promise.resolve({ status: 200 }); return readBody; }, { timeoutMs: 1000 });
    const assertion = expect(result).rejects.toMatchObject({ status: 0 });
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
  });

  it('warns about uncertain write outcomes and does not replay the operation', async () => {
    vi.useFakeTimers();
    const work = vi.fn(() => new Promise<never>(() => {}));
    const result = networkRequest(work, { timeoutMs: 1000, write: true });
    const assertion = expect(result).rejects.toMatchObject({ detail: expect.stringContaining('có thể đã được máy chủ xử lý') });
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('does not start a cancelled request', async () => {
    const controller = new AbortController(); controller.abort();
    const work = vi.fn();
    await expect(networkRequest(work, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(work).not.toHaveBeenCalled();
  });

  it('propagates caller cancellation to transport and removes its timer', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    let signal: AbortSignal | undefined;
    const result = networkRequest(value => { signal = value; return new Promise<never>(() => {}); }, { signal: controller.signal });
    const assertion = expect(result).rejects.toMatchObject({ name: 'AbortError' });
    await Promise.resolve(); controller.abort();
    await assertion;
    expect(signal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
