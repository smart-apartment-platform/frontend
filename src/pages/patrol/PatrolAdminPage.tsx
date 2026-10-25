import { useState } from 'react';
import { ClipboardCheck, Eye } from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { Badge, PageHeader } from '../../components/ui';
import { KhuVucTab } from './KhuVucTab';
import { CaTrucTab } from './CaTrucTab';
import { PhanCongTab } from './PhanCongTab';
import '../../styles/tuan-tra.css';

type Tab = 'khu-vuc' | 'ca' | 'phan-cong';

const TABS: { id: Tab; label: string }[] = [
  { id: 'khu-vuc', label: 'Khu vực & điểm kiểm tra' },
  { id: 'ca', label: 'Ca trực' },
  { id: 'phan-cong', label: 'Phân công' },
];

/** ADMIN cấu hình; MANAGER chỉ xem (gateway chặn ghi). */
export function PatrolAdminPage() {
  const { user } = useAuth();
  const chiXem = !(user?.roles ?? []).includes('ADMIN');
  const [tab, setTab] = useState<Tab>('khu-vuc');

  return (
    <div className="fade-in stack-lg">
      <PageHeader
        title="Ca trực & tuần tra"
        icon={<ClipboardCheck className="w-5 h-5" />}
        subtitle="Khu vực, điểm kiểm tra, ca trực và lịch phân công bảo vệ theo tuần."
        actions={chiXem && <Badge tone="warning"><Eye className="w-3 h-3" /> Chỉ xem — chỉ quản trị viên được sửa</Badge>}
      />
      <div className="tabs tt-tabs" role="tablist" aria-label="Cấu hình tuần tra">
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === 'khu-vuc' && <KhuVucTab chiXem={chiXem} />}
        {tab === 'ca' && <CaTrucTab chiXem={chiXem} />}
        {tab === 'phan-cong' && <PhanCongTab chiXem={chiXem} />}
      </div>
    </div>
  );
}
