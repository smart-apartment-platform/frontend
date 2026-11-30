import { useCallback, useEffect, useRef, useState } from 'react';

/** Shared loader. Keep callbacks stable so focus effects do not restart after state updates. */
export function useLoader<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  useEffect(() => () => { latest.current += 1; }, []);

  const run = useCallback(async (pull: boolean) => {
    const request = ++latest.current;
    if (pull) setRefreshing(true); else setLoading(true);
    try {
      const value = await load();
      if (request === latest.current) { setData(value); setError(null); }
    } catch (e) {
      if (request === latest.current) setError(e instanceof Error ? e.message : 'Không tải được dữ liệu.');
    } finally {
      if (request === latest.current) { setLoading(false); setRefreshing(false); }
    }
  }, [load]);

  const reload = useCallback(() => run(false), [run]);
  const refresh = useCallback(() => run(true), [run]);
  return { data, setData, error, loading, refreshing, reload, refresh };
}
