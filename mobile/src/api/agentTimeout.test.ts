import { afterEach, describe, expect, it, vi } from 'vitest';
import { agentApi } from './agent';

const { apiFetchStream } = vi.hoisted(() => ({ apiFetchStream: vi.fn() }));
vi.mock('./client', async () => ({ ApiError: (await import('./errors')).ApiError, apiFetch: vi.fn(), apiFetchStream }));
afterEach(() => { vi.useRealTimers(); });

describe('assistant streaming connection', () => {
  it('ends a stalled SSE body and aborts its transport after two minutes', async () => {
    vi.useFakeTimers();
    apiFetchStream.mockResolvedValue(new Response(new ReadableStream({ start() {} }), {
      headers: { 'Content-Type': 'text/event-stream' },
    }));
    const request = agentApi.chatStream(null, 'Doanh thu kỳ này thế nào?', {});
    const assertion = expect(request).rejects.toMatchObject({ status: 0, detail: expect.stringContaining('120 giây') });
    await vi.advanceTimersByTimeAsync(120_000);
    await assertion;
    expect(apiFetchStream).toHaveBeenCalledTimes(1);
    expect(apiFetchStream.mock.calls[0][2].aborted).toBe(true);
  });
});
