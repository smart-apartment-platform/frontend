import { EmergencyBoard } from '../components/emergency/EmergencyBoard';

/** Lịch sử ca khẩn cấp cho bảo vệ và quản lý. Thao tác tiếp nhận/đóng ca nằm ở banner toàn cục. */
export function EmergencyPage() {
  return <div className="fade-in" style={{ display: 'grid', gap: '1.25rem' }}>
    <div><h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '.25rem' }}>Khẩn cấp</h1><p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Các ca cư dân báo khẩn cấp, thời gian bảo vệ phản hồi và xử lý.</p></div>
    <EmergencyBoard />
  </div>;
}
