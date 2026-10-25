import { useState } from 'react';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import { billingReportsApi } from '../api/billingReports';
import { Alert, Field, Modal, useToast } from '../components/ui';
import { doiLoi } from './billingShared';

/** "YYYY-MM" của tháng hiện tại lùi `lui` tháng. */
function ky(lui = 0): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - lui);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Xuất báo cáo thu phí Excel theo KỲ hóa đơn (gồm hai đầu). Mặc định 12 kỳ gần nhất, giống
 * mặc định của backend. File gồm: tổng hợp theo kỳ, công nợ theo căn hộ, chi tiết hóa đơn.
 */
export function BillingReportModal({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [from, setFrom] = useState(() => ky(11));
  const [to, setTo] = useState(() => ky());
  const [dangTai, setDangTai] = useState(false);
  const [loi, setLoi] = useState('');

  const sai = !from || !to ? 'Chọn đủ từ kỳ và đến kỳ.' : from > to ? 'Từ kỳ phải trước hoặc bằng đến kỳ.' : '';

  const tai = async () => {
    if (sai) return;
    setDangTai(true); setLoi('');
    try {
      await billingReportsApi.taiDoanhThu(from, to);
      toast.success('Đã tải báo cáo thu phí.');
      onClose();
    } catch (e) { setLoi(doiLoi(e)); } finally { setDangTai(false); }
  };

  return (
    <Modal title="Xuất báo cáo thu phí" icon={<FileSpreadsheet className="w-5 h-5" />} onClose={onClose}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Hủy</button>
        <button type="button" className="btn btn-primary" onClick={() => void tai()} disabled={dangTai || !!sai}>
          {dangTai ? <><Loader2 className="w-4 h-4 spin" /> Đang xuất…</> : <><FileSpreadsheet className="w-4 h-4" /> Tải Excel</>}
        </button>
      </>}>
      <p className="text-sm text-muted mb-4">
        Báo cáo gồm ba trang: tổng hợp theo kỳ, công nợ theo căn hộ và chi tiết hóa đơn. Hóa đơn đã hủy không tính vào tổng.
      </p>
      <div className="form-grid">
        <Field label="Từ kỳ" htmlFor="bao-cao-tu" required>
          <input id="bao-cao-tu" className="form-input" type="month" required value={from} max={to || undefined}
            onChange={e => setFrom(e.target.value)} />
        </Field>
        <Field label="Đến kỳ" htmlFor="bao-cao-den" required>
          <input id="bao-cao-den" className="form-input" type="month" required value={to} min={from || undefined}
            onChange={e => setTo(e.target.value)} />
        </Field>
      </div>
      {sai && <Alert tone="warning">{sai}</Alert>}
      {loi && <Alert tone="danger" title="Không xuất được báo cáo">{loi}</Alert>}
    </Modal>
  );
}
