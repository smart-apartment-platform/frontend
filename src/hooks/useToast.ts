import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Toast tự ẩn sau 3 giây.
 *
 * Giữ timer trong ref để mỗi lần gọi huỷ timer của lần trước — nếu không, hai toast
 * liên tiếp sẽ dùng chung mốc 3 giây của toast đầu và toast sau bị cắt ngắn. Cleanup
 * khi unmount để timer không gọi setState trên component đã gỡ.
 */
export function useToast() {
  const [toast, setToast] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 3000);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { toast, showToast };
}
