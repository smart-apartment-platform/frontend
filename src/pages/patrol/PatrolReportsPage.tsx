import { FileSpreadsheet } from 'lucide-react';
import { BaoCaoPanel } from './BaoCaoPanel';
import { BanGiaoPanel } from './BanGiaoPanel';

/** ADMIN/MANAGER xem báo cáo tuần tra mọi ca. */
export function PatrolReportsPage() {
  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <h1 style={{ display: 'flex', alignItems: 'center', gap: '.6rem', fontSize: '1.4rem' }}>
        <FileSpreadsheet className="w-5 h-5" /> Báo cáo tuần tra
      </h1>
      <section className="glass-panel" style={{ padding: '1.25rem' }}><BaoCaoPanel coLoc /></section>
      <h2 style={{ fontSize: '1.1rem' }}>Biên bản bàn giao ca</h2>
      <section className="glass-panel" style={{ padding: '1.25rem' }}><BanGiaoPanel /></section>
    </div>
  );
}
