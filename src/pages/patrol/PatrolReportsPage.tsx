import { ArrowRightLeft, FileSpreadsheet } from 'lucide-react';
import { PageHeader, Panel } from '../../components/ui';
import { BaoCaoPanel } from './BaoCaoPanel';
import { BanGiaoPanel } from './BanGiaoPanel';

/** ADMIN/MANAGER xem báo cáo tuần tra mọi ca. */
export function PatrolReportsPage() {
  return (
    <div className="fade-in stack-lg">
      <PageHeader
        title="Báo cáo tuần tra"
        icon={<FileSpreadsheet className="w-5 h-5" />}
        subtitle="Kết quả kiểm tra từng điểm theo ca, khu vực, bảo vệ và biên bản bàn giao ca."
      />
      <BaoCaoPanel coLoc />
      <Panel title="Biên bản bàn giao ca" icon={<ArrowRightLeft className="w-5 h-5 text-accent" />}>
        <BanGiaoPanel />
      </Panel>
    </div>
  );
}
