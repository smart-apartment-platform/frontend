import { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { patrolHandoverApi, type BanGiaoCuaToi, type CaHienTai } from '../../api/patrol';
import { ApiError } from '../../api/client';
import { Alert, Field, Panel, useToast } from '../../components/ui';
import { BanGiaoChiTiet } from '../patrol/BanGiaoChiTiet';
import { nhanCa } from '../patrol/tuan';
import '../../styles/tuan-tra.css';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');

/** Biên bản chờ mình nhận (đầu ca) và nút bàn giao ca của mình (cuối ca). */
export function BanGiaoKhoi({ ca, onDoi }: { ca: CaHienTai; onDoi: () => void }) {
  const toast = useToast();
  const [bg, setBg] = useState<BanGiaoCuaToi | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [moForm, setMoForm] = useState(false);
  const [ghiChu, setGhiChu] = useState('');
  const [dangGui, setDangGui] = useState(false);

  const tai = useCallback(async () => {
    try { setBg(await patrolHandoverApi.mine()); setLoi(null); } catch (e) { setLoi(loiCua(e)); }
  }, []);
  useEffect(() => {
    void tai();
    const t = setInterval(() => { void tai(); }, 60_000);
    return () => clearInterval(t);
  }, [tai]);

  const lam = async (viec: () => Promise<unknown>, xong: string) => {
    setDangGui(true);
    try { await viec(); toast.success(xong); await tai(); onDoi(); } catch (e) { toast.error(loiCua(e)); } finally { setDangGui(false); }
  };

  const nutThuLai = <button type="button" className="btn btn-secondary btn-sm" onClick={() => void tai()}><RefreshCw className="w-4 h-4" /> Thử lại</button>;

  if (!bg) return loi ? <Alert tone="danger" title="Không tải được biên bản bàn giao" action={nutThuLai}>{loi}</Alert> : null;
  const pc = ca.phanCong;
  const cuaCaNay = pc ? bg.daGiao.find(b => b.phanCongGiaoId === pc.id) : undefined;
  // Không có gì để hiện thì không chiếm chỗ trong trang.
  if (!loi && bg.choNhan.length === 0 && !(pc && (cuaCaNay || ca.dangTrongCa))) return null;

  return (
    <div className="stack">
      {loi && <Alert tone="danger" title="Không cập nhật được biên bản bàn giao" action={nutThuLai}>{loi}</Alert>}
      {bg.choNhan.map(b => (
        <Panel key={b.id} className="tt-handover-pending" title="Biên bản bàn giao chờ bạn nhận" icon={<ArrowRightLeft className="w-5 h-5 text-warning" />}
          footer={<>
            {!b.coTheNhan && <span className="text-sm text-muted mr-auto">Xác nhận được khi vào ca</span>}
            <button type="button" className="btn btn-primary btn-lg" title={b.coTheNhan ? undefined : 'Xác nhận được khi vào ca'}
              disabled={dangGui || !b.coTheNhan} onClick={() => void lam(() => patrolHandoverApi.receive(b.id), 'Đã nhận bàn giao ca.')}>
              <CheckCircle2 className="w-5 h-5" /> Đã nhận
            </button>
          </>}>
          <BanGiaoChiTiet bg={b} />
        </Panel>
      ))}
      {pc && cuaCaNay && (
        cuaCaNay.nguoiNhan
          ? <Alert tone="success" title="Đã bàn giao">{cuaCaNay.nguoiNhan} đã nhận.</Alert>
          : <Alert tone="info" title="Đã bàn giao">
              <span className="row gap-2"><Clock className="w-4 h-4" /> {cuaCaNay.nhanCaTruc ? `Chờ ${nhanCa(cuaCaNay.nhanCaTruc)} nhận.` : 'Không có ca sau, chờ quản lý xem.'}</span>
            </Alert>
      )}
      {pc && !cuaCaNay && ca.dangTrongCa && (
        !moForm
          ? <div>
              <button type="button" className="btn btn-secondary btn-lg" onClick={() => setMoForm(true)}>
                <ArrowRightLeft className="w-5 h-5" /> Bàn giao ca
              </button>
            </div>
          : <Panel title="Bàn giao ca" icon={<ArrowRightLeft className="w-5 h-5 text-accent" />}
              footer={<>
                <button type="button" className="btn btn-secondary btn-lg" onClick={() => setMoForm(false)} disabled={dangGui}>Hủy</button>
                <button type="button" className="btn btn-primary btn-lg" disabled={dangGui}
                  onClick={() => void lam(async () => { await patrolHandoverApi.handover(pc.id, ghiChu.trim() || null); setMoForm(false); setGhiChu(''); }, 'Đã bàn giao ca.')}>
                  {dangGui ? 'Đang gửi…' : 'Xác nhận bàn giao'}
                </button>
              </>}>
              <p className="text-sm text-muted mb-4">Biên bản tự gom tiến độ tuần tra ({ca.daKiemTra}/{ca.tongDiem} điểm), các điểm có vấn đề và sự cố đang mở.</p>
              <Field label="Ghi chú cho ca sau" htmlFor="ban-giao-ghi-chu" hint="Không bắt buộc, tối đa 1000 ký tự.">
                <textarea id="ban-giao-ghi-chu" className="form-input" rows={3} maxLength={1000} value={ghiChu} onChange={e => setGhiChu(e.target.value)} />
              </Field>
            </Panel>
      )}
    </div>
  );
}
