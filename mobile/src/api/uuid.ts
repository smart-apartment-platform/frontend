/**
 * UUID cho Idempotency-Key trong phiên mobile.
 *
 * Không dùng cho mã hóa/chữ ký hay dữ liệu nhạy cảm. Expo Go trên một số bản
 * native không nạp được ExpoCrypto dù bundle vẫn hợp lệ; Web Crypto là đủ cho
 * khóa chống bấm lặp, còn fallback giữ tính duy nhất thực tế trong một phiên.
 */
export function randomUUID(): string {
  const webCrypto = globalThis.crypto as { randomUUID?: () => string } | undefined;
  if (webCrypto?.randomUUID) return webCrypto.randomUUID();

  const now = Date.now().toString(16).padStart(12, '0');
  const random = Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  const hex = `${now}${random}`.slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
