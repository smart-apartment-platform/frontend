import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import { patrolGuardApi } from '../api/patrol';

const CHU_KY_MS = 60_000;

/**
 * Bảo vệ ngoài ca chỉ xem (spec Q5). Chỉ người CHỈ có SECURITY mới bị khóa; lỗi khi hỏi thì
 * không khóa giao diện — gateway vẫn chặn thật, đây chỉ để nút hiện đúng trạng thái.
 */
export function useTrongCa(): { chiXem: boolean } {
  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const apDung = roles.includes('SECURITY') && !roles.includes('ADMIN') && !roles.includes('MANAGER');
  const [chiXem, setChiXem] = useState(false);

  useEffect(() => {
    if (!apDung) { setChiXem(false); return; }
    let huy = false;
    const tai = async () => {
      try {
        const k = await patrolGuardApi.trongCa();
        if (!huy) setChiXem(k.batBuoc && !k.dangTrongCa);
      } catch {
        if (!huy) setChiXem(false);
      }
    };
    void tai();
    const id = window.setInterval(() => void tai(), CHU_KY_MS);
    return () => { huy = true; window.clearInterval(id); };
  }, [apDung]);

  return { chiXem };
}
