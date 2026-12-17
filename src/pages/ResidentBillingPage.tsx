import { useEffect, useState } from 'react';
import {
  Wallet, Receipt, History, RefreshCw, CheckSquare, Clock, XSquare, Ban, Loader2,
  Smartphone, Banknote, Download,
} from 'lucide-react';
import {
  phiCuaToiApi, TEN_LOAI_PHI, xoaKhoaIdempotency, moTaChiSo,
  type GiaoDich, type HoaDon, type TrangThaiHoaDon, type HoaDonCuaToi,
} from '../api/phiCuaToi';
import { ApiError } from '../api/client';
import { Alert, Badge, EmptyState, LoadingState, PageHeader, Panel, Tabs, type Tone } from '../components/ui';
import '../styles/cu-dan.css';

/**
 * Màn hình khoản phí CỦA RIÊNG CƯ DÂN — tách khỏi `BillingManagementPage` (màn quản trị cả
 * tòa nhà). Không dùng chung component với màn admin: hai vai nhìn hai dữ liệu khác nhau
 * (một căn hộ so với toàn bộ hệ thống) và có đúng một hành động (trả tiền), không có các
 * nút quản trị như "Tạo hóa đơn"/"Ghi nhận đã thu" từng khiến cư dân bấm nhầm vào lỗi.
 */

const STATUS_CFG: Record<TrangThaiHoaDon, { label: string; tone: Tone; icon: typeof Clock }> = {
  UNPAID: { label: 'Chưa thanh toán', tone: 'warning', icon: Clock },
  PROCESSING: { label: 'Đang xử lý', tone: 'primary', icon: Loader2 },
  PAID: { label: 'Đã thanh toán', tone: 'success', icon: CheckSquare },
  OVERDUE: { label: 'Quá hạn', tone: 'danger', icon: XSquare },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral', icon: Ban },
};

const TEN_TRANG_THAI_GIAO_DICH: Record<GiaoDich['status'], { label: string; tone: Tone }> = {
  PENDING: { label: 'Đang chờ', tone: 'warning' },
  SUCCEEDED: { label: 'Thành công', tone: 'success' },
  FAILED: { label: 'Thất bại', tone: 'danger' },
};

const tien = (v: number) => v.toLocaleString('vi-VN') + ' đ';

/** Chờ khi `resident_read` (đọc qua Kafka) chưa kịp có bản ghi cho tài khoản mới đăng ký. */
function DangThietLapHoSo() {
  return (
    <Panel>
      <EmptyState
        icon={<RefreshCw className="w-6 h-6 spin text-accent" />}
        title="Hồ sơ cư dân đang được thiết lập"
        description="Tài khoản của bạn vừa đăng ký và đang được đồng bộ với căn hộ. Vui lòng quay lại sau ít phút — nếu vẫn thấy thông báo này lâu, liên hệ ban quản lý."
      />
    </Panel>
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
  const [lanTai, setLanTai] = useState(0);

  useEffect(() => {
    // [PL2 T10 - Trần Đoàn Khỏe] Tải hóa đơn và công nợ của cư dân đang đăng nhập.
    // API xác định cư dân theo phiên đăng nhập nên màn hình không cần gửi mã căn hộ.
    phiCuaToiApi.danhSach()
      .then(setDuLieu)
      .catch((e: unknown) => {
        // 403 "tai khoan chua duoc gan ho so cu dan" (CuDanService) là eventual consistency
        // bình thường của resident_read, không phải cư dân thiếu quyền — không được hiện
        // như một lỗi phân quyền hay để màn trắng.
        if (e instanceof ApiError && e.status === 403) { setChuaCoHoSo(true); return; }
        setLoi(e instanceof ApiError ? e.detail : 'Không tải được khoản phí.');
      });
  }, [lanTai]);

  useEffect(() => {
    // Chỉ gọi API lịch sử khi người dùng mở tab giao dịch và tài khoản không bị báo thiếu hồ sơ.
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
    // Ghi nhớ ID để hiển thị trạng thái đang thanh toán trên đúng hóa đơn người dùng vừa chọn.
    setDangTra(hd.id);
    try {
      // [PL2 T11 - Trần Đoàn Khỏe] Chuyển sang MoMo rồi trở về BillingReturnPage.
      // payUrl dẫn tới trang trả tiền. Khi cư dân quay lại, ứng dụng còn phải tra cứu kết quả giao dịch.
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

  const header = (
    <PageHeader title="Phí & Hóa đơn của tôi" icon={<Wallet className="w-5 h-5" />}
      subtitle={duLieu ? <>Căn hộ <b className="text-primary">{duLieu.apartmentCode}</b></> : 'Khoản phí và lịch sử thanh toán của căn hộ'}
    />
  );

  if (chuaCoHoSo) return <div className="fade-in stack-lg">{header}<DangThietLapHoSo /></div>;
  if (loi && !duLieu) {
    return (
      <div className="fade-in stack-lg">
        {header}
        <Alert tone="danger" title="Không tải được khoản phí"
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setLoi(null); setLanTai(n => n + 1); }}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
          {loi}
        </Alert>
      </div>
    );
  }
  if (!duLieu) return <div className="fade-in stack-lg">{header}<LoadingState label="Đang tải khoản phí…" /></div>;

  // Dựa vào số tiền còn phải trả để hiện cảnh báo nợ, vì danh sách có cả hóa đơn đã thanh toán.
  const conNo = duLieu.totalDue > 0;

  return (
    <div className="fade-in stack-lg">
      {header}

      {/* Số tiền còn nợ là thứ cư dân cần thấy đầu tiên */}
      <Panel>
        <div className="row nowrap">
          <span className={`cd-dot-icon ${conNo ? 'warning' : 'success'}`}><Wallet className="w-5 h-5" /></span>
          <div className="flex-1">
            <div className="eyebrow">Còn nợ</div>
            <div className={`cd-money ${conNo ? '' : 'ok'}`}>{tien(duLieu.totalDue)}</div>
          </div>
          {!conNo && <Badge tone="success">Đã thanh toán hết</Badge>}
        </div>
      </Panel>

      {loi && <Alert tone="danger" onClose={() => setLoi(null)}>{loi}</Alert>}

      <Tabs className="m-0" value={tab} onChange={setTab} items={[
        { id: 'phi', label: <><Receipt className="w-4 h-4" /> Khoản phí</> },
        { id: 'giaoDich', label: <><History className="w-4 h-4" /> Lịch sử giao dịch</> },
      ]} />

      {tab === 'phi' && (
        <div className="stack">
          {duLieu.page.items.length === 0 && (
            <Panel><EmptyState icon={<Receipt className="w-5 h-5" />} title="Chưa có khoản phí nào" description="Hóa đơn hằng tháng của căn hộ sẽ hiện ở đây." /></Panel>
          )}
          {duLieu.page.items.map(hd => {
            const cfg = STATUS_CFG[hd.status] ?? STATUS_CFG.UNPAID;
            const StatusIcon = cfg.icon;
            const coTheTra = hd.status === 'UNPAID' || hd.status === 'OVERDUE';
            return (
              <Panel key={hd.id}>
                <div className="stack">
                  <div className="row items-start">
                    <div className="flex-1">
                      <div className="font-bold">Kỳ {hd.period} — {hd.code}</div>
                      <div className={`text-sm ${hd.status === 'OVERDUE' ? 'text-danger' : 'text-muted'}`}>Hạn thanh toán {hd.dueDate}</div>
                    </div>
                    <div className="stack-sm items-end">
                      <span className="cd-money-sm">{tien(hd.totalAmount)}</span>
                      <Badge tone={cfg.tone}><StatusIcon className="w-3.5 h-3.5" />&nbsp;{cfg.label}</Badge>
                    </div>
                  </div>

                  <ul className="cd-fee-lines">
                    {hd.items.map(d => (
                      <li key={d.id}>
                        <span className="text-xs text-muted nowrap">{TEN_LOAI_PHI[d.feeTypeCode] ?? d.feeTypeCode}</span>
                        <span className="flex-1">
                          {d.name}
                          {moTaChiSo(d) && <span className="cd-block text-xs text-muted">{moTaChiSo(d)}</span>}
                        </span>
                        <span>{tien(d.amount)}</span>
                      </li>
                    ))}
                  </ul>

                  {hd.note && <p className="text-sm text-muted m-0">{hd.note}</p>}

                  <div className="row justify-end cd-actions-stack">
                    <button type="button" className="btn btn-secondary" onClick={() => taiPdf(hd)} disabled={dangTaiPdf === hd.id}>
                      {dangTaiPdf === hd.id
                        ? <><RefreshCw className="w-4 h-4 spin" /> Đang tải…</>
                        : <><Download className="w-4 h-4" /> {hd.status === 'PAID' ? 'Tải biên nhận PDF' : 'Tải PDF'}</>}
                    </button>
                    {coTheTra && (
                      <button type="button" className="btn btn-primary btn-lg" onClick={() => traTien(hd)} disabled={dangTra === hd.id}>
                        {dangTra === hd.id
                          ? <><RefreshCw className="w-4 h-4 spin" /> Đang chuyển tới MoMo…</>
                          : <><Smartphone className="w-4 h-4" /> Thanh toán MoMo · {tien(hd.totalAmount - (hd.payments ?? []).filter(p => p.status === 'SUCCEEDED').reduce((s, p) => s + p.amount, 0))}</>}
                      </button>
                    )}
                  </div>
                  {hd.status === 'PROCESSING' && (
                    <p className="row gap-1 text-sm text-muted m-0">
                      <Loader2 className="w-4 h-4 spin" /> Đang chờ kết quả từ cổng thanh toán…
                    </p>
                  )}
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      {tab === 'giaoDich' && (
        <Panel title="Lịch sử giao dịch" icon={<History className="w-4 h-4 text-accent" />}>
          {dangTaiGiaoDich ? <LoadingState label="Đang tải giao dịch…" />
            : giaoDich.length === 0 ? <EmptyState icon={<History className="w-5 h-5" />} title="Chưa có giao dịch nào" description="Sau khi bạn thanh toán, giao dịch sẽ được ghi lại ở đây." />
            : giaoDich.map(g => {
              const st = TEN_TRANG_THAI_GIAO_DICH[g.status];
              const MethodIcon = g.method === 'MOMO' ? Smartphone : Banknote;
              return (
                <div key={g.id} className="list-row">
                  <span className="cd-dot-icon"><MethodIcon className="w-4 h-4" /></span>
                  <div className="flex-1">
                    <div className="font-semibold truncate">{g.invoiceCode ?? '—'} · {g.method === 'MOMO' ? 'MoMo' : 'Tiền mặt'}</div>
                    <div className="text-xs text-muted tabular">{(g.paidAt ?? g.createdAt).replace('T', ' ').slice(0, 19)}</div>
                    <div className="text-xs text-muted truncate">Mã GD: {g.providerTxnId ?? g.orderId ?? '—'}</div>
                  </div>
                  <div className="stack-sm items-end">
                    <span className="font-semibold tabular nowrap">{tien(g.amount)}</span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                </div>
              );
            })}
        </Panel>
      )}
    </div>
  );
}
