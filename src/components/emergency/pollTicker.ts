/**
 * Nhịp định kỳ chạy trong Web Worker riêng: timer của dedicated worker không bị Chrome
 * giãn nhịp khi tab ẩn lâu (intensive throttling), khác với setInterval trên luồng chính.
 * Trả về hàm dừng. Không có Worker thì rơi về window.setInterval.
 */
export function startTicker(ms: number, onTick: () => void): () => void {
  if (typeof Worker !== 'undefined') {
    try {
      const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }));
      try {
        const worker = new Worker(url);
        let fallbackId: number | undefined;
        worker.onmessage = () => onTick();
        // Worker có thể hỏng SAU khi tạo (ví dụ CSP chặn blob:) — khi đó không có lỗi đồng bộ
        // để bắt ở trên. Banner ngừng poll im lặng là tệ nhất, nên chuyển sang setInterval.
        worker.onerror = () => { worker.terminate(); fallbackId ??= window.setInterval(onTick, ms); };
        return () => { worker.terminate(); URL.revokeObjectURL(url); if (fallbackId !== undefined) window.clearInterval(fallbackId); };
      } catch { URL.revokeObjectURL(url); }
    } catch { /* rơi về setInterval */ }
  }
  const id = window.setInterval(onTick, ms);
  return () => window.clearInterval(id);
}
