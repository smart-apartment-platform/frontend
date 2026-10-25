import { CheckCircle2, Clock, ShieldCheck, ShieldX } from 'lucide-react';
import '../../styles/security.css';

export type VerdictTone = 'allow' | 'deny' | 'pending' | 'neutral';

const ICON = { allow: CheckCircle2, deny: ShieldX, pending: Clock, neutral: ShieldCheck };

/**
 * Khối kết quả lớn cho bảo vệ (quét mặt / QR / xác minh): màu + icon + chữ in hoa đọc được từ xa.
 * `score` là độ tin cậy 0..1; `actions` đặt các nút lớn Cho vào / Từ chối ngay dưới.
 */
export function Verdict({ tone, title, name, meta, score, scoreLabel = 'độ tin cậy', icon, actions, compact, children }: {
  tone: VerdictTone; title: React.ReactNode; name?: React.ReactNode; meta?: React.ReactNode;
  score?: number | null; scoreLabel?: string; icon?: React.ReactNode; actions?: React.ReactNode; compact?: boolean; children?: React.ReactNode;
}) {
  const Icon = ICON[tone];
  return (
    <div className={`verdict verdict-${tone}${compact ? ' verdict-compact' : ''}`} role="status">
      {icon ?? <Icon aria-hidden />}
      <div className="verdict-body">
        <div className="verdict-title">{title}</div>
        {name && <div className="verdict-name">{name}</div>}
        {meta && <div className="verdict-sub">{meta}</div>}
        {children}
      </div>
      {score != null && <div className="verdict-score">{(score * 100).toFixed(0)}%<small>{scoreLabel}</small></div>}
      {actions && <div className="verdict-actions">{actions}</div>}
    </div>
  );
}
