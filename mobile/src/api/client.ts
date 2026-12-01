import { tokens } from './tokens';
import * as FileSystem from 'expo-file-system/legacy';
import type { FileSystemAcceptedUploadHttpMethod } from 'expo-file-system/legacy';
import { ApiError } from './errors';
import { networkRequest, UPLOAD_TIMEOUT_MS } from './network';
export { ApiError } from './errors';

/**
 * App mobile gọi thẳng gateway và dùng HTTPS trên bản triển khai.
 * Đặt EXPO_PUBLIC_API_URL trong mobile/.env.local
 * để dùng gateway phát triển; release không tự rơi về localhost/IP LAN.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://srp.taildd3051.ts.net')
  .replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
export const BASE = `${API_URL}/api/v1`;

/** Gọi khi phiên hết hiệu lực hẳn — AuthProvider đăng ký để dọn state và về màn hình đăng nhập. */
let onSessionLost: () => void = () => {};
export function setOnSessionLost(fn: () => void) {
  onSessionLost = fn;
}

/** `errors` của ProblemDetail chỉ nhận dạng object trường -> thông báo; dạng khác bỏ qua. */
function loiTheoTruong(v: unknown): Record<string, string> | undefined {
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, string> : undefined;
}

async function readError(res: Response): Promise<ApiError> {
  const fallback = res.status >= 500 ? 'Máy chủ tạm thời không phản hồi. Vui lòng thử lại sau.' : (res.statusText || 'Không xử lý được yêu cầu.');
  try {
    const body = await res.json();
    return new ApiError(res.status, body.detail || body.message || fallback, body.title, loiTheoTruong(body.errors));
  } catch {
    return new ApiError(res.status, fallback);
  }
}

/**
 * Refresh token của hệ thống XOAY VÒNG: gọi `/auth/refresh` một lần là token cũ bị xóa
 * khỏi Redis ngay. Nếu hai request cùng gặp 401 rồi cùng gọi refresh thì request thứ hai
 * chắc chắn thất bại và đá người dùng ra ngoài oan.
 *
 * Vì vậy mọi lần refresh dùng chung MỘT promise đang bay: request đến sau chờ kết quả của
 * lần đầu thay vì tự gọi thêm.
 */
let refreshing: Promise<boolean> | null = null;

function refreshOnce(): Promise<boolean> {
  if (refreshing) return refreshing;

  refreshing = networkRequest(async signal => {
    const refreshToken = tokens.refresh();
    if (!refreshToken) return false;
    const res = await fetch(`${BASE}/identity/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      signal,
    });
    if (res.status === 401 || res.status === 403) return false;
    // Rate limits and service outages do not revoke the refresh token.
    if (!res.ok) throw await readError(res);
    const data = await res.json();
    tokens.save(data.accessToken, data.refreshToken);
    return true;
  }).finally(() => { refreshing = null; });

  return refreshing;
}

type Options = {
  method?: string;
  body?: unknown;
  /** Bỏ qua header Authorization — dùng cho login/register. */
  anonymous?: boolean;
  /**
   * Header bổ sung ngoài Content-Type/Authorization (ví dụ `Idempotency-Key`). Đặt TRƯỚC
   * hai header kia trong `send()` nên không đè được chúng.
   */
  headers?: Record<string, string>;
  /** Hủy request (ví dụ hết thời gian chờ). */
  signal?: AbortSignal;
  timeoutMs?: number;
};

/**
 * Gọi API gateway. Tự gắn bearer token, tự gia hạn đúng một lần khi gặp 401.
 */
export async function apiFetch<T>(path: string, opts: Options = {}): Promise<T> {
  const { method = 'GET', body, anonymous = false, headers: extraHeaders, signal: callerSignal, timeoutMs } = opts;
  return networkRequest(async signal => {

    const send = () => {
      const headers: Record<string, string> = { ...extraHeaders };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const token = tokens.access();
      if (!anonymous && token) headers.Authorization = `Bearer ${token}`;
      const isFormData = body instanceof FormData;
      if (isFormData) delete headers['Content-Type'];
      return fetch(`${BASE}${path}`, {
        method,
        headers,
        signal,
        // Để browser tự thêm multipart boundary cho FormData. Tự set boundary
        // ở đây sẽ làm backend không đọc được hai file CCCD.
        body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      });
    };

    let res = await send();

    // Gateway giới hạn 10 req/s mỗi người dùng (burst 20): trang vừa mở bắn nhiều request một
    // lúc có thể chạm trần. GET thử lại đúng một lần sau 1 giây — lúc đó bucket đã nạp lại.
    // Không thử lại POST/PATCH/DELETE: gửi lại có thể tạo trùng (vd lập hai đơn hàng).
    if (res.status === 429 && method === 'GET') {
      await new Promise(r => setTimeout(r, 1000));
      res = await send();
    }

    // 401 có thể là token hết hạn (gia hạn được) hoặc đã bị thu hồi khi đăng xuất.
    // Thử đúng một lần. Nếu request sau refresh vẫn 401 (ví dụ identity-service vừa
    // đổi khóa JWT khi restart), phải dọn phiên ngay thay vì giữ user cũ trên màn hình.
    if (res.status === 401 && !anonymous && tokens.refresh() && await refreshOnce()) {
      res = await send();
    }

    if (res.status === 401 && !anonymous) {
      tokens.clear();
      onSessionLost();
    }

    if (!res.ok) throw await readError(res);
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  }, { signal: callerSignal, timeoutMs: timeoutMs ?? (body instanceof FormData ? 90_000 : undefined), write: method !== 'GET' && method !== 'HEAD' });
}

/**
 * GET trả về nhị phân (ví dụ PDF hóa đơn). Cùng cách gắn token và gia hạn một lần khi 401
 * như `apiFetch`, nhưng trả `Blob` thay vì `res.json()`.
 */
export async function apiFetchBlob(path: string): Promise<Blob> {
  return networkRequest(async signal => {
    const send = () => {
      const token = tokens.access();
      return fetch(`${BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal });
    };

    let res = await send();
    if (res.status === 401 && tokens.refresh() && await refreshOnce()) {
      res = await send();
    }
    if (res.status === 401) {
      tokens.clear();
      onSessionLost();
    }
    if (!res.ok) throw await readError(res);
    return res.blob();
  }, { timeoutMs: 90_000 });
}

/**
 * Gửi multipart mà không tự đặt Content-Type (React Native phải tự sinh boundary).
 * Trả nguyên Response để caller vẫn đọc được payload lỗi đặc thù, ví dụ danh sách ảnh
 * khuôn mặt bị loại; phần gắn token/refresh/đăng xuất dùng chung với các request khác.
 */
export async function apiFetchFormData(path: string, body: FormData, method = 'POST'): Promise<Response> {
  return networkRequest(async signal => {
    const send = () => {
      const token = tokens.access();
      return fetch(`${BASE}${path}`, {
        method,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body,
        signal,
      });
    };

    let res = await send();
    if (res.status === 401 && tokens.refresh() && await refreshOnce()) {
      res = await send();
    }
    if (res.status === 401) {
      tokens.clear();
      onSessionLost();
    }
    // Buffer the small JSON result inside the deadline; callers retain Response semantics.
    const bytes = await res.arrayBuffer();
    return new Response([204, 205, 304].includes(res.status) ? null : bytes, {
      status: res.status, statusText: res.statusText, headers: res.headers,
    });
  }, { timeoutMs: 90_000, write: true });
}

/**
 * POST JSON và trả nguyên `Response` (để đọc luồng SSE). Cùng cách gắn token và gia hạn một
 * lần khi 401 như `apiFetch`; caller giữ AbortSignal suốt lúc đọc SSE để hạn chế cả body.
 */
export async function apiFetchStream(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  const send = () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'text/event-stream' };
    const token = tokens.access();
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(`${BASE}${path}`, { method: 'POST', headers, body: JSON.stringify(body), signal });
  };

  let res = await send();
  if (res.status === 401 && tokens.refresh() && await refreshOnce()) {
    res = await send();
  }
  if (res.status === 401) {
    tokens.clear();
    onSessionLost();
  }
  if (!res.ok) throw await readError(res);
  return res;
}

/**
 * Upload native từ URI `file://`/`content://`.
 * `fetch(FormData)` trong Expo Go không đọc ổn định `content://`, nên ảnh và Excel
 * dùng task upload native có thể hủy khi timeout. Giữ cùng chính sách phiên với JSON/blob:
 * access token hết hạn thì refresh đúng một lần rồi gửi lại multipart.
 */
export async function apiUploadFile(
  path: string,
  uri: string,
  options: { fieldName: string; mimeType: string; method?: FileSystemAcceptedUploadHttpMethod },
): Promise<{ status: number; body: string }> {
  return networkRequest(async signal => {
    const send = async () => {
      if (signal.aborted) throw signal.reason;
      const token = tokens.access();
      const task = FileSystem.createUploadTask(`${BASE}${path}`, uri, {
        httpMethod: options.method ?? 'POST',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: options.fieldName,
        mimeType: options.mimeType,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const cancel = () => { void task.cancelAsync().catch(() => {}); };
      signal.addEventListener('abort', cancel, { once: true });
      try {
        const result = await task.uploadAsync();
        if (!result) throw new ApiError(0, 'Gửi tệp bị gián đoạn. Hãy tải lại để kiểm tra trạng thái trước khi thử lại.');
        return result;
      } finally { signal.removeEventListener('abort', cancel); }
    };

    let result = await send();
    if (result.status === 401 && tokens.refresh() && await refreshOnce()) {
      result = await send();
    }
    if (result.status === 401) {
      tokens.clear();
      onSessionLost();
    }
    return { status: result.status, body: result.body };
  }, { timeoutMs: UPLOAD_TIMEOUT_MS, write: true });
}
