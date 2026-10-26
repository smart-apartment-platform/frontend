import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, RefreshCw, UserPlus, X } from 'lucide-react';
import { patrolAdminApi, type CaTruc, type KhuVuc, type PhanCong } from '../../api/patrol';
import { usersApi } from '../../api/users';
import { staffApi, staffName } from '../../api/staff';
import { useAuth } from '../../auth/useAuth';
import { ApiError } from '../../api/client';
import { Alert, EmptyState, Field, LoadingState, Modal, useConfirm, useToast } from '../../components/ui';
import { congNgay, dauTuan, isoNgay, nhanNgay } from './tuan';
import '../../styles/tuan-tra.css';

const loiCua = (e: unknown) => (e instanceof ApiError ? e.detail : 'Không gọi được máy chủ');

/** Lưới tuần: hàng = khu vực, cột = ngày; mỗi ô liệt kê bảo vệ theo ca. */
export function PhanCongTab({ chiXem }: { chiXem: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [tuan, setTuan] = useState(() => dauTuan(new Date()));
  const [khuVuc, setKhuVuc] = useState<KhuVuc[]>([]);
  const [ca, setCa] = useState<CaTruc[]>([]);
  const [lich, setLich] = useState<PhanCong[]>([]);
  const [baoVe, setBaoVe] = useState<{ id: string; fullName: string; username: string }[]>([]);
  const laAdmin = (useAuth().user?.roles ?? []).includes('ADMIN');
  const [dangTai, setDangTai] = useState(true);
  const [dangTaiLich, setDangTaiLich] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [o, setO] = useState<{ khuVucId: string; ngay: string } | null>(null);
  const [caChon, setCaChon] = useState('');
  const [baoVeChon, setBaoVeChon] = useState('');
  const [dangLuu, setDangLuu] = useState(false);

  const ngay = useMemo(() => Array.from({ length: 7 }, (_, i) => congNgay(tuan, i)), [tuan]);

  // Luôn hiện khu vực/ca đang dùng; khu vực/ca đã tắt chỉ hiện khi tuần này còn phân công (để gỡ được).
  const khuVucHienThi = useMemo(
    () => khuVuc.filter(k => k.dangDung || lich.some(p => p.khuVucId === k.id)), [khuVuc, lich]);
  const caHienThi = useMemo(
    () => ca.filter(c => c.dangDung || lich.some(p => p.caTrucId === c.id)), [ca, lich]);
  const coKhuVucVaCa = khuVuc.some(k => k.dangDung) && ca.some(c => c.dangDung);

  const taiLich = useCallback(async () => {
    setDangTaiLich(true);
    try { setLich(await patrolAdminApi.assignments(isoNgay(ngay[0]), isoNgay(ngay[6]))); } catch (e) { setLoi(loiCua(e)); } finally { setDangTaiLich(false); }
  }, [ngay]);

  const taiDanhMuc = useCallback(async () => {
    setDangTai(true); setLoi(null);
    try {
      const [kv, c] = await Promise.all([patrolAdminApi.zones(), patrolAdminApi.shifts()]);
      setKhuVuc(kv);
      setCa(c);
    } catch (e) { setLoi(loiCua(e)); }
    // Chỉ người được sửa mới cần danh sách bảo vệ. ADMIN đọc /identity/users; người được cấp
    // PATROL_CONFIG không vào được /identity/** nên đọc /identity/staff (nhân viên đang hoạt động).
    if (!chiXem) {
      try {
        setBaoVe(laAdmin
          ? (await usersApi.list()).filter(u => u.role === 'SECURITY' && u.status === 'ACTIVE')
          : (await staffApi.list()).filter(m => m.roles.includes('SECURITY')).map(m => ({ id: m.id, fullName: staffName(m), username: m.username })));
      }
      catch (e) { toast.error(`Không tải được danh sách bảo vệ: ${loiCua(e)}`); }
    }
    setDangTai(false);
  }, [chiXem, laAdmin, toast]);

  useEffect(() => { void taiDanhMuc(); }, [taiDanhMuc]);
  useEffect(() => { void taiLich(); }, [taiLich]);

  const taiLai = () => { void taiDanhMuc(); void taiLich(); };

  const lam = async (viec: () => Promise<unknown>, xong: string) => {
    try { await viec(); toast.success(xong); await taiLich(); } catch (e) { toast.error(loiCua(e)); }
  };

  const themPhanCong = async () => {
    const bv = baoVe.find(b => b.id === baoVeChon);
    if (!o || !caChon || !bv) return;
    setDangLuu(true);
    await lam(async () => {
      await patrolAdminApi.assign({ ngay: o.ngay, caTrucId: caChon, khuVucId: o.khuVucId, baoVeId: bv.id, baoVeTen: bv.fullName });
      setBaoVeChon('');
    }, `Đã phân công ${bv.fullName}.`);
    setDangLuu(false);
  };

  const boPhanCong = async (p: PhanCong, tenCa: string) => {
    if (!(await confirm({
      title: 'Bỏ phân công?',
      message: <><b>{p.baoVeTen}</b> sẽ không còn trực {tenCa} ngày {p.ngay}.</>,
      confirmText: 'Bỏ phân công', tone: 'danger',
    }))) return;
    await lam(() => patrolAdminApi.unassign(p.id), 'Đã bỏ phân công.');
  };

  const kvCuaO = o ? khuVuc.find(k => k.id === o.khuVucId) : undefined;
  const trongOChon = o ? lich.filter(p => p.khuVucId === o.khuVucId && p.ngay === o.ngay) : [];

  return (
    <div className="stack">
      {!chiXem && o && (
        <Modal title="Phân công bảo vệ" icon={<UserPlus className="w-5 h-5 text-accent" />} width={480}
          onClose={() => { if (!dangLuu) setO(null); }}
          footer={<>
            <button type="button" className="btn btn-secondary" onClick={() => setO(null)} disabled={dangLuu}>Đóng</button>
            <button type="button" className="btn btn-primary" disabled={!caChon || !baoVeChon || dangLuu} onClick={() => void themPhanCong()}>
              <Plus className="w-4 h-4" /> {dangLuu ? 'Đang lưu…' : 'Phân công'}
            </button>
          </>}>
          <div className="stack-sm">
            <div><b>{kvCuaO?.ten}</b> · <span className="tabular">{o.ngay}</span></div>
            {trongOChon.length > 0 && (
              <div className="text-sm text-muted">
                Đã phân công: {trongOChon.map(p => `${p.baoVeTen} (${ca.find(c => c.id === p.caTrucId)?.ten ?? '?'})`).join(', ')}
              </div>
            )}
          </div>
          <Field label="Ca trực" htmlFor="pc-ca" required>
            <select id="pc-ca" className="form-input" value={caChon} onChange={e => setCaChon(e.target.value)}>
              <option value="">Chọn ca</option>
              {ca.filter(c => c.dangDung).map(c => <option key={c.id} value={c.id}>{c.ten} ({c.gioBatDau.slice(0, 5)}–{c.gioKetThuc.slice(0, 5)})</option>)}
            </select>
          </Field>
          <Field label="Bảo vệ" htmlFor="pc-bv" required hint={baoVe.length === 0 ? 'Chưa có tài khoản bảo vệ nào đang hoạt động.' : undefined}>
            <select id="pc-bv" className="form-input" value={baoVeChon} onChange={e => setBaoVeChon(e.target.value)}>
              <option value="">Chọn bảo vệ</option>
              {baoVe.map(b => <option key={b.id} value={b.id}>{b.fullName} ({b.username})</option>)}
            </select>
          </Field>
        </Modal>
      )}

      <div className="toolbar">
        <div className="row nowrap gap-2">
          <button type="button" className="btn-icon" aria-label="Tuần trước" title="Tuần trước" onClick={() => setTuan(t => congNgay(t, -7))}><ChevronLeft className="w-4 h-4" /></button>
          <b className="tt-week-label tabular">Tuần {nhanNgay(ngay[0])} – {nhanNgay(ngay[6])}</b>
          <button type="button" className="btn-icon" aria-label="Tuần sau" title="Tuần sau" onClick={() => setTuan(t => congNgay(t, 7))}><ChevronRight className="w-4 h-4" /></button>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTuan(dauTuan(new Date()))}>Tuần này</button>
        <span className="ml-auto text-sm text-muted">{lich.length} lượt phân công</span>
        <button type="button" className="btn-icon" onClick={taiLai} disabled={dangTai || dangTaiLich} aria-label="Tải lại lịch phân công" title="Tải lại">
          <RefreshCw className={`w-4 h-4 ${dangTai || dangTaiLich ? 'spin' : ''}`} />
        </button>
      </div>

      {loi && !dangTai ? (
        <Alert tone="danger" title="Không tải được lịch phân công"
          action={<button type="button" className="btn btn-secondary btn-sm" onClick={taiLai}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
          {loi}
        </Alert>
      ) : dangTai ? (
        <div className="panel"><LoadingState label="Đang tải lịch phân công…" /></div>
      ) : !coKhuVucVaCa ? (
        <div className="panel">
          <EmptyState icon={<CalendarDays className="w-5 h-5" />} title="Chưa phân công được"
            description="Cần ít nhất một khu vực và một ca đang dùng để phân công. Tạo ở tab Khu vực và Ca trực." />
        </div>
      ) : (
        <div className="table-container panel">
          <table className="tt-assign-table">
            <thead><tr><th>Khu vực</th>{ngay.map(d => <th key={isoNgay(d)} className="nowrap">{nhanNgay(d)}</th>)}</tr></thead>
            <tbody>{khuVucHienThi.map(k => (
              <tr key={k.id} className={k.dangDung ? '' : 'tt-off'}>
                <td><b>{k.ten}</b>{!k.dangDung && <span className="cell-sub">Đã tắt</span>}</td>
                {ngay.map(d => {
                  const iso = isoNgay(d);
                  const trongO = lich.filter(p => p.khuVucId === k.id && p.ngay === iso);
                  return (
                    <td key={iso}>
                      {caHienThi.map(c => {
                        const ds = trongO.filter(p => p.caTrucId === c.id);
                        if (ds.length === 0) return null;
                        return (
                          <div key={c.id} className="tt-assign-shift">
                            <div className={`text-xs text-muted ${c.dangDung ? '' : 'tt-off'}`}>{c.ten}{!c.dangDung && ' (đã tắt)'}</div>
                            {ds.map(p => (
                              <div key={p.id} className="tt-assign-person">
                                <span>{p.baoVeTen}</span>
                                {!chiXem && <button type="button" className="btn-icon danger" aria-label={`Bỏ phân công ${p.baoVeTen}`} title="Bỏ phân công"
                                  onClick={() => void boPhanCong(p, c.ten)}><X className="w-3 h-3" /></button>}
                              </div>
                            ))}
                          </div>
                        );
                      })}
                      {!chiXem && k.dangDung && <button type="button" className="btn btn-ghost btn-sm" aria-label={`Phân công ${k.ten} ${nhanNgay(d)}`} title="Phân công"
                        onClick={() => setO({ khuVucId: k.id, ngay: iso })}><Plus className="w-3 h-3" /></button>}
                    </td>
                  );
                })}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
