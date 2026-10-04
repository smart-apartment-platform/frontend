import { ShieldAlert } from 'lucide-react';

export function Stat({ label, value, tone = 'var(--primary-color)' }: { label: string; value: number; tone?: string }) {
  return <div className="glass-panel stat-card"><div className="stat-header"><span style={{ color: tone }}><ShieldAlert className="w-5 h-5" /></span></div><div style={{ fontSize: '1.45rem', fontWeight: 800 }}>{value}</div><span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{label}</span></div>;
}
