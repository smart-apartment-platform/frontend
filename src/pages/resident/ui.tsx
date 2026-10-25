import type { ReactNode } from 'react';

/** Khung, nhãn trạng thái và chỗ trống dùng chung cho các màn cư dân. */
export function Panel({ children, title, icon }: { children: ReactNode; title?: string; icon?: ReactNode }) { return <section className="glass-panel" style={{ padding: '1.25rem' }}>{title && <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}>{icon}{title}</h2>}{children}</section>; }
export function Status({ children, tone = 'primary' }: { children: ReactNode; tone?: 'primary' | 'success' | 'warning' | 'danger' }) { return <span className={`badge badge-${tone}`}>{children}</span>; }
export function Empty({ children }: { children: ReactNode }) { return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>{children}</div>; }

/** Tiêu đề trang cư dân: tên màn + dòng phụ, nút (nếu có) nằm bên phải. */
export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return <div className="page-header"><div><h1 style={{ marginBottom: '.25rem' }}>{title}</h1>{sub && <p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>{sub}</p>}</div>{actions}</div>;
}
