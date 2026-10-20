import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { KhuVucTab } from './KhuVucTab';
import { CaTrucTab } from './CaTrucTab';
import { PhanCongTab } from './PhanCongTab';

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
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <h1 style={{ display: 'flex', alignItems: 'center', gap: '.6rem', fontSize: '1.4rem' }}>
        <ClipboardCheck className="w-5 h-5" /> Ca trực & tuần tra
        {chiXem && <span className="badge badge-warning" style={{ fontSize: '.7rem' }}>Chỉ xem</span>}
      </h1>
      <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
        {TABS.map(t => (
          <button key={t.id} type="button" className={`btn ${tab === t.id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      <section className="glass-panel" style={{ padding: '1.25rem' }}>
        {tab === 'khu-vuc' && <KhuVucTab chiXem={chiXem} />}
        {tab === 'ca' && <CaTrucTab chiXem={chiXem} />}
        {tab === 'phan-cong' && <PhanCongTab chiXem={chiXem} />}
      </section>
    </div>
  );
}
