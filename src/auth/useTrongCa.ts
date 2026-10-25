import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import { patrolGuardApi } from '../api/patrol';

const CHU_KY_MS = 60_000;

/**
 * Ban quản lý (MANAGER không kèm SECURITY/ADMIN) chỉ XEM cảnh báo, sự cố, lịch sử ra vào:
 * gateway mở GET các API này cho MANAGER, mọi lệnh ghi vẫn chỉ dành cho bảo vệ.
 */
export function laBanQuanLyChiXem(roles: string[]): boolean {
  return roles.includes('MANAGER') && !roles.includes('SECURITY') && !roles.includes('ADMIN');
}

/**
 * Cờ chỉ xem cho nhóm màn hình bảo vệ.
 * - Ban quản lý: luôn chỉ xem (`banQuanLy = true`).
 * - Bảo vệ ngoài ca chỉ xem (spec Q5). Chỉ người CHỈ có SECURITY mới bị khóa; lỗi khi hỏi thì
 *   không khóa giao diện — gateway vẫn chặn thật, đây chỉ để nút hiện đúng trạng thái.
 */
export function useTrongCa(): { chiXem: boolean; banQuanLy: boolean } {
  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const banQuanLy = laBanQuanLyChiXem(roles);
  const apDung = roles.includes('SECURITY') && !roles.includes('ADMIN') && !roles.includes('MANAGER');
  const [ngoaiCa, setNgoaiCa] = useState(false);

  useEffect(() => {
    if (!apDung) { setNgoaiCa(false); return; }
    let huy = false;
    const tai = async () => {
      try {
        const k = await patrolGuardApi.trongCa();
        if (!huy) setNgoaiCa(k.batBuoc && !k.dangTrongCa);
      } catch {
        if (!huy) setNgoaiCa(false);
      }
    };
    void tai();
    const id = window.setInterval(() => void tai(), CHU_KY_MS);
    return () => { huy = true; window.clearInterval(id); };
  }, [apDung]);

  return { chiXem: banQuanLy || ngoaiCa, banQuanLy };
}
