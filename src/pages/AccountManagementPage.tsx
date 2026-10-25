import { useState, useEffect, useCallback } from 'react';
import { usersApi, type Account } from '../api/users';
import { PageHeader, Panel, Alert, EmptyState, Skeleton, StatCard, SearchBox, useToast, useConfirm } from '../components/ui';
import { DetailModal, EditModal, CreateModal, RoleBadge, StatusBadge } from './AccountModals';
import { doiLoi } from './accountUtils';
import '../styles/quan-tri.css';
import {
  Plus, Lock, Unlock, Users, ShieldAlert, CheckCircle2, UserCircle2,
  Eye, Edit, Trash2, Download, RefreshCw, SearchX,
} from 'lucide-react';

type ModalState =
  | { type: 'view'; account: Account }
  | { type: 'edit'; account: Account }
  | { type: 'create' }
  | null;

export function AccountManagementPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  const [modal, setModal] = useState<ModalState>(null);
  const toast = useToast();
  const confirm = useConfirm();

  const [loiTrang, setLoiTrang] = useState('');

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setLoiTrang('');
    try {
      setAccounts(await usersApi.list());
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAccounts(); }, [loadAccounts]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAccounts();
    setRefreshing(false);
  };

  const handleToggleStatus = async (acc: Account) => {
    const truoc = accounts.find(a => a.id === acc.id);
    if (!truoc) return;
    const sau = truoc.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    if (sau === 'LOCKED' && !(await confirm({
      title: `Khóa tài khoản "${truoc.username}"?`,
      message: 'Người dùng sẽ không đăng nhập được cho tới khi được mở khóa.',
      confirmText: 'Khóa tài khoản',
      tone: 'danger',
    }))) return;

    // Đổi giao diện trước cho mượt, nhưng PHẢI hoàn tác nếu máy chủ từ chối — backend
    // chặn việc tự khóa mình hoặc khóa quản trị viên cuối cùng, không hoàn tác thì màn
    // hình hiển thị một trạng thái không hề tồn tại trong database.
    setAccounts(prev => prev.map(a => a.id === acc.id ? { ...a, status: sau } : a));
    try {
      await usersApi.update(acc.id, { status: sau });
      toast.success(sau === 'LOCKED' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.');
    } catch (err) {
      setAccounts(prev => prev.map(a => a.id === acc.id ? truoc : a));
      toast.error(doiLoi(err));
    }
  };

  const handleDelete = async (acc: Account) => {
    if (!(await confirm({
      title: `Xóa tài khoản "${acc.username}"?`,
      message: <>Hành động này không thể hoàn tác. Mọi dữ liệu liên quan đến tài khoản này sẽ bị xóa vĩnh viễn.<br /><span className="text-xs text-muted">Vai trò: {acc.role} · ID: {acc.id}</span></>,
      confirmText: 'Xác nhận xóa',
      tone: 'danger',
    }))) return;
    try {
      await usersApi.remove(acc.id);
      setAccounts(prev => prev.filter(a => a.id !== acc.id));
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(acc.id);
        return next;
      });
      toast.success('Đã xóa tài khoản thành công.');
    } catch (err) {
      toast.error(doiLoi(err));
    }
  };

  /** Xuất đúng những dòng đang hiển thị sau tìm kiếm/lọc, không phải toàn bộ bảng. */
  const xuatCsv = () => {
    const oCsv = (v: string) => `"${v.replace(/"/g, '""')}"`;  // bọc để dấu phẩy trong tên không tách cột
    const dong = [
      ['Tên đăng nhập', 'Họ và tên', 'Email', 'Vai trò', 'Trạng thái', 'Ngày tạo'],
      ...filteredAccounts.map(a => [a.username, a.fullName, a.email, a.role, a.status, a.createdAt]),
    ];
    // ﻿ (BOM) để Excel hiểu đúng UTF-8, thiếu nó thì tiếng Việt hiển thị sai.
    const blob = new Blob(['﻿' + dong.map(r => r.map(oCsv).join(',')).join('\n')],
      { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tai-khoan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedIds(e.target.checked ? new Set(filteredAccounts.map(a => a.id)) : new Set());
  };

  const handleSelectOne = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const filteredAccounts = accounts.filter(a => {
    const tu = searchTerm.trim().toLowerCase();
    const khop = !tu
      || a.username.toLowerCase().includes(tu)
      || a.fullName.toLowerCase().includes(tu)
      || a.email.toLowerCase().includes(tu);
    return khop && (roleFilter ? a.role === roleFilter : true);
  });

  const totalActive = accounts.filter(a => a.status === 'ACTIVE').length;
  const totalLocked = accounts.filter(a => a.status === 'LOCKED').length;
  const dangLoc = !!searchTerm.trim() || !!roleFilter;

  const renderRows = () => {
    if (loading) {
      return Array.from({ length: 5 }).map((_, i) => (
        <tr key={i}><td colSpan={6}><Skeleton lines={1} /></td></tr>
      ));
    }
    if (filteredAccounts.length === 0) {
      return (
        <tr>
          <td colSpan={6}>
            {dangLoc ? (
              <EmptyState icon={<SearchX className="w-5 h-5" />} title="Không tìm thấy tài khoản nào phù hợp"
                description="Thử từ khóa khác hoặc bỏ bộ lọc vai trò."
                action={<button className="btn btn-secondary btn-sm" onClick={() => { setSearchTerm(''); setRoleFilter(''); }}>Xóa bộ lọc</button>} />
            ) : (
              <EmptyState icon={<Users className="w-5 h-5" />} title="Chưa có tài khoản nào"
                description="Tạo tài khoản đầu tiên để cấp quyền truy cập hệ thống."
                action={<button className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'create' })}><Plus className="w-4 h-4" /> Thêm tài khoản</button>} />
            )}
          </td>
        </tr>
      );
    }
    return filteredAccounts.map(acc => {
      const isSel = selectedIds.has(acc.id);
      const khoa = acc.status === 'ACTIVE';
      return (
        <tr key={acc.id} className={isSel ? 'selected' : ''}>
          <td>
            <input type="checkbox" className="custom-checkbox" checked={isSel} onChange={() => handleSelectOne(acc.id)}
              aria-label={`Chọn ${acc.username}`} />
          </td>
          <td>
            <div className="row nowrap">
              <span className={`account-avatar role-${acc.role}`}><UserCircle2 className="w-5 h-5" /></span>
              <div className="flex-1">
                <div className="font-semibold text-sm truncate">{acc.username}</div>
                {/* Trước đây là mã giả "acc-1"; id thật là UUID 36 ký tự, dài và
                    vô nghĩa với người dùng — hiển thị họ tên hữu ích hơn. */}
                <span className="cell-sub truncate">{acc.fullName}</span>
              </div>
            </div>
          </td>
          <td><RoleBadge role={acc.role} /></td>
          <td className="text-sm text-secondary">{acc.createdAt}</td>
          <td><StatusBadge status={acc.status} /></td>
          <td className="actions">
            <button className="btn-icon" title="Xem chi tiết" aria-label={`Xem chi tiết ${acc.username}`}
              onClick={() => setModal({ type: 'view', account: acc })}>
              <Eye className="w-4 h-4" />
            </button>
            <button className="btn-icon" title="Chỉnh sửa" aria-label={`Chỉnh sửa ${acc.username}`}
              onClick={() => setModal({ type: 'edit', account: acc })}>
              <Edit className="w-4 h-4" />
            </button>
            <button className={`btn-icon ${khoa ? 'text-warning' : 'text-success'}`}
              title={khoa ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
              aria-label={`${khoa ? 'Khóa' : 'Mở khóa'} tài khoản ${acc.username}`}
              onClick={() => void handleToggleStatus(acc)}>
              {khoa ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>
            <button className="btn-icon danger" title="Xóa tài khoản" aria-label={`Xóa tài khoản ${acc.username}`}
              onClick={() => void handleDelete(acc)}>
              <Trash2 className="w-4 h-4" />
            </button>
          </td>
        </tr>
      );
    });
  };

  return (
    <div className="fade-in stack-lg quan-tri-page">
      {modal?.type === 'view' && <DetailModal account={modal.account} onClose={() => setModal(null)} onEdit={() => setModal({ type: 'edit', account: modal.account })} />}
      {modal?.type === 'edit' && (
        <EditModal account={modal.account} onClose={() => setModal(null)}
          onSave={updated => {
            setAccounts(prev => prev.map(a => a.id === updated.id ? updated : a));
            toast.success('Đã cập nhật tài khoản thành công.');
          }} />
      )}
      {modal?.type === 'create' && (
        <CreateModal onClose={() => setModal(null)}
          onCreate={acc => {
            setAccounts(prev => [acc, ...prev]);
            toast.success('Tạo tài khoản thành công.');
          }} />
      )}

      <PageHeader
        title="Quản lý tài khoản"
        subtitle="Theo dõi và phân quyền truy cập hệ thống"
        icon={<Users className="w-5 h-5" />}
        actions={<>
          <button className="btn btn-secondary btn-sm" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'spin' : ''}`} /> Làm mới
          </button>
          <button className="btn btn-secondary btn-sm" onClick={xuatCsv} disabled={filteredAccounts.length === 0}>
            <Download className="w-4 h-4" /> Xuất dữ liệu
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setModal({ type: 'create' })}>
            <Plus className="w-4 h-4" /> Thêm tài khoản
          </button>
        </>}
      />

      {/* Lỗi tải danh sách. Lỗi khóa/mở khóa/xóa báo bằng toast. */}
      {loiTrang && (
        <Alert tone="danger" title="Không tải được danh sách tài khoản"
          action={<button className="btn btn-secondary btn-sm" onClick={() => void loadAccounts()}>Thử lại</button>}>
          {loiTrang}
        </Alert>
      )}

      {/* Ba thẻ, đều đếm từ dữ liệu thật. Đã bỏ thẻ "Trực tuyến (24h)" và hai mức tăng
          trưởng +12% / +4%: chúng là số viết cứng, không có nguồn nào tính ra được —
          muốn có lại thì cần bảng nhật ký phiên đăng nhập ở identity-service. */}
      <div className="grid-3">
        <StatCard label="Tổng tài khoản" value={loading ? '—' : accounts.length} icon={<Users className="w-4 h-4" />} />
        <StatCard label="Hoạt động" value={loading ? '—' : totalActive} tone="success" icon={<CheckCircle2 className="w-4 h-4" />} />
        <StatCard label="Bị khóa" value={loading ? '—' : totalLocked} tone="danger" icon={<ShieldAlert className="w-4 h-4" />} />
      </div>

      <Panel flush
        footer={
          <span className="text-xs text-muted mr-auto">
            Hiển thị <b className="text-secondary">{filteredAccounts.length}</b> / <b className="text-secondary">{accounts.length}</b> tài khoản
          </span>
          /* Đã bỏ thanh phân trang: hai mũi tên vốn bị disabled và số trang cứng là 1,
             nhìn như có phân trang nhưng không hề có. GET /users hiện trả về toàn bộ
             danh sách — khi số tài khoản lớn thì phân trang phải làm ở backend trước. */
        }>
        <div className="panel-body">
          <div className="toolbar m-0">
            <SearchBox value={searchTerm} onChange={setSearchTerm} placeholder="Tìm theo tên đăng nhập, họ tên, email…" label="Tìm kiếm tài khoản" />
            <select className="form-input compact" value={roleFilter} onChange={e => setRoleFilter(e.target.value)} aria-label="Lọc theo vai trò">
              <option value="">Tất cả vai trò</option>
              <option value="ADMIN">ADMIN</option>
              <option value="MANAGER">MANAGER</option>
              <option value="RESIDENT">RESIDENT</option>
              <option value="SECURITY">SECURITY</option>
            </select>
            {selectedIds.size > 0 && (
              <div className="row gap-2 fade-in">
                <span className="text-sm text-secondary">Đã chọn <b className="text-accent">{selectedIds.size}</b></span>
                <button className="btn btn-sm btn-outline-danger"><Lock className="w-3.5 h-3.5" /> Khóa hàng loạt</button>
                <button className="btn btn-sm btn-outline-danger"><Trash2 className="w-3.5 h-3.5" /> Xóa hàng loạt</button>
              </div>
            )}
            <span className="text-xs text-muted ml-auto">{filteredAccounts.length} kết quả</span>
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th className="th-check">
                  <input type="checkbox" className="custom-checkbox" aria-label="Chọn tất cả"
                    checked={filteredAccounts.length > 0 && filteredAccounts.every(a => selectedIds.has(a.id))} onChange={handleSelectAll} />
                </th>
                <th>Tài khoản</th>
                <th>Vai trò</th>
                <th>Ngày tạo</th>
                <th>Trạng thái</th>
                <th className="actions">Thao tác</th>
              </tr>
            </thead>
            <tbody>{renderRows()}</tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
