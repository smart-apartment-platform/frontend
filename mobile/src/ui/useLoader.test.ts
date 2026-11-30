// @vitest-environment jsdom
import { useEffect } from 'react';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useLoader } from './useLoader';

afterEach(cleanup);

describe('focused resident data loader', () => {
  it('loads once while focused and does not reload after its own state updates or rerenders', async () => {
    const load = vi.fn().mockResolvedValue([{ id: 'request-1', status: 'NEW' }]);
    const { result, rerender } = renderHook(() => {
      const loader = useLoader<{ id: string; status: string }[]>(load);
      const { reload } = loader;
      // Same reload dependency as the Expo focus effect. The cap makes the broken
      // implementation fail deterministically instead of starving the event loop.
      useEffect(() => { if (load.mock.calls.length < 3) void reload(); }, [reload]);
      return loader;
    });
    await waitFor(() => expect(result.current.loading).toBe(false));
    const reload = result.current.reload;
    rerender();
    await act(async () => { result.current.setData([{ id: 'request-2', status: 'DONE' }]); });
    expect(load).toHaveBeenCalledTimes(1);
    expect(result.current.reload).toBe(reload);
    expect(result.current.data?.[0].id).toBe('request-2');
  });

  it('stops loading after an error and only retries when explicitly requested', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('Máy chủ offline')).mockResolvedValueOnce(['recovered']);
    const { result } = renderHook(() => useLoader(load));
    await act(async () => { await result.current.reload(); });
    expect(result.current.error).toBe('Máy chủ offline');
    expect(result.current.loading).toBe(false);
    expect(load).toHaveBeenCalledTimes(1);
    await act(async () => { await result.current.reload(); });
    expect(result.current.data).toEqual(['recovered']);
    expect(result.current.error).toBeNull();
  });

  it('keeps current data visible during pull-to-refresh', async () => {
    let complete: (value: string[]) => void = () => {};
    const load = vi.fn().mockResolvedValueOnce(['old']).mockImplementationOnce(() => new Promise<string[]>(resolve => { complete = resolve; }));
    const { result } = renderHook(() => useLoader(load));
    await act(async () => { await result.current.reload(); });
    let pending: Promise<void>;
    act(() => { pending = result.current.refresh(); });
    expect(result.current.refreshing).toBe(true);
    expect(result.current.data).toEqual(['old']);
    await act(async () => { complete(['new']); await pending; });
    expect(result.current.refreshing).toBe(false);
    expect(result.current.data).toEqual(['new']);
  });

  it('does not let an older slow response overwrite the latest request', async () => {
    let finishOld: (value: string) => void = () => {};
    let finishNew: (value: string) => void = () => {};
    const load = vi.fn().mockImplementationOnce(() => new Promise<string>(resolve => { finishOld = resolve; }))
      .mockImplementationOnce(() => new Promise<string>(resolve => { finishNew = resolve; }));
    const { result } = renderHook(() => useLoader(load));
    let old: Promise<void>, recent: Promise<void>;
    act(() => { old = result.current.reload(); recent = result.current.reload(); });
    await act(async () => { finishNew('latest'); await recent; });
    await act(async () => { finishOld('stale'); await old; });
    expect(result.current.data).toBe('latest');
  });
});
