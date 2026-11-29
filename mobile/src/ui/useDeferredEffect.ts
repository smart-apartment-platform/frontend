import { useEffect, type DependencyList } from 'react';

/**
 * Chạy một effect sau khi React đã hoàn tất lượt render hiện tại.
 *
 * Các màn hình tải dữ liệu từ API thường phải cập nhật state ngay sau khi
 * mount. Đưa callback sang macrotask tránh render dây chuyền trong effect,
 * đồng thời vẫn hủy được callback khi màn hình bị tháo trước lúc chạy.
 */
export function useDeferredEffect(effect: () => void | (() => void), deps: DependencyList) {
  useEffect(() => {
    let cleanup: void | (() => void);
    const timer = setTimeout(() => {
      cleanup = effect();
    }, 0);
    return () => {
      clearTimeout(timer);
      cleanup?.();
    };
    // Danh sách phụ thuộc được truyền từ caller để giữ nguyên ngữ nghĩa của effect gốc.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
