import { useState, useEffect, useCallback, useRef } from 'react';
import { invoicesApi, type Invoice, type GenerateResult } from '../api/invoices';
import { Receipt, Plus, Edit, Ban, RefreshCw, Wallet, CreditCard, Eye, Layers, Tags, FileSpreadsheet, Gauge } from 'lucide-react';
import { Alert, Badge, EmptyState, PageHeader, SearchBox, Skeleton, StatCard, useConfirm, useToast } from '../components/ui';
import { CON_NO, STATUS_CFG, displayStatus, doiLoi, formatPeriod, type DisplayStatus } from './billingShared';
import { InvoiceFormModal } from './BillingInvoiceFormModal';
import { BulkGenerateModal } from './BillingBulkModal';
import { BillingInvoiceDetail } from './BillingInvoiceDetail';
import { BillingFeeTypesModal } from './BillingFeeTypesModal';
import { BillingReportModal } from './BillingReportModal';
import { BillingAutoRunPanel } from './BillingAutoRunPanel';
import { MeterImportModal } from './MeterImportModal';
import '../styles/van-hanh.css';

const STATUS_FILTERS: { v: '' | DisplayStatus; l: string }[] = [
  { v: '', l: 'Tất cả trạng thái' }, { v: 'PAID', l: 'Đã thu' }, { v: 'UNPAID', l: 'Chưa thu' },
  { v: 'PROCESSING', l: 'Đang xử lý' }, { v: 'OVERDUE', l: 'Quá hạn' }, { v: 'CANCELLED', l: 'Đã hủy' },
];

/* ─── Main Page ─── */
export function BillingManagementPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'bulk' | 'feeTypes' | 'report' | 'meter' | null>(null);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const toast = useToast();
  const confirm = useConfirm();
  const [refreshing, setRefreshing] = useState(false);
  const [loiTrang, setLoiTrang] = useState('');
  const [acting, setActing] = useState<'momo' | 'manual' | 'cancel' | null>(null);
  const [actionErr, setActionErr] = useState('');
  const [taiPdf, setTaiPdf] = useState(false);
  const detailRef = useRef<HTMLElement>(null);

  // Dùng dạng hàm của setSelected để `load` không phụ thuộc `selected`. Nếu để
  // [selected] thì mỗi lần bấm chọn hóa đơn sẽ tạo `load` mới, kéo theo useEffect chạy
  // lại và fetch lại toàn bộ danh sách (nháy skeleton, và fetch 2 lần lúc mount).
  // Sau khi tải lại, đồng bộ `selected` theo id để phản ánh trạng thái mới nhất (vd
  // sau khi ghi nhận thanh toán) thay vì giữ bản cũ.
  const load = useCallback(async () => {
    setLoading(true);
    setLoiTrang('');
    try {
      // [PL2 T10 - Trần Đoàn Khỏe] Đồng bộ danh sách hóa đơn với khung chi tiết.
      const data = await invoicesApi.list();
      setInvoices(data);
      // Khi tải lại, tìm hóa đơn đang xem theo ID. Nếu trước đó chưa chọn hóa đơn nào thì mở dòng đầu tiên.
      setSelected(prev => (prev ? data.find(x => x.id === prev.id) ?? null : data[0] ?? null));
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  // Tìm theo mã căn hoặc mã hóa đơn rồi so trạng thái với nhãn mà người dùng thấy trên giao diện.
  const filtered = invoices.filter(i =>
    (i.apartment.toLowerCase().includes(search.toLowerCase()) || i.code.toLowerCase().includes(search.toLowerCase())) &&
    (statusFilter ? displayStatus(i) === statusFilter : true)
  );

  /** Chọn hóa đơn để xem. Trên màn hẹp khung chi tiết nằm dưới bảng nên cuộn xuống cho thấy. */
  const chon = (inv: Invoice) => {
    setSelected(inv);
    setActionErr('');
    if (window.matchMedia('(max-width: 1024px)').matches) {
      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };

  /** Cập nhật một hóa đơn tại chỗ (từ create/edit/cancel) mà không cần tải lại cả danh sách. */
  const applyUpdated = (i: Invoice) => {
    setInvoices(prev => {
      const idx = prev.findIndex(x => x.id === i.id);
      return idx >= 0 ? prev.map(x => x.id === i.id ? i : x) : [i, ...prev];
    });
    setSelected(prev => (prev?.id === i.id || !prev) ? i : prev);
  };

  const handleSave = (i: Invoice) => {
    applyUpdated(i);
    toast.success(modal === 'edit' ? 'Đã cập nhật hóa đơn.' : 'Đã tạo hóa đơn mới.');
  };

  const handleBulkDone = async (r: GenerateResult) => {
    // Bao ro tung ly do bo qua thay vi mot con so gop — nguoi dung can biet vi sao
    // chon 20 can ma chi ra 12 hoa don.
    const bo: string[] = [];
    if (r.alreadyInvoiced) bo.push(`${r.alreadyInvoiced} căn đã có hóa đơn kỳ này`);
    if (r.noFee) bo.push(`${r.noFee} căn chưa đặt phí quản lý`);
    if (r.notFound) bo.push(`${r.notFound} mã căn không có trong danh mục`);
    toast.success(`Đã tạo ${r.created} hóa đơn${bo.length ? ` — bỏ qua ${bo.join(', ')}` : ''}.`);
    await load();
  };

  /** Backend không có endpoint xóa hóa đơn — "hủy" (PATCH status=CANCELLED) là hành động
   *  thay thế duy nhất. */
  const cancelInvoice = async (inv: Invoice) => {
    const ok = await confirm({
      title: `Hủy hóa đơn căn hộ "${inv.apartment}"?`,
      message: `Kỳ ${formatPeriod(inv.period)}. Hành động này không thể hoàn tác.`,
      confirmText: 'Xác nhận hủy', cancelText: 'Đóng', tone: 'danger',
    });
    if (!ok) return;
    setActing('cancel'); setActionErr('');
    try {
      applyUpdated(await invoicesApi.cancel(inv.id));
      toast.success('Đã hủy hóa đơn.');
    } catch (err) {
      toast.error(doiLoi(err));
    } finally { setActing(null); }
  };

  /**
   * PROCESSING nghĩa là ĐANG có một đơn MoMo còn sống cho hóa đơn này. Mời "Thanh toán MoMo"
   * lên trên nó nay là 409 (`PaymentService.datChoDon` nhường lại đơn cũ thay vì mở đơn thứ
   * hai), còn "Ghi nhận đã thu" thì chạy được nhưng vô hiệu hóa đơn MoMo mà cư dân đang mở
   * dở — chỉ nên làm khi đã biết chắc, không phải bằng một nút bày sẵn.
   *
   * PAID/CANCELLED thì backend chặn hẳn (`PaymentService.khongConThuDuoc`).
   */
  const coTheThanhToan = (i: Invoice) =>
    i.status !== 'PAID' && i.status !== 'CANCELLED' && i.status !== 'PROCESSING';

  /**
   * Hủy thì KHÁC: backend cho hủy cả hóa đơn đang PROCESSING (`InvoiceService.update` chỉ chặn
   * PAID/CANCELLED), và chính đó là việc cần làm khi một đơn MoMo treo — lệnh hủy vô hiệu luôn
   * đơn đang chờ trong cùng transaction. Gộp nút này vào `coTheThanhToan` là lấy mất đường
   * thoát duy nhất của một hóa đơn kẹt ở PROCESSING.
   */
  const coTheHuy = (i: Invoice) => i.status !== 'PAID' && i.status !== 'CANCELLED';

  const payMoMo = async () => {
    if (!selected) return;
    setActing('momo'); setActionErr('');
    try {
      const { payUrl } = await invoicesApi.payMoMo(selected.id);
      window.location.href = payUrl;
    } catch (err) {
      setActionErr(doiLoi(err));
      setActing(null);
    }
  };

  // [PL2 T11 - Trần Đoàn Khỏe] Ghi nhận thanh toán thủ công theo số tiền còn nợ.
  const recordManual = async () => {
    if (!selected) return;
    setActing('manual'); setActionErr('');
    try {
      // Ví dụ hóa đơn 500.000 đồng đã thu 200.000 đồng thì conNo chỉ còn 300.000 đồng để ghi nhận.
      await invoicesApi.recordManual(selected.id, selected.conNo);
      toast.success('Đã ghi nhận thanh toán.');
      // Đọc lại số dư và trạng thái do máy chủ tính sau khi thu, đồng thời cập nhật khung chi tiết.
      await load();
    } catch (err) {
      setActionErr(doiLoi(err));
    } finally {
      setActing(null);
    }
  };

  const downloadPdf = async () => {
    if (!selected) return;
    setTaiPdf(true);
    try { await invoicesApi.taiPdf(selected); }
    catch (err) { toast.error(doiLoi(err)); }
    finally { setTaiPdf(false); }
  };

  const totalRevenue = invoices.filter(i => i.status === 'PAID').reduce((sum, i) => sum + i.total, 0);
  const totalPending = invoices
    .filter(i => CON_NO.includes(displayStatus(i)))
    .reduce((sum, i) => sum + i.total, 0);

  const danhSach = () => {
    if (loading && !invoices.length) return <div className="panel panel-body"><Skeleton lines={6} /></div>;
    if (loiTrang && !invoices.length) return null;
    if (!filtered.length) {
      return (
        <div className="panel">
          {invoices.length
            ? <EmptyState icon={<Receipt className="w-6 h-6" />} title="Không có hóa đơn nào phù hợp"
                description="Thử đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái." />
            : <EmptyState icon={<Receipt className="w-6 h-6" />} title="Chưa có hóa đơn nào"
                description="Tạo hóa đơn cho từng căn hoặc tạo hàng loạt cho cả kỳ."
                action={<button className="btn btn-primary" onClick={() => setModal('bulk')}><Layers className="w-4 h-4" /> Tạo hàng loạt</button>} />}
        </div>
      );
    }
    return (
      <div className="table-container panel ops-table compact-table">
        <table>
          <thead>
            <tr><th>Căn hộ</th><th>Kỳ / hạn</th><th className="text-right">Số tiền</th><th>Trạng thái</th><th className="actions">Thao tác</th></tr>
          </thead>
          <tbody>
            {filtered.map(inv => {
              const st = STATUS_CFG[displayStatus(inv)];
              return (
                <tr key={inv.id} className={`clickable${selected?.id === inv.id ? ' selected' : ''}`} onClick={() => chon(inv)}>
                  <td className="nowrap"><span className="font-semibold">{inv.apartment}</span><span className="cell-sub mono">{inv.code}</span></td>
                  <td className="tabular">{formatPeriod(inv.period)}<span className="cell-sub">Hạn {inv.dueDate}</span></td>
                  <td className="text-right tabular font-semibold">{inv.total.toLocaleString()}k</td>
                  <td><Badge tone={st.tone}>{st.label}</Badge></td>
                  <td className="actions" onClick={e => e.stopPropagation()}>
                    <span className="row-actions">
                      <button className="btn-icon" aria-label={`Xem hóa đơn ${inv.code}`} title="Xem chi tiết" onClick={() => chon(inv)}><Eye className="w-4 h-4" /></button>
                      {inv.status === 'UNPAID' && (
                        <button className="btn-icon" aria-label={`Sửa hóa đơn ${inv.code}`} title="Sửa" onClick={() => { chon(inv); setModal('edit'); }}><Edit className="w-4 h-4" /></button>
                      )}
                      {coTheHuy(inv) && (
                        <button className="btn-icon danger" aria-label={`Hủy hóa đơn ${inv.code}`} title="Hủy" disabled={acting !== null} onClick={() => void cancelInvoice(inv)}><Ban className="w-4 h-4" /></button>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="fade-in ops-page">
      {modal === 'create' && <InvoiceFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <InvoiceFormModal inv={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'bulk' && <BulkGenerateModal daCo={invoices} onClose={() => setModal(null)} onDone={handleBulkDone} />}
      {modal === 'feeTypes' && <BillingFeeTypesModal onClose={() => setModal(null)} />}
      {modal === 'report' && <BillingReportModal onClose={() => setModal(null)} />}
      {modal === 'meter' && <MeterImportModal onClose={() => setModal(null)} onDone={() => void load()} />}

      <PageHeader
        title="Quản lý phí & hóa đơn"
        subtitle="Theo dõi các khoản thu phí dịch vụ chung cư hàng tháng."
        actions={<>
          <button className="btn btn-secondary" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới
          </button>
          <button className="btn btn-secondary" onClick={() => setModal('feeTypes')}><Tags className="w-4 h-4" /> Đơn giá</button>
          <button className="btn btn-secondary" onClick={() => setModal('report')}><FileSpreadsheet className="w-4 h-4" /> Xuất báo cáo</button>
          <button className="btn btn-secondary" onClick={() => setModal('meter')}><Gauge className="w-4 h-4" /> Nhập chỉ số điện nước</button>
          <button className="btn btn-secondary" onClick={() => setModal('bulk')}><Layers className="w-4 h-4" /> Tạo hàng loạt</button>
          <button className="btn btn-primary" onClick={() => setModal('create')}><Plus className="w-4 h-4" /> Tạo hóa đơn</button>
        </>}
      />

      <div className="stack">
        {loiTrang && (
          <Alert tone="danger" title="Không tải được danh sách hóa đơn" onClose={() => setLoiTrang('')}
            action={<button className="btn btn-secondary btn-sm" onClick={handleRefresh}>Thử lại</button>}>
            {loiTrang}
          </Alert>
        )}

        <div className="ops-stats">
          <StatCard tone="success" icon={<Wallet className="w-5 h-5" />} label="Đã thu (PAID)" value={`${totalRevenue.toLocaleString()}k`} />
          <StatCard tone="warning" icon={<CreditCard className="w-5 h-5" />} label="Chưa thu" value={`${totalPending.toLocaleString()}k`} hint="Gồm chưa thanh toán, đang xử lý và quá hạn" />
          <StatCard icon={<Receipt className="w-5 h-5" />} label="Tổng hóa đơn" value={invoices.length} />
        </div>

        <BillingAutoRunPanel onRan={() => void load()} />

        <div className="grid-main-side">
          <div>
            <div className="toolbar">
              <SearchBox value={search} onChange={setSearch} placeholder="Tìm căn hộ, mã hóa đơn…" />
              <select className="form-input compact" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Lọc theo trạng thái">
                {STATUS_FILTERS.map(s => <option key={s.v} value={s.v}>{s.l}</option>)}
              </select>
              <span className="ml-auto text-xs text-muted">{filtered.length} hóa đơn</span>
            </div>
            {danhSach()}
          </div>

          <BillingInvoiceDetail
            ref={detailRef}
            inv={selected}
            acting={acting}
            actionErr={actionErr}
            canPay={!!selected && coTheThanhToan(selected)}
            canCancel={!!selected && coTheHuy(selected)}
            onEdit={() => setModal('edit')}
            onRecordManual={() => void recordManual()}
            onPayMoMo={() => void payMoMo()}
            onCancel={() => selected && void cancelInvoice(selected)}
            downloadingPdf={taiPdf}
            onDownloadPdf={() => void downloadPdf()}
          />
        </div>
      </div>
    </div>
  );
}
