import { useOutletContext } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import type { AccessEvent, SecurityIncident } from '../../api/access';
import { ApiError } from '../../api/client';

/** Layout truyền xuống mọi tab: tín hiệu làm mới + cách báo thông điệp lên dải chung. */
export type SecurityOutlet = { refreshKey: number; notify: (text: string, kind?: 'ok' | 'error') => void };
export function useSecurityOutlet() { return useOutletContext<SecurityOutlet>(); }

export function errorText(error: unknown) { return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.'; }
export function timeText(value: string) { return new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }); }
export function decisionText(value: AccessEvent['decision']) { return value === 'ALLOWED' ? 'Đã cho phép' : 'Đã từ chối'; }
export function statusText(value: SecurityIncident['status']) { return { OPEN: 'Mới', INVESTIGATING: 'Đang xử lý', RESOLVED: 'Đã xử lý', DISMISSED: 'Bỏ qua' }[value]; }
export function subjectTypeText(value: AccessEvent['subjectType']) { return { RESIDENT: 'Cư dân', VEHICLE: 'Phương tiện', VISITOR: 'Khách', SHIPPER: 'Shipper', STAFF: 'Nhân viên' }[value] ?? value; }
export function localDateValue() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; }

export function Stat({ label, value, tone = 'var(--primary-color)' }: { label: string; value: number; tone?: string }) {
  return <div className="glass-panel stat-card"><div className="stat-header"><span style={{ color: tone }}><ShieldAlert className="w-5 h-5" /></span></div><div style={{ fontSize: '1.45rem', fontWeight: 800 }}>{value}</div><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{label}</span></div>;
}

/** Khung chung của một khối trong tab — cùng style các section cũ. */
export const panelStyle = { padding: '1.25rem' } as const;
export const h2Style = { display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.35rem' } as const;
