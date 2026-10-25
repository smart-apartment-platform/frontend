import type { ReactNode } from 'react';
import { Badge, EmptyState, PageHeader as SharedPageHeader, Panel as SharedPanel } from '../../components/ui';

/**
 * Khung, nhãn trạng thái và chỗ trống cho các màn cư dân. Giữ nguyên API cũ nhưng vẽ bằng bộ
 * component chung (components/ui) để giao diện cư dân đồng bộ với phần còn lại.
 */
export function Panel({ children, title, icon, actions }: { children: ReactNode; title?: string; icon?: ReactNode; actions?: ReactNode }) {
  return <SharedPanel title={title} icon={icon} actions={actions}>{children}</SharedPanel>;
}
export function Status({ children, tone = 'primary' }: { children: ReactNode; tone?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral' }) { return <Badge tone={tone}>{children}</Badge>; }
export function Empty({ children, icon, action }: { children: ReactNode; icon?: ReactNode; action?: ReactNode }) { return <EmptyState icon={icon} title={children} action={action} />; }

/** Tiêu đề trang cư dân: tên màn + dòng phụ, nút (nếu có) nằm bên phải. */
export function PageHeader({ title, sub, actions, icon }: { title: string; sub?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  return <SharedPageHeader title={title} subtitle={sub} actions={actions} icon={icon} />;
}
