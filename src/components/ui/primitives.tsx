import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { CountingNumber } from './CountingNumber';
import { tachSo } from './countingFormat';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, Search, X } from 'lucide-react';

export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

/** Tiêu đề trang: thay cho các khối <div className="page-header"> tự dựng ở từng trang. */
export function PageHeader({ title, subtitle, icon, actions }: { title: React.ReactNode; subtitle?: React.ReactNode; icon?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="page-header">
      <div className="row page-title">
        {icon && <span className="page-title-icon">{icon}</span>}
        <div>
          <h1>{title}</h1>
          {subtitle && <div className="page-subtitle">{subtitle}</div>}
        </div>
      </div>
      {actions && <div className="header-actions">{actions}</div>}
    </div>
  );
}

/** Khung nội dung có tiêu đề. `flush` = bỏ padding thân (cho bảng sát mép). */
export function Panel({ title, icon, actions, footer, flush, className = '', children }: { title?: React.ReactNode; icon?: React.ReactNode; actions?: React.ReactNode; footer?: React.ReactNode; flush?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <section className={`panel ui-enter ${className}`}>
      {(title || actions) && (
        <div className="panel-header">
          {title && <h2>{icon}{title}</h2>}
          {actions && <div className="panel-actions">{actions}</div>}
        </div>
      )}
      {flush ? children : <div className="panel-body">{children}</div>}
      {footer && <div className="panel-footer">{footer}</div>}
    </section>
  );
}

export function Badge({ tone = 'primary', dot, children }: { tone?: Tone; dot?: boolean; children: React.ReactNode }) {
  return <span className={`badge badge-${tone}`}>{dot && <span className="dot" />}{children}</span>;
}

export function EmptyState({ icon, title, description, action }: { icon?: React.ReactNode; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty-state ui-enter">
      {icon && <div className="empty-icon">{icon}</div>}
      <div className="empty-title">{title}</div>
      {description && <div className="empty-desc">{description}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Đang tải dữ liệu…' }: { label?: string }) {
  return <div className="loading-state ui-enter" role="status"><Loader2 className="w-5 h-5 spin" />{label}</div>;
}

/** Khung xám nhấp nháy giữ chỗ khi đang tải; `lines` dòng chữ giả. */
export function Skeleton({ lines = 3, height }: { lines?: number; height?: number | string }) {
  if (height) return <div className="skeleton" style={{ height }} />;
  return <div>{Array.from({ length: lines }, (_, i) => <div key={i} className="skeleton skeleton-text" style={{ width: `${90 - i * 12}%` }} />)}</div>;
}

const ALERT_ICON = { danger: AlertCircle, warning: AlertTriangle, success: CheckCircle2, info: Info };
/** Thông báo nằm trong trang (lỗi tải dữ liệu, cảnh báo…). Thông báo thoáng qua thì dùng useToast. */
export function Alert({ tone = 'info', title, children, onClose, action }: { tone?: 'danger' | 'warning' | 'success' | 'info'; title?: React.ReactNode; children?: React.ReactNode; onClose?: () => void; action?: React.ReactNode }) {
  const Icon = ALERT_ICON[tone];
  return (
    <div className={`alert alert-${tone} ui-enter`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon />
      <div className="alert-body">
        {title && <div className="alert-title">{title}</div>}
        {children}
      </div>
      {action}
      {onClose && <button type="button" className="btn-icon" style={{ padding: '.15rem' }} onClick={onClose} aria-label="Đóng"><X className="w-4 h-4" /></button>}
    </div>
  );
}

/** Thẻ số liệu. Có `to` thì cả thẻ là link dẫn tới trang chi tiết. `value` là số / chuỗi số ("1.850.000 đ") thì đếm dần tới giá trị. */
export function StatCard({ icon, label, value, hint, tone = 'primary', to }: { icon?: React.ReactNode; label: React.ReactNode; value: React.ReactNode; hint?: React.ReactNode; tone?: Exclude<Tone, 'neutral'>; to?: string }) {
  const so = useMemo(() => tachSo(value), [value]);
  const body = <>
    <div className="stat-header">
      <span className="stat-label">{label}</span>
      {icon && <span className={`stat-icon ${tone === 'primary' ? '' : tone}`}>{icon}</span>}
    </div>
    <div className="stat-value tabular">{so ? <CountingNumber value={so} text={String(value)} /> : value}</div>
    {hint && <div className="stat-hint">{hint}</div>}
  </>;
  return to ? <Link to={to} className="panel stat-card">{body}</Link> : <div className="panel stat-card">{body}</div>;
}

export function SearchBox({ value, onChange, placeholder = 'Tìm kiếm…', label }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string }) {
  return (
    <div className="search-box">
      <Search />
      <input className="form-input" type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={label ?? placeholder} />
    </div>
  );
}

/** Nhãn + ô nhập + lỗi/gợi ý. Truyền ô nhập làm children. */
export function Field({ label, htmlFor, required, error, hint, className = '', children }: { label: React.ReactNode; htmlFor?: string; required?: boolean; error?: React.ReactNode; hint?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <div className={`form-group ${className}`}>
      <label className="form-label" htmlFor={htmlFor}>{label}{required && <span className="required">*</span>}</label>
      {children}
      {error ? <div className="form-error">{error}</div> : hint && <div className="form-hint">{hint}</div>}
    </div>
  );
}
