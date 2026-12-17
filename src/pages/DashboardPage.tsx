import { quyenCua } from '../auth/quyen';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { napSoLieu, type ChiSo, type SoLieuBangDieuKhien } from '../api/dashboard';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { canSee } from '../auth/permissions';
import { PageHeader, Alert, LoadingState, StatCard } from '../components/ui';
import BieuDoLapDay from '../components/BieuDoLapDay';
import BieuDoNo from '../components/BieuDoNo';
import BieuDoThuPhi from '../components/BieuDoThuPhi';
import '../styles/quan-tri.css';
import {
  Building2, Users, ClipboardList, UserCheck,
  ArrowLeftRight, FlaskConical, LayoutDashboard, ShieldAlert, Siren,
} from 'lucide-react';

/**
 * Nhãn của một ô số liệu.
 *
 * Giá trị luôn mặc `--text-primary`, màu chỉ nằm ở biểu tượng bên cạnh — số tiền
 * tô xanh/vàng đọc như một trạng thái chứ không phải một con số.
 *
 * Ô lấy từ dữ liệu giả mang nhãn chữ "dữ liệu giả" chứ không chỉ đổi màu: người
 * không phân biệt được màu vẫn phải biết con số nào chưa có thật.
 */
function Nhan({ nhan, that }: { nhan: string; that: boolean }) {
  return (
    <span className="row gap-2">
      {nhan}
      {!that && <span className="fake-tag"><FlaskConical className="w-3 h-3" /> dữ liệu giả</span>}
    </span>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [d, setD] = useState<SoLieuBangDieuKhien | null>(null);
  const [loi, setLoi] = useState('');
  const [lan, setLan] = useState(0);   // tăng để tải lại khi bấm "Thử lại"

  useEffect(() => {
    let huy = false;
    // [PL2 T11 - Trần Đoàn Khỏe] Nạp dữ liệu cho bảng điều khiển của Ban quản lý.
    napSoLieu()
      .then(r => { if (!huy) setD(r); })
      .catch((e: unknown) => { if (!huy) setLoi(e instanceof ApiError ? e.detail : 'Không tải được số liệu'); });
    // Khi rời trang hoặc tải lại, đánh dấu lần gọi cũ để phản hồi đến muộn không ghi đè số liệu mới.
    return () => { huy = true; };
  }, [lan]);

  // Chỉ gắn link khi vai trò hiện tại vào được trang đích (ví dụ /operations chỉ cho MANAGER).
  const toi = (path: string) => (user && canSee(path, quyenCua(user)) ? path : undefined);

  const header = (extra?: React.ReactNode) => (
    <PageHeader title="Bảng điều khiển" subtitle="Tổng quan tình hình chung cư"
      icon={<LayoutDashboard className="w-5 h-5" />} actions={extra} />
  );

  // Nút Thử lại tăng lan để chạy lại hàm tải dữ liệu ở trên mà không cần tải lại cả trang.
  if (loi) {
    return (
      <div className="stack-lg">
        {header()}
        <Alert tone="danger" title="Không tải được số liệu"
          action={<button className="btn btn-secondary btn-sm" onClick={() => { setLoi(''); setLan(n => n + 1); }}>Thử lại</button>}>
          {loi}
        </Alert>
      </div>
    );
  }

  if (!d) {
    return <div className="stack-lg">{header()}<LoadingState label="Đang tải số liệu…" /></div>;
  }

  const o = (nhan: string, c: ChiSo, tone: 'primary' | 'success' | 'warning', icon: React.ReactNode, to?: string) =>
    <StatCard label={<Nhan nhan={nhan} that={c.that} />} value={c.giaTri.toLocaleString('vi-VN')} tone={tone} icon={icon} to={to} />;

  const oAnNinh = (nhan: string, c: ChiSo | null, icon: React.ReactNode, to: string | undefined, hint: string) =>
    <StatCard label={nhan} icon={icon} to={to}
      value={c ? c.giaTri.toLocaleString('vi-VN') : '—'}
      tone={!c ? 'primary' : c.giaTri > 0 ? 'danger' : 'success'}
      hint={c ? hint : 'Chưa tải được số liệu'} />;

  return (
    <div className="fade-in stack-lg quan-tri-page">
      {/* Hai con số này là NGỮ CẢNH, không phải câu chuyện chính — để nguyên hai thẻ
          to chiếm cả một hàng sau khi donut nuốt hai ô tiền thì hàng đó gần như trống.
          Dồn lên cạnh tiêu đề: gọn hơn và đúng thứ tự quan trọng. */}
      {header(
        <div className="row gap-5">
          {([['Căn hộ', d.tongCanHo, Building2, '/apartments'], ['Cư dân', d.tongCuDan, Users, '/residents']] as const).map(([nhan, chiSo, Icon, path]) => {
            const noiDung = <><Icon className="w-4 h-4" /><strong className="tabular">{chiSo.giaTri}</strong><span className="text-sm text-secondary">{nhan}</span></>;
            const dich = toi(path);
            return dich
              ? <Link key={nhan} to={dich} className="header-metric text-primary">{noiDung}</Link>
              : <span key={nhan} className="header-metric">{noiDung}</span>;
          })}
        </div>,
      )}

      <div className="chart-grid">
        <BieuDoLapDay lapDay={d.lapDay} theoToa={d.theoToa} />
        <BieuDoNo ds={d.topNo} />
        {/* Hai giá trị này đã được cộng theo trạng thái hóa đơn trong napSoLieu. */}
        <BieuDoThuPhi daThu={d.daThu.giaTri} chuaThu={d.chuaThu.giaTri} />
      </div>

      <div className="grid-3">
        {o('Yêu cầu đang xử lý', d.yeuCauDangXuLy, 'primary', <ClipboardList className="w-5 h-5" />, toi('/operations'))}
        {o('Khách đang trong chung cư', d.khachTrongChungCu, 'primary', <UserCheck className="w-5 h-5" />)}
        {/* "Vào − ra hôm nay" KHÔNG phải số người đang trong tòa: người vào từ hôm qua, ra
            hôm nay cũng bị trừ. Chỉ hiện hai con số đếm được. */}
        <StatCard label={<Nhan nhan="Thống kê ra/vào hôm nay" that={d.luotVaoHomNay.that} />}
          value={`${(d.luotVaoHomNay.giaTri + d.luotRaHomNay.giaTri).toLocaleString('vi-VN')} lượt`}
          hint={`${d.luotVaoHomNay.giaTri} vào · ${d.luotRaHomNay.giaTri} ra`}
          icon={<ArrowLeftRight className="w-5 h-5" />} />
      </div>

      {/* An ninh: ban quản lý theo dõi, bảo vệ xử lý. Ô không tải được hiện "—" thay vì làm hỏng cả trang. */}
      <div className="grid-2">
        {oAnNinh('Sự cố an ninh đang mở', d.suCoDangMo, <Siren className="w-5 h-5" />, toi('/security/su-co'), 'Mới và đang xử lý')}
        {oAnNinh('Cảnh báo chưa xử lý', d.canhBaoChuaXuLy, <ShieldAlert className="w-5 h-5" />, toi('/security/canh-bao'), 'Cảnh báo AI tại cổng')}
      </div>
    </div>
  );
}
