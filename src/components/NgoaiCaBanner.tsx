import { Lock } from 'lucide-react';

/** Banner chung cho mọi màn hình bảo vệ khi ngoài ca. */
export function NgoaiCaBanner() {
  return (
    <div role="status" className="badge badge-warning" style={{ display: 'flex', alignItems: 'center', gap: '.5rem', padding: '.6rem .9rem', fontSize: '.85rem' }}>
      <Lock className="w-4 h-4" /> Ngoài ca trực — chỉ xem. Các thao tác ghi bị khóa cho tới khi bạn vào ca (khẩn cấp vẫn tiếp nhận được).
    </div>
  );
}
