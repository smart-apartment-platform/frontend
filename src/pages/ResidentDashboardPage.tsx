import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Home, Wallet, Bell, ClipboardList, ArrowRight, Ruler, BedDouble, Bath, Wrench, Receipt,
  CheckCircle2, RefreshCw, UserPlus, CalendarDays, LayoutDashboard, Send, AlertTriangle, Calendar,
} from 'lucide-react';
import {
  napSoLieuCuDan, type SoLieuCuDan, type CanHoCuaToi, type PhiCanThanhToan,
  type LoaiThongBao, type ThongBao, type TrangThaiYeuCau, type YeuCau,
} from '../api/bangDieuKhienCuDan';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { Alert, Badge, EmptyState, PageHeader, Panel, Skeleton, type Tone } from '../components/ui';
import { LichSapToi } from './resident/LichSapToi';
import { KhachHomNay } from './resident/KhachHomNay';
import { ResidentSosPanel } from '../components/emergency/ResidentSosPanel';
import '../styles/cu-dan.css';

/**
 * Bảng điều khiển của CƯ DÂN — tách hẳn khỏi `DashboardPage` (bảng quản trị cả tòa nhà).
 *
 * Không dùng chung component: hai vai nhìn hai thứ khác nhau. Quản trị xem tỷ lệ lấp đầy
 * và công nợ toàn khu; cư dân chỉ quan tâm căn của mình và số tiền mình phải trả. Đây cũng
 * là lý do `/billing` và `/phi-cua-toi` được tách từ trước.
 */

const tien = (vnd: number) => `${vnd.toLocaleString('vi-VN')} đ`;

const ngay = (iso: string) =>
  new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

const xemTatCa = (to: string) => <Link to={to} className="btn btn-ghost btn-sm">Xem tất cả <ArrowRight className="w-4 h-4" /></Link>;

/** Bốn việc cư dân hay làm nhất: ô lớn, dễ bấm bằng ngón tay trên điện thoại. */
function ThaoTacNhanh() {
  return (
    <nav className="cd-quick" aria-label="Thao tác nhanh">
      <Link to="/phi-cua-toi" className="cd-quick-pay"><span className="cd-quick-icon"><Wallet className="w-5 h-5" /></span>Thanh toán phí</Link>
      <Link to="/resident/visitors"><span className="cd-quick-icon"><UserPlus className="w-5 h-5" /></span>Đăng ký khách</Link>
      <Link to="/resident/requests"><span className="cd-quick-icon"><Send className="w-5 h-5" /></span>Gửi yêu cầu</Link>
      <Link to="/resident/facilities"><span className="cd-quick-icon"><CalendarDays className="w-5 h-5" /></span>Đặt tiện ích</Link>
    </nav>
  );
}

function DongThuocTinh({ icon, nhan, giaTri }: { icon: React.ReactNode; nhan: string; giaTri: string }) {
  return (
    <div className="list-row">
      <span className="text-muted">{icon}</span>
      <span className="text-sm text-muted">{nhan}</span>
      <span className="text-sm font-semibold ml-auto">{giaTri}</span>
    </div>
  );
}

function TheCanHo({ c }: { c: CanHoCuaToi | null }) {
  if (!c) {
    return (
      <Panel title="Căn hộ của tôi" icon={<Home className="w-4 h-4 text-accent" />}>
        <EmptyState icon={<Home className="w-5 h-5" />} title="Chưa gắn căn hộ"
          description="Hồ sơ của bạn chưa gắn với căn hộ nào. Liên hệ ban quản lý để được cập nhật." />
      </Panel>
    );
  }

  // Thiếu dữ liệu danh mục thì nói thẳng thay vì hiện "0 m²" — số 0 trông như một sự thật.
  const soHoacTrong = (v: number | null, don: string) => (v == null ? '—' : `${v} ${don}`);

  return (
    <Panel title="Căn hộ của tôi" icon={<Home className="w-4 h-4 text-accent" />} actions={xemTatCa('/resident/apartment')}>
      <div className="stack-sm">
        <div>
          <div className="cd-big-code">{c.maCanHo}</div>
          <div className="text-sm text-muted">Tòa {c.toa}{c.tang != null && ` · Tầng ${c.tang}`}</div>
        </div>
        <div>
          <DongThuocTinh icon={<Ruler className="w-4 h-4" />} nhan="Diện tích" giaTri={soHoacTrong(c.dienTich, 'm²')} />
          <DongThuocTinh icon={<BedDouble className="w-4 h-4" />} nhan="Phòng ngủ" giaTri={soHoacTrong(c.phongNgu, '')} />
          <DongThuocTinh icon={<Bath className="w-4 h-4" />} nhan="Phòng tắm" giaTri={soHoacTrong(c.phongTam, '')} />
          <DongThuocTinh icon={<Receipt className="w-4 h-4" />} nhan="Phí hàng tháng"
            giaTri={c.phiThang == null ? '—' : tien(c.phiThang * 1000)} />
        </div>
        {c.nguoiO.length > 0 && (
          <div className="stack-sm">
            <span className="eyebrow">Đang cư trú ({c.nguoiO.length})</span>
            <div className="cd-chips">{c.nguoiO.map(t => <span key={t} className="cd-chip">{t}</span>)}</div>
          </div>
        )}
      </div>
    </Panel>
  );
}

function ThePhi({ p }: { p: PhiCanThanhToan }) {
  // Thẻ phí căn cứ vào tổng còn nợ. Khi số dư về 0, thay số hóa đơn bằng lời báo đã thanh toán hết.
  const sach = p.tongConNo <= 0;

  return (
    <Panel title="Phí cần thanh toán" icon={<Wallet className="w-4 h-4 text-accent" />}>
      <div className="stack">
        <div>
          <div className={`cd-money ${sach ? 'ok' : ''}`}>{tien(p.tongConNo)}</div>
          <div className="text-sm text-muted">
            {sach ? 'Bạn không còn khoản nào phải trả' : `${p.soHoaDon} hóa đơn chưa thanh toán`}
          </div>
        </div>

        {!sach && p.hanGanNhat && (
          <div className={`cd-due ${p.coQuaHan ? 'danger' : 'warning'}`}>
            {p.coQuaHan ? <AlertTriangle className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
            {p.coQuaHan ? `Đã quá hạn ${ngay(p.hanGanNhat)}` : `Hạn gần nhất ${ngay(p.hanGanNhat)}`}
          </div>
        )}

        {p.sapDenHan.length > 0 && (
          <div>
            {p.sapDenHan.map(h => (
              <div key={h.id} className="list-row text-sm">
                <span className="font-semibold">Kỳ {h.ky}</span>
                <span className={`text-xs ${h.quaHan ? 'text-danger' : 'text-muted'}`}>{h.quaHan ? 'quá hạn' : 'hạn'} {ngay(h.hanTra)}</span>
                <span className="ml-auto font-semibold tabular">{tien(h.soTien)}</span>
              </div>
            ))}
            {p.soHoaDon > p.sapDenHan.length && (
              <div className="text-xs text-muted mt-2">và {p.soHoaDon - p.sapDenHan.length} hóa đơn khác</div>
            )}
          </div>
        )}

        {sach && p.kyDaTraGanNhat && (
          <div className="row gap-1 text-sm text-muted">
            <CheckCircle2 className="w-4 h-4 text-success" />
            Kỳ gần nhất đã thanh toán: <strong className="text-primary nowrap">{p.kyDaTraGanNhat}</strong>
          </div>
        )}

        <Link to="/phi-cua-toi" className={`btn btn-block btn-lg ${sach ? 'btn-secondary' : 'btn-primary'}`}>
          {sach ? 'Xem lịch sử giao dịch' : 'Thanh toán ngay'} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </Panel>
  );
}

const LOAI_THONG_BAO: Record<LoaiThongBao, { nhan: string; tone: Tone }> = {
  YEU_CAU: { nhan: 'Yêu cầu', tone: 'primary' },
  TIEN_ICH: { nhan: 'Tiện ích', tone: 'success' },
  PHUONG_TIEN: { nhan: 'Phương tiện', tone: 'warning' },
  CHUNG: { nhan: 'Chung', tone: 'neutral' },
};

function TheThongBao({ ds, chuaDoc }: { ds: ThongBao[]; chuaDoc: number }) {

  return (
    <Panel
      title={<>Thông báo mới{chuaDoc > 0 && <Badge tone="danger">{chuaDoc} chưa đọc</Badge>}</>}
      icon={<Bell className="w-4 h-4 text-accent" />}
      actions={xemTatCa('/resident/notifications')}
    >
      {ds.length === 0 ? (
        <EmptyState icon={<Bell className="w-5 h-5" />} title="Không có thông báo nào" description="Tin từ ban quản lý sẽ hiện ở đây." />
      ) : (
        <div>
          {ds.map(t => {
            const m = LOAI_THONG_BAO[t.loai];
            // Thanh dọc đánh dấu chưa đọc — kèm chữ đậm để không phụ thuộc riêng vào màu.
            return (
              <div key={t.id} className={`cd-notice ${t.daDoc ? 'read' : 'unread'}`}>
                <div className="flex-1 stack-sm gap-1">
                  <div className="row gap-1">
                    <Badge tone={m.tone}>{m.nhan}</Badge>
                    <span className="cd-notice-title text-sm flex-1">{t.tieuDe}</span>
                    <span className="text-xs text-muted">{ngay(t.ngay)}</span>
                  </div>
                  <p className="text-sm text-muted m-0">{t.noiDung}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

const TRANG_THAI_YEU_CAU: Record<TrangThaiYeuCau, { nhan: string; tone: Tone }> = {
  NEW: { nhan: 'Mới gửi', tone: 'warning' },
  PROCESSING: { nhan: 'Đang xử lý', tone: 'primary' },
};

function TheYeuCau({ ds }: { ds: YeuCau[] }) {
  return (
    <Panel title="Yêu cầu đang xử lý" icon={<ClipboardList className="w-4 h-4 text-accent" />} actions={xemTatCa('/resident/requests')}>
      {ds.length === 0 ? (
        <EmptyState icon={<Wrench className="w-5 h-5" />} title="Không có yêu cầu nào đang chờ xử lý"
          action={<Link to="/resident/requests" className="btn btn-secondary btn-sm"><Send className="w-4 h-4" /> Gửi yêu cầu mới</Link>} />
      ) : (
        <div>
          {ds.map(y => {
            const m = TRANG_THAI_YEU_CAU[y.trangThai];
            return (
              <div key={y.id} className="list-row">
                <Wrench className="w-4 h-4 text-muted" />
                <div className="flex-1">
                  <div className="text-sm font-semibold truncate">{y.tieuDe}</div>
                  <div className="text-xs text-muted">Gửi ngày {ngay(y.ngayGui)}</div>
                </div>
                <Badge tone={m.tone}>{m.nhan}</Badge>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

const choTai = (title: string, icon: React.ReactNode, lines: number) => <Panel title={title} icon={icon}><Skeleton lines={lines} /></Panel>;

export default function ResidentDashboardPage() {
  const { user } = useAuth();
  const [d, setD] = useState<SoLieuCuDan | null>(null);
  const [loi, setLoi] = useState('');
  const [lanTai, setLanTai] = useState(0);

  useEffect(() => {
    let huy = false;
    // [PL2 T13 - Trần Đoàn Khỏe] Tổng hợp căn hộ, phí, thông báo và yêu cầu của cư dân.
    napSoLieuCuDan()
      .then(r => { if (!huy) setD(r); })
      .catch((e: unknown) => {
        if (!huy) setLoi(e instanceof ApiError ? e.detail : 'Không tải được số liệu');
      });
    // Nếu rời màn hình hoặc bấm tải lại, bỏ qua cả dữ liệu và lỗi trả về từ lần gọi cũ.
    return () => { huy = true; };
  }, [lanTai]);

  // Ưu tiên chào bằng họ tên. Nếu hồ sơ thiếu họ tên, dùng tên đăng nhập rồi mới dùng nhãn chung.
  const ten = user?.fullName || user?.username || 'Cư dân';
  const maCan = d?.canHo.duLieu?.maCanHo;

  return (
    <div className="fade-in stack-lg">
      <PageHeader
        title="Tổng quan"
        icon={<LayoutDashboard className="w-5 h-5" />}
        subtitle={<>Xin chào <b className="text-primary">{ten}</b>{maCan && ` · Căn hộ ${maCan}`}</>}
      />

      {/* Nút SOS đứng ngoài trạng thái tải: số liệu lỗi hay đang tải vẫn gọi cứu hộ được. */}
      <ResidentSosPanel />

      <ThaoTacNhanh />

      {loi && (
        <Alert tone="danger" title="Không tải được số liệu tổng quan"
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setLoi(''); setLanTai(n => n + 1); }}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
          {loi}
        </Alert>
      )}

      {/* Khách hôm nay và lịch tải riêng nên vẫn hiện khi số liệu tổng quan lỗi. */}
      <div className="grid-main-side">
        <div className="stack-lg">
          {d ? <ThePhi p={d.phi.duLieu} /> : !loi && choTai('Phí cần thanh toán', <Wallet className="w-4 h-4 text-accent" />, 3)}
          {d ? <TheThongBao ds={d.thongBao.duLieu} chuaDoc={d.soThongBaoChuaDoc} /> : !loi && choTai('Thông báo mới', <Bell className="w-4 h-4 text-accent" />, 4)}
          <LichSapToi />
        </div>
        <div className="stack-lg">
          <KhachHomNay />
          {d ? <TheYeuCau ds={d.yeuCau.duLieu} /> : !loi && choTai('Yêu cầu đang xử lý', <ClipboardList className="w-4 h-4 text-accent" />, 2)}
          {d ? <TheCanHo c={d.canHo.duLieu} /> : !loi && choTai('Căn hộ của tôi', <Home className="w-4 h-4 text-accent" />, 4)}
        </div>
      </div>
    </div>
  );
}
