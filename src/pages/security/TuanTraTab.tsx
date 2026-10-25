import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, Footprints, Lock, RefreshCw, Send } from 'lucide-react';
import { patrolGuardApi, type CaHienTai, type DiemChecklist } from '../../api/patrol';
import { filesApi } from '../../api/files';
import { ApiError } from '../../api/client';
import { AuthenticatedImage } from '../../components/AuthenticatedImage';
import { Alert, Badge, EmptyState, Field, LoadingState, Panel, useToast } from '../../components/ui';
import { BaoCaoPanel } from '../patrol/BaoCaoPanel';
import { BanGiaoKhoi } from './BanGiaoKhoi';
import { nhanCa } from '../patrol/tuan';
import '../../styles/tuan-tra.css';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');
const gio = (iso: string | null) => (iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '');

/** Checklist tuần tra của ca hiện tại. Ngoài ca: chỉ xem (backend cũng chặn ghi — Q2). */
export function TuanTraTab() {
  const toast = useToast();
  const [ca, setCa] = useState<CaHienTai | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [moVanDe, setMoVanDe] = useState<string | null>(null);
  const [ghiChu, setGhiChu] = useState('');
  const [anh, setAnh] = useState<File | null>(null);
  const [dangGui, setDangGui] = useState(false);
  const [lamMoi, setLamMoi] = useState(0);

  const tai = useCallback(async () => {
    try { setCa(await patrolGuardApi.current()); setLoi(null); } catch (e) { setLoi(loiCua(e)); }
  }, []);
  useEffect(() => { void tai(); }, [tai]);

  const danhDau = async (d: DiemChecklist, trangThai: 'OK' | 'VAN_DE') => {
    if (!ca?.phanCong) return;
    setDangGui(true);
    try {
      let anhUrl: string | null = null;
      if (trangThai === 'VAN_DE') {
        if (!ghiChu.trim() || !anh) { toast.warning('Có vấn đề thì phải ghi chú và chụp ảnh.'); return; }
        anhUrl = await filesApi.upload(anh);
      }
      await patrolGuardApi.mark(ca.phanCong.id, d.diemId, { trangThai, ghiChu: trangThai === 'VAN_DE' ? ghiChu.trim() : null, anhUrl });
      setMoVanDe(null); setGhiChu(''); setAnh(null);
      toast.success(trangThai === 'OK' ? `Đã ghi nhận "${d.ten}" OK.` : `Đã gửi báo cáo vấn đề tại "${d.ten}".`);
      await tai();
      setLamMoi(n => n + 1);
    } catch (e) { toast.error(loiCua(e)); } finally { setDangGui(false); }
  };

  const nutThuLai = <button type="button" className="btn btn-secondary btn-sm" onClick={() => void tai()}><RefreshCw className="w-4 h-4" /> Thử lại</button>;

  if (!ca) {
    return loi
      ? <Alert tone="danger" title="Không tải được ca tuần tra" action={nutThuLai}>{loi}</Alert>
      : <div className="panel"><LoadingState label="Đang tải ca tuần tra…" /></div>;
  }
  const pc = ca.phanCong;
  const chiXem = !ca.dangTrongCa || ca.daBanGiao;
  const phanTram = ca.tongDiem ? Math.round((ca.daKiemTra / ca.tongDiem) * 100) : 0;
  const caSapToi = !!ca.batDau && new Date(ca.batDau) > new Date();
  // Lý do nút ghi bị khóa — hiện ở tooltip của nút và nhãn khóa.
  const lyDoKhoa = !ca.dangTrongCa
    ? (caSapToi ? 'Ca sắp tới — chỉ xem' : 'Ngoài ca trực — chỉ xem')
    : ca.daBanGiao ? 'Ca đã bàn giao — kết quả tuần tra đã khóa' : undefined;

  return (
    <div className="stack-lg">
      {loi && <Alert tone="danger" title="Không cập nhật được ca tuần tra" action={nutThuLai}>{loi}</Alert>}

      <Panel title="Tuần tra" icon={<Footprints className="w-5 h-5 text-accent" />}
        actions={pc && <span className="font-semibold tabular">{ca.daKiemTra}/{ca.tongDiem} điểm</span>}>
        <div className="stack">
          <BanGiaoKhoi ca={ca} onDoi={() => { void tai(); setLamMoi(n => n + 1); }} />
          {!pc ? (
            <EmptyState icon={<Footprints className="w-5 h-5" />} title="Không có ca trực" description="Bạn không có ca trực nào hôm nay hoặc trong 7 ngày tới." />
          ) : (
            <>
              <div className="stack-sm">
                <div className="row">
                  <span><b>{pc.khuVucTen}</b> · {nhanCa(pc.caTrucTen)} · <span className="tabular">{gio(ca.batDau)} – {gio(ca.ketThuc)}</span></span>
                  {!ca.dangTrongCa && <Badge tone="warning"><Lock className="w-3 h-3" /> {lyDoKhoa}</Badge>}
                </div>
                <div className="tt-progress" role="progressbar" aria-label="Tiến độ tuần tra" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phanTram}>
                  <span style={{ width: `${phanTram}%` }} />
                </div>
              </div>
              {ca.daBanGiao && <Alert tone="info" title="Ca đã bàn giao">Kết quả tuần tra đã khóa.</Alert>}

              {ca.diem.length === 0 && <EmptyState icon={<CheckCircle2 className="w-5 h-5" />} title="Khu vực chưa có điểm kiểm tra" description="Báo quản lý thêm điểm kiểm tra cho khu vực này." />}
              {ca.diem.map(d => (
                <div key={d.diemId} className={`tt-check-item stack-sm ${d.trangThai === 'OK' ? 'ok' : d.trangThai === 'VAN_DE' ? 'van-de' : ''} ${d.dangDung ? '' : 'tt-off'}`}>
                  <div className="row">
                    <div className="flex-1">
                      <div className="font-semibold">{d.thuTu + 1}. {d.ten}</div>
                      {d.huongDan && <div className="text-sm text-muted">{d.huongDan}</div>}
                      <div className="row gap-2 mt-2">
                        {d.trangThai === 'OK' && <Badge tone="success"><CheckCircle2 className="w-3 h-3" /> OK · {gio(d.kiemTraLuc)}</Badge>}
                        {d.trangThai === 'VAN_DE' && <Badge tone="warning"><AlertTriangle className="w-3 h-3" /> Có vấn đề · {gio(d.kiemTraLuc)}</Badge>}
                        {!d.dangDung && <Badge tone="neutral">Điểm đã tắt</Badge>}
                      </div>
                    </div>
                    {d.dangDung && (
                      <div className="tt-check-actions">
                        <button type="button" className="btn btn-success btn-lg" disabled={chiXem || dangGui} title={lyDoKhoa}
                          onClick={() => void danhDau(d, 'OK')}><CheckCircle2 className="w-5 h-5" /> OK</button>
                        <button type="button" className="btn btn-secondary btn-lg" disabled={chiXem || dangGui} title={lyDoKhoa}
                          aria-expanded={moVanDe === d.diemId}
                          onClick={() => { setMoVanDe(moVanDe === d.diemId ? null : d.diemId); setGhiChu(''); setAnh(null); }}>
                          <AlertTriangle className="w-5 h-5" /> Có vấn đề
                        </button>
                      </div>
                    )}
                  </div>
                  {d.trangThai === 'VAN_DE' && (d.anhUrl || d.ghiChu) && (
                    <div className="row nowrap items-start">
                      {d.anhUrl && <AuthenticatedImage src={d.anhUrl} alt={`Ảnh ${d.ten}`} className="tt-thumb-lg" />}
                      <span className="text-sm">{d.ghiChu}</span>
                    </div>
                  )}
                  {moVanDe === d.diemId && !chiXem && (
                    <div className="stack-sm">
                      <Field label="Mô tả vấn đề" htmlFor={`van-de-${d.diemId}`} required>
                        <textarea id={`van-de-${d.diemId}`} className="form-input" rows={2} placeholder="Mô tả vấn đề (bắt buộc)" value={ghiChu} onChange={e => setGhiChu(e.target.value)} />
                      </Field>
                      <div className="row">
                        <label className="btn btn-secondary btn-lg tt-file-label">
                          <Camera className="w-5 h-5" /> <span className="truncate">{anh ? anh.name : 'Chụp / chọn ảnh (bắt buộc)'}</span>
                          <input type="file" accept="image/*" capture="environment" className="tt-file-input" onChange={e => setAnh(e.target.files?.[0] ?? null)} />
                        </label>
                        <button type="button" className="btn btn-primary btn-lg"
                          disabled={dangGui || !ghiChu.trim() || !anh} title={!ghiChu.trim() || !anh ? 'Cần mô tả và ảnh' : undefined}
                          onClick={() => void danhDau(d, 'VAN_DE')}>
                          <Send className="w-5 h-5" /> {dangGui ? 'Đang gửi…' : 'Gửi báo cáo vấn đề'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      </Panel>

      <section className="stack">
        <h2 className="text-lg font-semibold">Báo cáo của tôi</h2>
        <BaoCaoPanel coLoc={false} lamMoi={lamMoi} />
      </section>
    </div>
  );
}
