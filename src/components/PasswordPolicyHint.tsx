import { CheckCircle2, Circle } from 'lucide-react';
import { quyTacMatKhau } from './passwordPolicy';

/**
 * Gợi ý chính sách mật khẩu dùng chung cho mọi form đặt mật khẩu. Truyền `username` để
 * kiểm thêm quy tắc "không trùng tên đăng nhập" (bỏ qua khi không biết tên đăng nhập).
 */
export function PasswordPolicyHint({ password, username }: { password: string; username?: string }) {
  return (
    <ul className="pw-policy" aria-label="Yêu cầu mật khẩu">
      {quyTacMatKhau(password, username).map(q => (
        <li key={q.ten} className={q.dat ? 'ok' : ''}>
          {q.dat ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
          {q.ten}
        </li>
      ))}
    </ul>
  );
}
