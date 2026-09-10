import { useEffect, useState } from 'react';
import { napSoLieu, type ChiSo, type SoLieuBangDieuKhien } from '../api/dashboard';
import { ApiError } from '../api/client';
import BieuDoLapDay from '../components/BieuDoLapDay';
import BieuDoNo from '../components/BieuDoNo';
import BieuDoThuPhi from '../components/BieuDoThuPhi';
import {
  Building2, Users, ClipboardList, UserCheck,
  ArrowLeftRight, AlertTriangle, FlaskConical, Loader2,
} from 'lucide-react';

type Mau = 'primary' | 'success' | 'warning';

const MAU: Record<Mau, { nen: string; chu: string }> = {
  primary: { nen: 'var(--primary-light)', chu: 'var(--primary-color)' },
  success: { nen: 'var(--success-light)', chu: 'var(--success-color)' },
  warning: { nen: 'var(--warning-light)', chu: 'var(--warning-color)' },
};

/**
 * Một ô số liệu.
 *
 * Giá trị luôn mặc `--text-primary`, màu chỉ nằm ở biểu tượng bên cạnh — số tiền
 * tô xanh/vàng đọc như một trạng thái chứ không phải một con số.
 *
 * Ô lấy từ dữ liệu giả mang nhãn chữ "dữ liệu giả" chứ không chỉ đổi màu: người
 * không phân biệt được màu vẫn phải biết con số nào chưa có thật.
 */
function O({ nhan, giaTri, phu, mau, icon, that }: {
  nhan: string; giaTri: string; phu?: string; mau: Mau; icon: React.ReactNode; that: boolean;
}) {
  return (
    <div style={{
      background: 'var(--surface-solid)', border: '1px solid var(--surface-border)',
      borderRadius: 'var(--radius-lg)', padding: '1.25rem',
      display: 'flex', alignItems: 'flex-start', gap: '1rem',
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: '50%', flexShrink: 0,
        background: MAU[mau].nen, color: MAU[mau].chu,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>{icon}</div>

      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{
          fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)',
          textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.25rem',
          display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap',
        }}>
          {nhan}
          {!that && (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.2rem',
              textTransform: 'none', letterSpacing: 0, fontWeight: 600, fontSize: '0.65rem',
              color: 'var(--warning-color)', background: 'var(--warning-light)',
              border: '1px solid var(--warning-color)', borderRadius: 999, padding: '0.05rem 0.4rem',
            }}>
              <FlaskConical className="w-3 h-3" /> dữ liệu giả
            </span>
          )}
        </div>
        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1 }}>{giaTri}</div>
        {phu && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{phu}</div>}
      </div>
    </div>
  );
}


export default function DashboardPage() {
  const [d, setD] = useState<SoLieuBangDieuKhien | null>(null);
  const [loi, setLoi] = useState('');

  useEffect(() => {
    let huy = false;
    napSoLieu()
      .then(r => { if (!huy) setD(r); })
      .catch((e: unknown) => { if (!huy) setLoi(e instanceof ApiError ? e.detail : 'Không tải được số liệu'); });
    return () => { huy = true; };
  }, []);

  if (loi) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', fontSize: '0.85rem' }}>
        <AlertTriangle className="w-4 h-4" /> {loi}
      </div>
    );
  }

  if (!d) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', padding: '2rem 0' }}>
        <Loader2 className="w-4 h-4 spin" /> Đang tải số liệu…
      </div>
    );
  }

  const soGia = [d.yeuCauDangXuLy, d.khachTrongChungCu, d.luotVaoHomNay].filter(c => !c.that).length;

  const o = (nhan: string, c: ChiSo, mau: Mau, icon: React.ReactNode, dinhDang?: (v: number) => string, phu?: string) =>
    <O nhan={nhan} giaTri={(dinhDang ?? ((v: number) => v.toLocaleString('vi-VN')))(c.giaTri)} phu={phu} mau={mau} icon={icon} that={c.that} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Hai con số này là NGỮ CẢNH, không phải câu chuyện chính — để nguyên hai thẻ
          to chiếm cả một hàng sau khi donut nuốt hai ô tiền thì hàng đó gần như trống.
          Dồn lên cạnh tiêu đề: gọn hơn và đúng thứ tự quan trọng. */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Bảng điều khiển</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>Tổng quan tình hình chung cư</p>
        </div>
        <div style={{ display: 'flex', gap: '1.5rem' }}>
          {([['Căn hộ', d.tongCanHo, Building2], ['Cư dân', d.tongCuDan, Users]] as const).map(([nhan, chiSo, Icon]) => (
            <div key={nhan} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Icon className="w-4 h-4" style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <span style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--text-primary)' }}>{chiSo.giaTri}</span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{nhan}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Ưu tiên thông tin: số liệu THẬT lên trước và to, số liệu giả xuống cuối và
          lùi lại. Trước đây cảnh báo dữ liệu giả chiếm nguyên dải to nhất trang trong
          khi nó chỉ nói về ba ô ở tận dưới cùng. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: '1rem' }}>
        <BieuDoLapDay lapDay={d.lapDay} theoToa={d.theoToa} />
        <BieuDoNo ds={d.topNo} />
        <BieuDoThuPhi daThu={d.daThu.giaTri} chuaThu={d.chuaThu.giaTri} />
      </div>

      {soGia > 0 && (
        <section aria-labelledby="tieu-de-gia" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.625rem', flexWrap: 'wrap' }}>
            <h2 id="tieu-de-gia" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 700, color: 'var(--warning-color)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
              <FlaskConical className="w-4 h-4" /> Chưa có backend
            </h2>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              access-service chưa có endpoint nào và tính năng tiếp nhận yêu cầu chưa tồn tại — đừng dùng những con số dưới đây để báo cáo.
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(240px, 100%), 1fr))', gap: '1rem' }}>
            {o('Yêu cầu đang xử lý', d.yeuCauDangXuLy, 'primary', <ClipboardList className="w-6 h-6" />)}
            {o('Khách đang trong chung cư', d.khachTrongChungCu, 'primary', <UserCheck className="w-6 h-6" />)}
            <O nhan="Thống kê ra/vào hôm nay"
               giaTri={`${(d.luotVaoHomNay.giaTri + d.luotRaHomNay.giaTri).toLocaleString('vi-VN')} lượt`}
               phu={`${d.luotVaoHomNay.giaTri} vào · ${d.luotRaHomNay.giaTri} ra · còn trong tòa ${d.luotVaoHomNay.giaTri - d.luotRaHomNay.giaTri}`}
               mau="primary" icon={<ArrowLeftRight className="w-6 h-6" />} that={d.luotVaoHomNay.that} />
          </div>
        </section>
      )}
    </div>
  );
}
