import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus, Users } from 'lucide-react';
import { hoGiaDinhApi, type HoGiaDinhView } from '../../api/hoGiaDinh';
import { Empty, PageHeader } from './ui';
import { loi, ngay, quanHe } from './hoGiaDinhNhan';

/** Danh sách sổ hộ: mỗi người một dòng, bấm vào để xem và thao tác ở trang chi tiết. */
export function ResidentHouseholdPage() {
  const [ho, setHo] = useState<HoGiaDinhView | null>(null);
  const [loiTai, setLoiTai] = useState('');

  useEffect(() => { hoGiaDinhApi.xem().then(setHo).catch(err => setLoiTai(loi(err, 'Không tải được hộ gia đình.'))); }, []);

  return <div className="fade-in">
    <PageHeader
      title="Thành viên hộ"
      sub={ho ? `Căn hộ ${ho.apartmentCode} · ${ho.members.length} người` : undefined}
      actions={ho?.laChuHo && <Link to="/resident/ho-gia-dinh/them" className="btn btn-primary" style={{ textDecoration: 'none' }}><Plus className="w-4 h-4" /> Thêm thành viên</Link>}
    />
    <section className="glass-panel" style={{ padding: '.5rem 1.25rem' }}>
      {loiTai && <div style={{ color: 'var(--danger-color)', padding: '1rem 0' }}>{loiTai}</div>}
      {!ho && !loiTai && <Empty>Đang tải…</Empty>}
      {ho && !ho.members.length && <Empty><Users className="w-6 h-6" style={{ margin: '0 auto .5rem' }} />Chưa có thành viên hộ gia đình.</Empty>}
      {ho?.members.map(m => <Link key={m.memberId} to={`/resident/ho-gia-dinh/${m.memberId}`} style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.8rem 0', borderBottom: '1px solid var(--surface-border)', color: 'inherit', textDecoration: 'none' }}>
        <div className="avatar" style={{ display: 'grid', placeItems: 'center', background: 'var(--primary-color)', color: 'white', flexShrink: 0 }}>{m.fullName.charAt(0)}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b>{m.fullName}</b>{m.laToi && <small style={{ color: 'var(--text-muted)' }}> (tôi)</small>}
          <div style={{ display: 'flex', gap: '.35rem', flexWrap: 'wrap', marginTop: '.25rem' }}>
            {m.isHead && <span className="badge badge-primary">Chủ hộ</span>}
            {m.coTaiKhoan && <span className="badge badge-success">Có tài khoản</span>}
            <span className={`badge badge-${m.soAnhKhuonMat > 0 ? 'success' : 'warning'}`}>{m.soAnhKhuonMat > 0 ? `${m.soAnhKhuonMat} ảnh khuôn mặt` : 'Chưa có khuôn mặt'}</span>
          </div>
          <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '.25rem' }}>{quanHe(m)} · {ngay(m.dob)}</small>
        </div>
        <ChevronRight className="w-5 h-5" style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
      </Link>)}
    </section>
  </div>;
}
