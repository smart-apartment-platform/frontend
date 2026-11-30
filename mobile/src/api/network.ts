import { ApiError } from './errors';

export const REQUEST_TIMEOUT_MS = 30_000;
export const UPLOAD_TIMEOUT_MS = 120_000;
export const ASSISTANT_TIMEOUT_MS = 120_000;

type NetworkOptions = { signal?: AbortSignal; timeoutMs?: number; write?: boolean };
const cancelled = () => Object.assign(new Error('Đã hủy yêu cầu.'), { name: 'AbortError' });
const uncertainWrite = ' Yêu cầu có thể đã được máy chủ xử lý. Hãy tải lại để kiểm tra trước khi thử lại.';

/** Deadline includes reading the response body. A timed-out write is never replayed here. */
export async function networkRequest<T>(work: (signal: AbortSignal) => Promise<T>, options: NetworkOptions = {}): Promise<T> {
  if (options.signal?.aborted) throw options.signal.reason ?? cancelled();
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  let interrupt: (reason: unknown) => void = () => {};
  const interrupted = new Promise<never>((_, reject) => { interrupt = reject; });
  const onAbort = () => {
    const reason = options.signal?.reason ?? cancelled();
    interrupt(reason);
    controller.abort(reason);
  };
  const timer = setTimeout(() => {
    const error = new ApiError(0, `Máy chủ không phản hồi sau ${Math.ceil(timeoutMs / 1000)} giây.${options.write ? uncertainWrite : ' Vui lòng thử lại sau.'}`);
    interrupt(error);
    controller.abort(error);
  }, timeoutMs);
  options.signal?.addEventListener('abort', onAbort, { once: true });
  try {
    return await Promise.race([
      Promise.resolve().then(() => {
        if (controller.signal.aborted) throw controller.signal.reason ?? cancelled();
        return work(controller.signal);
      }),
      interrupted,
    ]);
  } catch (error) {
    if (options.signal?.aborted) throw options.signal.reason ?? cancelled();
    if (error instanceof ApiError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof TypeError || /network|failed to connect|unable to resolve host|SSL|TLS|ECONN|socket|connection.*(closed|reset|abort)/i.test(message)) {
      throw new ApiError(0, `Không kết nối được máy chủ. Kiểm tra Internet và thử lại sau.${options.write ? uncertainWrite : ''}`);
    }
    // Keep local file/provider errors distinguishable, so pre-upload URI fallback still works.
    throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onAbort);
  }
}
