import { Siren } from 'lucide-react';
import { PageHeader } from '../components/ui';
import { EmergencyBoard } from '../components/emergency/EmergencyBoard';

/** Lịch sử ca khẩn cấp cho bảo vệ và quản lý. Thao tác tiếp nhận/đóng ca nằm ở banner toàn cục. */
export function EmergencyPage() {
  return <div className="fade-in stack-lg">
    <PageHeader icon={<Siren className="w-5 h-5" />} title="Khẩn cấp" subtitle="Các ca cư dân báo khẩn cấp, thời gian bảo vệ phản hồi và xử lý." />
    <EmergencyBoard />
  </div>;
}
