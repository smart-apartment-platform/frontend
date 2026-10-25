import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus, RefreshCw, Users } from 'lucide-react';
import { hoGiaDinhApi, type HoGiaDinhView } from '../../api/hoGiaDinh';
import { Alert, Badge, EmptyState, LoadingState, Panel } from '../../components/ui';
import { PageHeader } from './ui';
import { loi, ngay, quanHe } from './hoGiaDinhNhan';
import '../../styles/cu-dan.css';

/** Danh sách sổ hộ: mỗi người một dòng, bấm vào để xem và thao tác ở trang chi tiết. */
export function ResidentHouseholdPage() {
  const [ho, setHo] = useState<HoGiaDinhView | null>(null);
  const [loiTai, setLoiTai] = useState('');

  const tai = () => { setLoiTai(''); hoGiaDinhApi.xem().then(setHo).catch(err => setLoiTai(loi(err, 'Không tải được hộ gia đình.'))); };
  useEffect(tai, []);

  return <div className="fade-in stack-lg">
    <PageHeader
      title="Thành viên hộ"
      icon={<Users className="w-5 h-5" />}
      sub={ho ? `Căn hộ ${ho.apartmentCode} · ${ho.members.length} người` : undefined}
      actions={ho?.laChuHo && <Link to="/resident/ho-gia-dinh/them" className="btn btn-primary"><Plus className="w-4 h-4" /> Thêm thành viên</Link>}
    />
    {loiTai && <Alert tone="danger" action={<button type="button" className="btn btn-secondary btn-sm" onClick={tai}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>{loiTai}</Alert>}
    <Panel>
      {!ho && !loiTai && <LoadingState label="Đang tải sổ hộ…" />}
      {ho && !ho.members.length && <EmptyState icon={<Users className="w-5 h-5" />} title="Chưa có thành viên hộ gia đình"
        action={ho.laChuHo && <Link to="/resident/ho-gia-dinh/them" className="btn btn-primary btn-sm"><Plus className="w-4 h-4" /> Thêm thành viên</Link>} />}
      {ho?.members.map(m => <Link key={m.memberId} to={`/resident/ho-gia-dinh/${m.memberId}`} className="list-row cd-link-row">
        <span className="cd-dot-icon" aria-hidden>{m.fullName.charAt(0)}</span>
        <div className="flex-1 stack-sm gap-1">
          <div><b>{m.fullName}</b>{m.laToi && <span className="text-xs text-muted"> (tôi)</span>}</div>
          <div className="row gap-1">
            {m.isHead && <Badge tone="primary">Chủ hộ</Badge>}
            {m.coTaiKhoan && <Badge tone="success">Có tài khoản</Badge>}
            <Badge tone={m.soAnhKhuonMat > 0 ? 'success' : 'warning'}>{m.soAnhKhuonMat > 0 ? `${m.soAnhKhuonMat} ảnh khuôn mặt` : 'Chưa có khuôn mặt'}</Badge>
          </div>
          <span className="text-xs text-muted">{quanHe(m)} · {ngay(m.dob)}</span>
        </div>
        <ChevronRight className="w-5 h-5 text-muted" />
      </Link>)}
    </Panel>
  </div>;
}
