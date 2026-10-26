import { useState, useEffect } from 'react';
import type { Account } from '../api/users';
import { permissionsApi, type MucQuyen } from '../api/permissions';
import { DANH_MUC_QUYEN } from '../auth/quyen';
import { ApiError } from '../api/client';
import { doiLoi } from './accountUtils';
import { Modal, Alert, Skeleton, useToast } from '../components/ui';
import { RefreshCw, Save, ShieldCheck } from 'lucide-react';

/** Chức năng cơ bản mà vai trò đã có, không phụ thuộc quyền bổ sung. */
const CHUC_NANG_CO_BAN: Record<string, string> = {
  MANAGER: 'Căn hộ, cư dân, phí & hóa đơn, yêu cầu dịch vụ, thông báo, báo cáo; xem nhật ký ra vào, cảnh báo và sự cố (chỉ xem).',
  SECURITY: 'Giám sát ra vào, mở cửa, camera, cảnh báo & sự cố, khách đến và đơn hàng, tuần tra theo ca được phân công.',
};

const TEN_VAI_TRO: Record<string, string> = { MANAGER: 'Ban quản lý', SECURITY: 'Bảo vệ', ADMIN: 'Quản trị viên', RESIDENT: 'Cư dân' };

export function PermissionModal({ account, onClose, onSaved }: {
  account: Account;
  onClose: () => void;
  onSaved: (permissions: string[]) => void;
}) {
  const toast = useToast();
  const [catalog, setCatalog] = useState<MucQuyen[]>([]);
  const [chon, setChon] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [loiTai, setLoiTai] = useState('');
  const [saving, setSaving] = useState(false);
  const [loiLuu, setLoiLuu] = useState('');
  const [daLuu, setDaLuu] = useState(false);

  useEffect(() => {
    let huy = false;
    Promise.all([permissionsApi.catalog(), permissionsApi.ofUser(account.id)])
      .then(([ds, cua]) => {
        if (huy) return;
        setCatalog(ds);
        setChon(new Set(cua.permissions));
      })
      .catch(err => { if (!huy) setLoiTai(doiLoi(err)); })
      .finally(() => { if (!huy) setLoading(false); });
    return () => { huy = true; };
  }, [account.id]);

  const sanCo = DANH_MUC_QUYEN.filter(q => q.macDinh.includes(account.role));
  const capDuoc = catalog.filter(q => q.capCho.includes(account.role));

  const doi = (ma: string) => {
    setDaLuu(false);
    setChon(prev => {
      const next = new Set(prev);
      if (next.has(ma)) next.delete(ma); else next.add(ma);
      return next;
    });
  };

  const luu = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setLoiLuu('');
    try {
      // Chỉ gửi quyền cấp được cho vai trò hiện tại; mã cũ không còn hợp lệ sẽ bị bỏ.
      const gui = capDuoc.map(q => q.ma).filter(ma => chon.has(ma));
      const kq = await permissionsApi.setForUser(account.id, gui);
      setChon(new Set(kq.permissions));
      onSaved(kq.permissions);
      setDaLuu(true);
      toast.success('Đã lưu phân quyền.');
    } catch (err) {
      setLoiLuu(err instanceof ApiError && err.status === 400
        ? `Quyền không hợp lệ cho vai trò này: ${err.detail}`
        : doiLoi(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Phân quyền — ${account.fullName || account.username} (${TEN_VAI_TRO[account.role] ?? account.role})`}
      icon={<ShieldCheck className="w-5 h-5 text-accent" />} onClose={onClose} width={640}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Đóng</button>
        <button type="submit" form="form-phan-quyen" className="btn btn-primary" disabled={saving || loading || !!loiTai}>
          {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> Lưu</>}
        </button>
      </>}>
      <form id="form-phan-quyen" onSubmit={luu} className="stack-lg">
        <section className="stack-sm">
          <h3 className="eyebrow m-0">Quyền sẵn có của vai trò</h3>
          {CHUC_NANG_CO_BAN[account.role] && (
            <p className="text-sm text-secondary m-0">Chức năng cơ bản: {CHUC_NANG_CO_BAN[account.role]}</p>
          )}
          <ul className="perm-list">
            {sanCo.map(q => (
              <li key={q.ma}>
                <label className="perm-item is-locked">
                  <input type="checkbox" className="custom-checkbox" checked disabled />
                  <span>
                    <span className="perm-name">{q.ten}</span>
                    <span className="perm-desc">{q.moTa}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section className="stack-sm">
          <h3 className="eyebrow m-0">Quyền bổ sung</h3>
          {loading ? <Skeleton lines={3} />
            : loiTai ? <Alert tone="danger" title="Không tải được quyền của tài khoản">{loiTai}</Alert>
            : capDuoc.length === 0 ? <p className="text-sm text-muted m-0">Không có quyền nào cấp thêm được cho vai trò này.</p>
            : (
              <ul className="perm-list">
                {capDuoc.map(q => (
                  <li key={q.ma}>
                    <label className="perm-item">
                      <input type="checkbox" className="custom-checkbox" checked={chon.has(q.ma)} onChange={() => doi(q.ma)} />
                      <span>
                        <span className="perm-name">{q.ten}</span>
                        <span className="perm-desc">{q.moTa}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
        </section>

        {loiLuu && <Alert tone="danger">{loiLuu}</Alert>}
        {daLuu && <Alert tone="info">Có hiệu lực khi người dùng đăng nhập lại hoặc sau tối đa 15 phút.</Alert>}
      </form>
    </Modal>
  );
}
