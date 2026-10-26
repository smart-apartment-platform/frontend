import { useOutletContext } from 'react-router-dom';
import type { AccessEvent, SecurityIncident } from '../../api/access';
import { ApiError } from '../../api/client';

/**
 * Layout truyền xuống mọi tab: tín hiệu làm mới + cách báo thông điệp (toast) + cờ chỉ xem.
 * `chiXem` = ban quản lý hoặc bảo vệ ngoài ca; `ngoaiCa` chỉ phần khóa theo ca — tab nào bật thao
 * tác theo quyền chi tiết thì dùng `ngoaiCa || !co('<MÃ>')` thay cho `chiXem`.
 */
export type SecurityOutlet = { refreshKey: number; notify: (text: string, kind?: 'ok' | 'error') => void; chiXem: boolean; ngoaiCa: boolean };
export function useSecurityOutlet() { return useOutletContext<SecurityOutlet>(); }

export function errorText(error: unknown) { return error instanceof ApiError ? error.detail : 'Không kết nối được máy chủ.'; }
export function timeText(value: string) { return new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }); }
export function decisionText(value: AccessEvent['decision']) { return value === 'ALLOWED' ? 'Đã cho phép' : 'Đã từ chối'; }
export function statusText(value: SecurityIncident['status']) { return { OPEN: 'Mới', INVESTIGATING: 'Đang xử lý', RESOLVED: 'Đã xử lý', DISMISSED: 'Bỏ qua' }[value]; }
export function subjectTypeText(value: AccessEvent['subjectType']) { return { RESIDENT: 'Cư dân', VEHICLE: 'Phương tiện', VISITOR: 'Khách', SHIPPER: 'Shipper', STAFF: 'Nhân viên' }[value] ?? value; }

/** Màu huy hiệu theo trạng thái sự cố: mới = đỏ, đang xử lý = vàng, đã đóng = trung tính. */
export function statusTone(value: SecurityIncident['status']): 'danger' | 'warning' | 'success' | 'neutral' { return value === 'OPEN' ? 'danger' : value === 'INVESTIGATING' ? 'warning' : value === 'RESOLVED' ? 'success' : 'neutral'; }
