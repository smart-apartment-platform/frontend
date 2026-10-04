import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Home, Wallet, Bell, ClipboardList, AlertTriangle, Loader2, FlaskConical,
  ArrowRight, Calendar, Ruler, BedDouble, Bath, Wrench, Receipt, Info, CheckCircle2,
} from 'lucide-react';
import { napSoLieuCuDan, type SoLieuCuDan, type CanHoCuaToi, type PhiCanThanhToan } from '../api/bangDieuKhienCuDan';
import { ApiError } from '../api/client';
import type { LoaiThongBao, ThongBaoGia, TrangThaiYeuCau, YeuCauGia } from '../mocks/api';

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

/** Nhãn dữ liệu giả. Dùng CHỮ chứ không chỉ đổi màu — người không phân biệt được màu vẫn
 *  phải biết con số nào chưa có thật. */
function NhanGia() {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '0.2rem',
      fontWeight: 600, fontSize: '0.65rem',
      color: 'var(--warning-color)', background: 'var(--warning-light)',
      border: '1px solid var(--warning-color)', borderRadius: 999, padding: '0.05rem 0.4rem',
    }}>
      <FlaskConical className="w-3 h-3" /> dữ liệu giả
    </span>
  );
}

function The({ tieuDe, icon, phu, children }: {
  tieuDe: string; icon: React.ReactNode; phu?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section style={{
      background: 'var(--surface-solid)', border: '1px solid var(--surface-border)',
      borderRadius: 'var(--radius-lg)', padding: '1.25rem',
      display: 'flex', flexDirection: 'column', gap: '0.875rem', minWidth: 0,
    }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <span style={{ color: 'var(--text-muted)', display: 'flex' }}>{icon}</span>
        <h2 style={{
          fontSize: '0.8rem', fontWeight: 700, margin: 0, color: 'var(--text-secondary)',
          textTransform: 'uppercase', letterSpacing: '0.04em',
        }}>{tieuDe}</h2>
        {phu}
      </header>
      {children}
    </section>
  );
}

function DongThuocTinh({ icon, nhan, giaTri }: { icon: React.ReactNode; nhan: string; giaTri: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
      <span style={{ color: 'var(--text-muted)', display: 'flex', flexShrink: 0 }}>{icon}</span>
      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{nhan}</span>
      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', marginLeft: 'auto' }}>
        {giaTri}
      </span>
    </div>
  );
}

function TheCanHo({ c }: { c: CanHoCuaToi | null }) {
  if (!c) {
    return (
      <The tieuDe="Căn hộ của tôi" icon={<Home className="w-4 h-4" />}>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
          Hồ sơ của bạn chưa gắn với căn hộ nào. Liên hệ ban quản lý để được cập nhật.
        </p>
      </The>
    );
  }

  // Thiếu dữ liệu danh mục thì nói thẳng thay vì hiện "0 m²" — số 0 trông như một sự thật.
  const soHoacTrong = (v: number | null, don: string) => (v == null ? '—' : `${v} ${don}`);

  return (
    <The tieuDe="Căn hộ của tôi" icon={<Home className="w-4 h-4" />}>
      <div>
        <div style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.1, color: 'var(--text-primary)' }}>
          {c.maCanHo}
        </div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
          Tòa {c.toa}{c.tang != null && ` · Tầng ${c.tang}`}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <DongThuocTinh icon={<Ruler className="w-3.5 h-3.5" />} nhan="Diện tích" giaTri={soHoacTrong(c.dienTich, 'm²')} />
        <DongThuocTinh icon={<BedDouble className="w-3.5 h-3.5" />} nhan="Phòng ngủ" giaTri={soHoacTrong(c.phongNgu, '')} />
        <DongThuocTinh icon={<Bath className="w-3.5 h-3.5" />} nhan="Phòng tắm" giaTri={soHoacTrong(c.phongTam, '')} />
        <DongThuocTinh
          icon={<Receipt className="w-3.5 h-3.5" />} nhan="Phí hàng tháng"
          giaTri={c.phiThang == null ? '—' : tien(c.phiThang * 1000)} />
      </div>

      {c.nguoiO.length > 0 && (
        <div style={{ borderTop: '1px solid var(--surface-border)', paddingTop: '0.75rem' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
            Đang cư trú ({c.nguoiO.length})
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            {c.nguoiO.map(t => (
              <span key={t} style={{
                fontSize: '0.75rem', padding: '0.15rem 0.5rem', borderRadius: 999,
                background: 'var(--surface-color)', border: '1px solid var(--surface-border)',
                color: 'var(--text-secondary)',
              }}>{t}</span>
            ))}
          </div>
        </div>
      )}
    </The>
  );
}

function ThePhi({ p }: { p: PhiCanThanhToan }) {
  const sach = p.tongConNo <= 0;

  return (
    <The tieuDe="Phí cần thanh toán" icon={<Wallet className="w-4 h-4" />}>
      <div>
        <div style={{
          fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.1,
          color: sach ? 'var(--success-color)' : 'var(--text-primary)',
        }}>
          {tien(p.tongConNo)}
        </div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
          {sach ? 'Bạn không còn khoản nào phải trả' : `${p.soHoaDon} hóa đơn chưa thanh toán`}
        </div>
      </div>

      {!sach && p.hanGanNhat && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem',
          padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-md)',
          background: p.coQuaHan ? 'var(--danger-light)' : 'var(--warning-light)',
          color: p.coQuaHan ? 'var(--danger-color)' : 'var(--warning-color)',
          border: `1px solid ${p.coQuaHan ? 'var(--danger-color)' : 'var(--warning-color)'}`,
        }}>
          {p.coQuaHan ? <AlertTriangle className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
          {p.coQuaHan ? `Đã quá hạn ${ngay(p.hanGanNhat)}` : `Hạn gần nhất ${ngay(p.hanGanNhat)}`}
        </div>
      )}

      {p.sapDenHan.length > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {p.sapDenHan.map(h => (
            <li key={h.id} style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem',
              paddingBottom: '0.5rem', borderBottom: '1px solid var(--surface-border)',
            }}>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Kỳ {h.ky}</span>
              <span style={{ color: h.quaHan ? 'var(--danger-color)' : 'var(--text-muted)', fontSize: '0.72rem' }}>
                {h.quaHan ? 'quá hạn' : 'hạn'} {ngay(h.hanTra)}
              </span>
              <span style={{ marginLeft: 'auto', fontWeight: 600, color: 'var(--text-primary)' }}>
                {tien(h.soTien)}
              </span>
            </li>
          ))}
          {p.soHoaDon > p.sapDenHan.length && (
            <li style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              và {p.soHoaDon - p.sapDenHan.length} hóa đơn khác
            </li>
          )}
        </ul>
      )}

      {sach && p.kyDaTraGanNhat && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem',
          color: 'var(--text-muted)',
        }}>
          <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--success-color)', flexShrink: 0 }} />
          Kỳ gần nhất đã thanh toán:{' '}
          <strong style={{ color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{p.kyDaTraGanNhat}</strong>
        </div>
      )}

      <Link to="/phi-cua-toi" className="btn btn-primary" style={{
        marginTop: 'auto', justifyContent: 'center', textDecoration: 'none', fontSize: '0.85rem',
      }}>
        {sach ? 'Xem lịch sử giao dịch' : 'Thanh toán ngay'} <ArrowRight className="w-4 h-4" />
      </Link>
    </The>
  );
}

const MAU_THONG_BAO: Record<LoaiThongBao, { nhan: string; mau: string; nen: string }> = {
  BAO_TRI: { nhan: 'Bảo trì', mau: 'var(--warning-color)', nen: 'var(--warning-light)' },
  PHI: { nhan: 'Phí', mau: 'var(--primary-color)', nen: 'var(--primary-light)' },
  CHUNG: { nhan: 'Chung', mau: 'var(--text-secondary)', nen: 'var(--surface-color)' },
};

function TheThongBao({ ds }: { ds: ThongBaoGia[] }) {
  const chuaDoc = ds.filter(t => !t.daDoc).length;

  return (
    <The
      tieuDe="Thông báo mới"
      icon={<Bell className="w-4 h-4" />}
      phu={<><NhanGia />{chuaDoc > 0 && (
        <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          {chuaDoc} chưa đọc
        </span>
      )}</>}
    >
      {ds.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>Không có thông báo nào.</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {ds.map(t => {
            const m = MAU_THONG_BAO[t.loai];
            return (
              <li key={t.id} style={{
                display: 'flex', flexDirection: 'column', gap: '0.25rem',
                paddingLeft: '0.75rem',
                // Thanh dọc đánh dấu chưa đọc — kèm chữ đậm để không phụ thuộc riêng vào màu.
                borderLeft: `3px solid ${t.daDoc ? 'var(--surface-border)' : m.mau}`,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: '0.65rem', fontWeight: 600, padding: '0.05rem 0.4rem', borderRadius: 999,
                    color: m.mau, background: m.nen,
                  }}>{m.nhan}</span>
                  <span style={{
                    fontSize: '0.85rem', fontWeight: t.daDoc ? 500 : 700, color: 'var(--text-primary)',
                  }}>{t.tieuDe}</span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: 'auto' }}>
                    {ngay(t.ngay)}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  {t.noiDung}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </The>
  );
}

const MAU_YEU_CAU: Record<TrangThaiYeuCau, { nhan: string; mau: string; nen: string }> = {
  CHO_DUYET: { nhan: 'Chờ duyệt', mau: 'var(--warning-color)', nen: 'var(--warning-light)' },
  DANG_XU_LY: { nhan: 'Đang xử lý', mau: 'var(--primary-color)', nen: 'var(--primary-light)' },
};

function TheYeuCau({ ds }: { ds: YeuCauGia[] }) {
  return (
    <The tieuDe="Yêu cầu đang xử lý" icon={<ClipboardList className="w-4 h-4" />} phu={<NhanGia />}>
      {ds.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
          Bạn chưa gửi yêu cầu nào.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
          {ds.map(y => {
            const m = MAU_YEU_CAU[y.trangThai];
            return (
              <li key={y.id} style={{
                display: 'flex', alignItems: 'center', gap: '0.625rem',
                padding: '0.625rem 0.75rem', borderRadius: 'var(--radius-md)',
                background: 'var(--surface-color)', border: '1px solid var(--surface-border)',
              }}>
                <Wrench className="w-4 h-4" style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {y.tieuDe}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Gửi ngày {ngay(y.ngayGui)}</div>
                </div>
                <span style={{
                  fontSize: '0.7rem', fontWeight: 600, padding: '0.15rem 0.5rem', borderRadius: 999,
                  color: m.mau, background: m.nen, flexShrink: 0,
                }}>{m.nhan}</span>
              </li>
            );
          })}
        </ul>
      )}
    </The>
  );
}

export default function ResidentDashboardPage() {
  const [d, setD] = useState<SoLieuCuDan | null>(null);
  const [loi, setLoi] = useState('');

  useEffect(() => {
    let huy = false;
    napSoLieuCuDan()
      .then(r => { if (!huy) setD(r); })
      .catch((e: unknown) => {
        if (!huy) setLoi(e instanceof ApiError ? e.detail : 'Không tải được số liệu');
      });
    return () => { huy = true; };
  }, []);

  if (loi) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0.625rem', background: 'var(--danger-light)',
        color: 'var(--danger-color)', border: '1px solid var(--danger-color)',
        borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', fontSize: '0.85rem',
      }}>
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

  const soGia = [d.thongBao.that, d.yeuCau.that].filter(t => !t).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 style={{ fontSize: '1.375rem', fontWeight: 700, marginBottom: '0.2rem' }}>Tổng quan</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.825rem' }}>
          Căn hộ, khoản phí và thông tin dành cho bạn
        </p>
      </div>

      {/* Hai khối dữ liệu THẬT lên trước và to — đó là thứ cư dân vào đây để xem. */}
      <div style={{
        display: 'grid', gap: '1rem',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
      }}>
        <TheCanHo c={d.canHo.duLieu} />
        <ThePhi p={d.phi.duLieu} />
      </div>

      {soGia > 0 && (
        <section aria-labelledby="tieu-de-gia" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.625rem', flexWrap: 'wrap' }}>
            <h2 id="tieu-de-gia" style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem',
              fontWeight: 700, color: 'var(--warning-color)', textTransform: 'uppercase',
              letterSpacing: '0.05em', margin: 0,
            }}>
              <Info className="w-4 h-4" /> Chưa có backend
            </h2>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Hệ thống chưa có dịch vụ thông báo và chưa có tính năng tiếp nhận yêu cầu — hai thẻ
              dưới đây chỉ để hình dung giao diện, đừng dựa vào chúng.
            </span>
          </div>

          <div style={{
            display: 'grid', gap: '1rem',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
          }}>
            <TheThongBao ds={d.thongBao.duLieu} />
            <TheYeuCau ds={d.yeuCau.duLieu} />
          </div>
        </section>
      )}
    </div>
  );
}
