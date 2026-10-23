import { useEffect, useState } from 'react';
import {
  Wallet, Receipt, History, AlertTriangle, RefreshCw, CheckSquare, Clock, XSquare, Ban, Loader2,
  Smartphone, Banknote, Download,
} from 'lucide-react';
import {
  phiCuaToiApi, TEN_LOAI_PHI, xoaKhoaIdempotency, moTaChiSo,
  type GiaoDich, type HoaDon, type TrangThaiHoaDon, type HoaDonCuaToi,
} from '../api/phiCuaToi';
import { ApiError } from '../api/client';

/**
 * Màn hình khoản phí CỦA RIÊNG CƯ DÂN — tách khỏi `BillingManagementPage` (màn quản trị cả
 * tòa nhà). Không dùng chung component với màn admin: hai vai nhìn hai dữ liệu khác nhau
 * (một căn hộ so với toàn bộ hệ thống) và có đúng một hành động (trả tiền), không có các
 * nút quản trị như "Tạo hóa đơn"/"Ghi nhận đã thu" từng khiến cư dân bấm nhầm vào lỗi.
 */

const STATUS_CFG: Record<TrangThaiHoaDon, { label: string; color: string; bg: string; icon: typeof Clock }> = {
  UNPAID: { label: 'Chưa thanh toán', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', icon: Clock },
  PROCESSING: { label: 'Đang xử lý', color: '#6366f1', bg: 'rgba(99,102,241,0.1)', icon: Loader2 },
  PAID: { label: 'Đã thanh toán', color: '#10b981', bg: 'rgba(16,185,129,0.1)', icon: CheckSquare },
  OVERDUE: { label: 'Quá hạn', color: '#f43f5e', bg: 'rgba(244,63,94,0.1)', icon: XSquare },
  CANCELLED: { label: 'Đã hủy', color: '#94a3b8', bg: 'rgba(148,163,184,0.1)', icon: Ban },
};

const TEN_TRANG_THAI_GIAO_DICH: Record<GiaoDich['status'], { label: string; color: string; bg: string }> = {
  PENDING: { label: 'Đang chờ', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
  SUCCEEDED: { label: 'Thành công', color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
  FAILED: { label: 'Thất bại', color: '#f43f5e', bg: 'rgba(244,63,94,0.1)' },
};

const tien = (v: number) => v.toLocaleString('vi-VN') + ' đ';

function Badge({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span className="badge" style={{ background: bg, color, border: `1px solid ${color}33` }}>
      {label}
    </span>
  );
}

function ThongBaoLoi({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--danger-light)', color: 'var(--danger-color)', border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
      <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0 }} /> {children}
    </div>
  );
}

/** Chờ khi `resident_read` (đọc qua Kafka) chưa kịp có bản ghi cho tài khoản mới đăng ký. */
function DangThietLapHoSo() {
  return (
    <div className="glass-panel fade-in" style={{ display: 'grid', placeItems: 'center', padding: '4rem 1.5rem', textAlign: 'center', gap: '0.75rem' }}>
      <RefreshCw className="w-8 h-8 spin" style={{ color: 'var(--primary-color)' }} />
      <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Hồ sơ cư dân đang được thiết lập</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', maxWidth: 420 }}>
        Tài khoản của bạn vừa đăng ký và đang được đồng bộ với căn hộ. Vui lòng quay lại
        sau ít phút — nếu vẫn thấy thông báo này lâu, liên hệ ban quản lý.
      </p>
    </div>
  );
}

export default function ResidentBillingPage() {
  const [tab, setTab] = useState<'phi' | 'giaoDich'>('phi');
  const [duLieu, setDuLieu] = useState<HoaDonCuaToi | null>(null);
  const [giaoDich, setGiaoDich] = useState<GiaoDich[]>([]);
  const [dangTaiGiaoDich, setDangTaiGiaoDich] = useState(false);
  const [chuaCoHoSo, setChuaCoHoSo] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTra, setDangTra] = useState<string | null>(null);
  const [dangTaiPdf, setDangTaiPdf] = useState<string | null>(null);

  useEffect(() => {
    phiCuaToiApi.danhSach()
      .then(setDuLieu)
      .catch((e: unknown) => {
        // 403 "tai khoan chua duoc gan ho so cu dan" (CuDanService) là eventual consistency
        // bình thường của resident_read, không phải cư dân thiếu quyền — không được hiện
        // như một lỗi phân quyền hay để màn trắng.
        if (e instanceof ApiError && e.status === 403) { setChuaCoHoSo(true); return; }
        setLoi(e instanceof ApiError ? e.detail : 'Không tải được khoản phí.');
      });
  }, []);

  useEffect(() => {
    if (tab !== 'giaoDich' || chuaCoHoSo) return;
    setDangTaiGiaoDich(true);
    phiCuaToiApi.lichSu()
      .then(t => { setGiaoDich(t.items); setLoi(null); })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 403) { setChuaCoHoSo(true); return; }
        setLoi(e instanceof ApiError ? e.detail : 'Không tải được lịch sử giao dịch.');
      })
      .finally(() => setDangTaiGiaoDich(false));
  }, [tab, chuaCoHoSo]);

  /**
   * Idempotency-Key sinh trong `phiCuaToiApi.traMoMo` và giữ ở sessionStorage theo hóa đơn.
   * Xử lý lỗi ở đây PHẢI phân biệt theo mã trạng thái — xóa khóa vô điều kiện mỗi khi lỗi
   * (kiểu try/catch "cho chắc") sẽ khiến lần bấm lại sinh khóa MỚI ngay cả khi backend còn
   * đang xử lý yêu cầu trước, phá đúng cái bẫy double-submit mà khóa này tồn tại để chặn.
   */
  async function traTien(hd: HoaDon) {
    setLoi(null);
    setDangTra(hd.id);
    try {
      const { payUrl } = await phiCuaToiApi.traMoMo(hd.id);
      window.location.href = payUrl;
    } catch (e: unknown) {
      if (e instanceof ApiError) {
        if (e.status === 409) {
          // Cùng khóa, yêu cầu trước CHƯA xong (double-click / F5 rồi bấm lại trong lúc
          // request đầu còn chạy). Giữ nguyên khóa: thử lại sẽ hội tụ về đúng một kết quả
          // khi yêu cầu trước hoàn tất, thay vì tạo một đơn MoMo thứ hai.
          setLoi('Yêu cầu thanh toán trước đó của hóa đơn này đang được xử lý, vui lòng đợi giây lát rồi bấm lại.');
        } else if (e.status === 422) {
          // Cùng khóa nhưng nội dung khác — khóa cũ (nếu còn sót từ phiên trước) không còn
          // dùng lại được nữa. An toàn để cấp khóa mới vì chưa có gì được ghi với khóa mới.
          xoaKhoaIdempotency(hd.id);
          setLoi('Phiên thanh toán trước của hóa đơn này không còn hợp lệ, vui lòng bấm lại để tạo phiên mới.');
        } else {
          // Các lỗi khác (404 hóa đơn không thuộc về mình, 403 mất hồ sơ cư dân giữa
          // chừng, 400 thiếu header do lỗi lạ...) đều xảy ra TRƯỚC khi khóa được backend
          // chiếm (xem CuDanPaymentService.traTienCuaToi) — chưa có gì commit, xóa khóa để
          // lần sau thử lại từ đầu.
          xoaKhoaIdempotency(hd.id);
          setLoi(e.detail || 'Không tạo được đơn thanh toán.');
        }
      } else {
        // Mất kết nối — không rõ backend đã nhận yêu cầu hay chưa, nên KHÔNG xóa khóa:
        // nếu yêu cầu trước đã tới nơi, thử lại cùng khóa sẽ phát lại đúng payUrl cũ (hoặc
        // 409 nếu vẫn đang chạy) thay vì tạo đơn MoMo thứ hai.
        setLoi('Không kết nối được máy chủ, vui lòng thử lại.');
      }
      setDangTra(null);
    }
  }

  async function taiPdf(hd: HoaDon) {
    setLoi(null);
    setDangTaiPdf(hd.id);
    try {
      await phiCuaToiApi.taiPdf(hd);
    } catch (e: unknown) {
      setLoi(e instanceof ApiError ? e.detail : 'Không tải được file PDF.');
    } finally {
      setDangTaiPdf(null);
    }
  }

  if (chuaCoHoSo) return <div className="fade-in"><DangThietLapHoSo /></div>;
  if (loi && !duLieu) return <div className="fade-in"><ThongBaoLoi>{loi}</ThongBaoLoi></div>;
  if (!duLieu) {
    return (
      <div className="fade-in" style={{ display: 'grid', placeItems: 'center', padding: '4rem' }}>
        <RefreshCw className="w-6 h-6 spin" style={{ color: 'var(--text-muted)' }} />
      </div>
    );
  }

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>Phí &amp; Hóa đơn của tôi</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            Căn hộ <b style={{ color: 'var(--text-primary)' }}>{duLieu.apartmentCode}</b>
          </p>
        </div>
        <div className="glass-panel" style={{ padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Wallet className="w-5 h-5" style={{ color: duLieu.totalDue > 0 ? 'var(--warning-color)' : 'var(--success-color)' }} />
          <div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Còn nợ</div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{tien(duLieu.totalDue)}</div>
          </div>
        </div>
      </div>

      {loi && <ThongBaoLoi>{loi}</ThongBaoLoi>}

      <div className="tabs">
        <div className={`tab ${tab === 'phi' ? 'active' : ''}`} onClick={() => setTab('phi')}>
          <Receipt className="w-4 h-4" style={{ marginRight: 8 }} /> Khoản phí
        </div>
        <div className={`tab ${tab === 'giaoDich' ? 'active' : ''}`} onClick={() => setTab('giaoDich')}>
          <History className="w-4 h-4" style={{ marginRight: 8 }} /> Lịch sử giao dịch
        </div>
      </div>

      {tab === 'phi' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {duLieu.page.items.length === 0 && (
            <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Chưa có khoản phí nào.
            </div>
          )}
          {duLieu.page.items.map(hd => {
            const cfg = STATUS_CFG[hd.status] ?? STATUS_CFG.UNPAID;
            const StatusIcon = cfg.icon;
            const coTheTra = hd.status === 'UNPAID' || hd.status === 'OVERDUE';
            return (
              <div key={hd.id} className="glass-panel" style={{ padding: '1.25rem 1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>Kỳ {hd.period} — {hd.code}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Hạn thanh toán {hd.dueDate}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span className="badge" style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.color}33`, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <StatusIcon className="w-3.5 h-3.5" /> {cfg.label}
                    </span>
                    <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>{tien(hd.totalAmount)}</span>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ minWidth: 0 }}>
                    <tbody>
                      {hd.items.map(d => (
                        <tr key={d.id}>
                          <td style={{ padding: '0.4rem 0.75rem 0.4rem 0', color: 'var(--text-muted)', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                            {TEN_LOAI_PHI[d.feeTypeCode] ?? d.feeTypeCode}
                          </td>
                          <td style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}>
                            {d.name}
                            {moTaChiSo(d) && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{moTaChiSo(d)}</div>
                            )}
                          </td>
                          <td style={{ padding: '0.4rem 0', textAlign: 'right', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>{tien(d.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {hd.note && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>{hd.note}</p>}

                <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button className="btn btn-secondary" onClick={() => taiPdf(hd)} disabled={dangTaiPdf === hd.id}>
                    {dangTaiPdf === hd.id
                      ? <><RefreshCw className="w-4 h-4 spin" /> Đang tải…</>
                      : <><Download className="w-4 h-4" /> {hd.status === 'PAID' ? 'Tải biên nhận PDF' : 'Tải PDF'}</>}
                  </button>
                  {coTheTra && (
                    <button className="btn btn-primary" onClick={() => traTien(hd)} disabled={dangTra === hd.id}>
                      {dangTra === hd.id
                        ? <><RefreshCw className="w-4 h-4 spin" /> Đang chuyển tới MoMo…</>
                        : <><Smartphone className="w-4 h-4" /> Thanh toán MoMo</>}
                    </button>
                  )}
                </div>
                {hd.status === 'PROCESSING' && (
                  <p style={{ marginTop: '1rem', fontSize: '0.825rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Loader2 className="w-4 h-4 spin" /> Đang chờ kết quả từ cổng thanh toán…
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'giaoDich' && (
        <div className="glass-panel table-container">
          <table>
            <thead>
              <tr style={{ background: 'var(--input-bg)' }}>
                {['Thời gian', 'Hóa đơn', 'Số tiền', 'Phương thức', 'Mã giao dịch', 'Trạng thái'].map(h => (
                  <th key={h} style={{ padding: '0.625rem 1rem', textAlign: 'left', borderBottom: '1px solid var(--surface-border)', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dangTaiGiaoDich && (
                <tr><td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải…</td></tr>
              )}
              {!dangTaiGiaoDich && giaoDich.length === 0 && (
                <tr><td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có giao dịch nào.</td></tr>
              )}
              {!dangTaiGiaoDich && giaoDich.map(g => {
                const st = TEN_TRANG_THAI_GIAO_DICH[g.status];
                const MethodIcon = g.method === 'MOMO' ? Smartphone : Banknote;
                return (
                  <tr key={g.id}>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--surface-border)', fontSize: '0.825rem', whiteSpace: 'nowrap' }}>
                      {(g.paidAt ?? g.createdAt).replace('T', ' ').slice(0, 19)}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--surface-border)', fontSize: '0.825rem' }}>{g.invoiceCode ?? '—'}</td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--surface-border)', fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap' }}>{tien(g.amount)}</td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--surface-border)', fontSize: '0.825rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <MethodIcon className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} /> {g.method === 'MOMO' ? 'MoMo' : 'Tiền mặt'}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--surface-border)', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {g.providerTxnId ?? g.orderId ?? '—'}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--surface-border)' }}>
                      <Badge label={st.label} color={st.color} bg={st.bg} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
