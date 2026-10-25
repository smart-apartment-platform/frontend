import { useEffect, useState } from 'react';
import { Loader2, Save, Tags } from 'lucide-react';
import { feeTypesApi, type FeeType, type FeeTypeInput } from '../api/feeTypes';
import { Alert, EmptyState, Modal, Skeleton, useToast } from '../components/ui';
import { doiLoi } from './billingShared';

/** Bản nháp một dòng: đơn giá giữ dạng chuỗi để ô nhập trống được trong lúc gõ. */
type Nhap = { name: string; unit: string; unitPrice: string; active: boolean };

const thanhNhap = (f: FeeType): Nhap =>
  ({ name: f.name, unit: f.unit, unitPrice: String(f.unitPrice), active: f.active !== false });

/** Lỗi nhập của một dòng (khớp ràng buộc backend), rỗng = hợp lệ. */
function kiemTra(n: Nhap): string {
  if (!n.name.trim()) return 'Tên không được trống';
  if (n.name.trim().length > 100) return 'Tên tối đa 100 ký tự';
  if (!n.unit.trim()) return 'Đơn vị không được trống';
  if (n.unit.trim().length > 20) return 'Đơn vị tối đa 20 ký tự';
  if (!/^\d+$/.test(n.unitPrice.trim())) return 'Đơn giá là số nguyên ≥ 0';
  return '';
}

/**
 * Đơn giá loại phí (PUT /billing/fee-types/{code}). Sửa và lưu TỪNG dòng: mỗi loại phí là một
 * bản ghi độc lập, lưu cả bảng một lần thì lỗi ở một dòng làm mất thay đổi của các dòng khác.
 * Đơn giá mới chỉ áp cho hóa đơn tạo sau — hóa đơn đã phát hành giữ nguyên số tiền.
 */
export function BillingFeeTypesModal({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [ds, setDs] = useState<FeeType[] | null>(null);
  const [nhap, setNhap] = useState<Record<string, Nhap>>({});
  const [napLoi, setNapLoi] = useState('');
  const [dangLuu, setDangLuu] = useState<string | null>(null);
  const [loiDong, setLoiDong] = useState<Record<string, string>>({});

  useEffect(() => {
    let huy = false;
    feeTypesApi.list()
      .then(r => {
        if (huy) return;
        setDs(r);
        setNhap(Object.fromEntries(r.map(f => [f.code, thanhNhap(f)])));
      })
      .catch(e => { if (!huy) setNapLoi(doiLoi(e)); });
    return () => { huy = true; };
  }, []);

  const doi = (code: string, patch: Partial<Nhap>) => {
    setNhap(cur => ({ ...cur, [code]: { ...cur[code], ...patch } }));
    setLoiDong(cur => ({ ...cur, [code]: '' }));
  };

  const daSua = (f: FeeType) => {
    const n = nhap[f.code];
    if (!n) return false;
    const goc = thanhNhap(f);
    return n.name !== goc.name || n.unit !== goc.unit || n.unitPrice.trim() !== goc.unitPrice || n.active !== goc.active;
  };

  const luu = async (f: FeeType) => {
    const n = nhap[f.code];
    const loi = kiemTra(n);
    if (loi) { setLoiDong(cur => ({ ...cur, [f.code]: loi })); return; }
    const input: FeeTypeInput = { name: n.name.trim(), unit: n.unit.trim(), unitPrice: Number(n.unitPrice.trim()), active: n.active };
    setDangLuu(f.code);
    try {
      const moi = await feeTypesApi.update(f.code, input);
      setDs(cur => cur?.map(x => x.code === f.code ? moi : x) ?? cur);
      setNhap(cur => ({ ...cur, [f.code]: thanhNhap(moi) }));
      toast.success(`Đã cập nhật "${moi.name}".`);
    } catch (e) {
      setLoiDong(cur => ({ ...cur, [f.code]: doiLoi(e) }));
    } finally { setDangLuu(null); }
  };

  const noiDung = () => {
    if (napLoi) return <Alert tone="danger" title="Không tải được danh mục loại phí">{napLoi}</Alert>;
    if (!ds) return <Skeleton lines={5} />;
    if (!ds.length) return <EmptyState icon={<Tags className="w-6 h-6" />} title="Chưa có loại phí nào" />;
    return (
      <div className="table-container ops-table fee-type-table">
        <table>
          <thead>
            <tr><th>Mã</th><th>Tên loại phí</th><th>Đơn vị</th><th className="text-right">Đơn giá (đ)</th><th>Đang dùng</th><th className="actions" /></tr>
          </thead>
          <tbody>
            {ds.map(f => {
              const n = nhap[f.code];
              if (!n) return null;
              const loi = loiDong[f.code];
              return (
                <tr key={f.code}>
                  <td className="mono nowrap">{f.code}</td>
                  <td>
                    <input className="form-input compact" aria-label={`Tên loại phí ${f.code}`} maxLength={100}
                      value={n.name} onChange={e => doi(f.code, { name: e.target.value })} />
                    {loi && <span className="cell-sub text-danger">{loi}</span>}
                  </td>
                  <td><input className="form-input compact fee-type-unit" aria-label={`Đơn vị ${f.code}`} maxLength={20}
                    value={n.unit} onChange={e => doi(f.code, { unit: e.target.value })} /></td>
                  <td className="text-right"><input className="form-input compact fee-type-price tabular" aria-label={`Đơn giá ${f.code}`}
                    type="number" min={0} step={1} inputMode="numeric"
                    value={n.unitPrice} onChange={e => doi(f.code, { unitPrice: e.target.value })} /></td>
                  <td><input type="checkbox" aria-label={`Đang dùng ${f.code}`} checked={n.active}
                    onChange={e => doi(f.code, { active: e.target.checked })} /></td>
                  <td className="actions">
                    <button type="button" className="btn btn-primary btn-sm" disabled={!daSua(f) || dangLuu !== null}
                      onClick={() => void luu(f)}>
                      {dangLuu === f.code ? <Loader2 className="w-3.5 h-3.5 spin" /> : <Save className="w-3.5 h-3.5" />} Lưu
                    </button>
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
    <Modal title="Đơn giá loại phí" icon={<Tags className="w-5 h-5" />} onClose={onClose} width={860}
      footer={<button type="button" className="btn btn-secondary" onClick={onClose}>Đóng</button>}>
      <p className="text-sm text-muted mb-4">
        Đơn giá áp dụng cho hóa đơn tạo sau khi lưu; hóa đơn đã phát hành giữ nguyên số tiền.
        Điện, nước tính theo chỉ số × đơn giá. Tắt "Đang dùng" để ẩn loại phí khỏi form hóa đơn.
      </p>
      {noiDung()}
    </Modal>
  );
}
