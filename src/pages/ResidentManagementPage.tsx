import { useState, useEffect, useCallback } from 'react';
import { residentsApi, type Resident, type TemporaryResidenceReadiness } from '../api/residents';
import { managerApi } from '../api/manager';
import { AuthenticatedImage } from '../components/AuthenticatedImage';
import { PageHeader, Panel, Badge, EmptyState, LoadingState, Skeleton, Alert, SearchBox, useToast, useConfirm } from '../components/ui';
import { ResidentFormModal, TemporaryResidenceModal, TaoTaiKhoanModal } from './ResidentManagementModals';
import { doiLoi } from './residentErrors';
import { ExcelImportModal } from '../components/ExcelImportModal';
import { excelApi } from '../api/excel';
import '../styles/quan-ly-cu-dan.css';
import {
  Plus, Users, Edit, Trash2, RefreshCw, CheckCircle2, ClipboardCheck, Send, Download, Upload, Loader2, KeyRound,
} from 'lucide-react';
import { ngayDiaPhuong } from '../utils/ngay';

const READINESS_FILTERS = [
  { key: 'COMPLETE', label: 'Đủ điều kiện', color: 'var(--success-color)' },
  { key: 'MISSING', label: 'Cần bổ sung', color: 'var(--warning-color)' },
  { key: 'REGISTERED', label: 'Đã đăng ký tạm trú', color: 'var(--primary-color)' },
] as const;

/* ─────────── Main Page ─────────── */
export function ResidentManagementPage() {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [readiness, setReadiness] = useState<TemporaryResidenceReadiness[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [viewTab, setViewTab] = useState<'ALL' | 'ACTIVE' | 'MOVED_OUT'>('ALL');
  const [blockFilter, setBlockFilter] = useState('');
  const [residenceFilter, setResidenceFilter] = useState<'ALL' | 'COMPLETE' | 'MISSING' | 'REGISTERED'>('ALL');

  // Modals
  const [modal, setModal] = useState<'create' | 'edit' | 'import' | null>(null);
  const [exporting, setExporting] = useState(false);
  const [selected, setSelected] = useState<Resident | null>(null);
  const [taoTaiKhoanCho, setTaoTaiKhoanCho] = useState<Resident | null>(null);
  const [selectedForResidence, setSelectedForResidence] = useState<TemporaryResidenceReadiness | null>(null);
  const [registeringResidence, setRegisteringResidence] = useState(false);
  const [notifyingResidentId, setNotifyingResidentId] = useState<string | null>(null);
  const [notifiedResidentIds, setNotifiedResidentIds] = useState<Set<string>>(() => new Set());
  const toast = useToast();
  const confirm = useConfirm();

  const [loiTrang, setLoiTrang] = useState('');

  // [PL2 T03 - Trần Đoàn Khỏe] Tải hồ sơ cư dân và điều kiện đăng ký tạm trú.
  const load = useCallback(async () => {
    setLoading(true);
    setLoiTrang('');
    try {
      // Hai API độc lập nên có thể gọi song song. Chỉ cập nhật hai danh sách khi cả hai đã trả về.
      const [residentData, readinessData] = await Promise.all([
        residentsApi.list(),
        residentsApi.temporaryResidenceReadiness(),
      ]);
      setResidents(residentData);
      setReadiness(readinessData);
    } catch (err) {
      setLoiTrang(doiLoi(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const xuatExcel = async () => {
    setExporting(true);
    try {
      await excelApi.tai('/residence/residents/export.xlsx', `cu-dan_${ngayDiaPhuong()}.xlsx`);
    } catch (err) {
      toast.error(doiLoi(err));
    } finally {
      setExporting(false);
    }
  };

  const handleSave = (r: Resident) => {
    setResidents(prev => {
      // Tìm theo ID để sửa đúng hồ sơ kể cả khi hai cư dân trùng tên. Hồ sơ mới được đưa lên đầu.
      const idx = prev.findIndex(x => x.id === r.id);
      return idx >= 0 ? prev.map(x => x.id === r.id ? r : x) : [r, ...prev];
    });
    // Việc đổi thông tin cư dân có thể làm thay đổi điều kiện tạm trú, nên cần kiểm tra lại sau khi lưu.
    void residentsApi.temporaryResidenceReadiness().then(setReadiness).catch(err => toast.error(doiLoi(err)));
    toast.success(modal === 'edit' ? 'Đã cập nhật hồ sơ.' : 'Đã thêm cư dân mới.');
  };

  const handleTaoTaiKhoan = (r: Resident, username: string) => {
    setResidents(prev => prev.map(x => x.id === r.id ? r : x));
    toast.success(`Đã tạo tài khoản ${username} cho ${r.name}. Gửi tên đăng nhập và mật khẩu cho cư dân để đăng nhập.`);
  };

  const handleDelete = async (r: Resident) => {
    const ok = await confirm({
      title: 'Xóa hồ sơ cư dân?',
      message: <>Hồ sơ của <b>{r.name}</b> sẽ bị xóa vĩnh viễn khỏi hệ thống.</>,
      confirmText: 'Xóa hồ sơ',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await residentsApi.remove(r.id);
      setResidents(prev => prev.filter(x => x.id !== r.id));
      setReadiness(prev => prev.filter(x => x.residentId !== r.id));
      toast.success('Đã xóa cư dân.');
    } catch (err) {
      toast.error(doiLoi(err));
    }
  };

  const handleRegisterTemporaryResidence = async (moveInDate: string) => {
    if (!selectedForResidence) return;
    setRegisteringResidence(true);
    try {
      const result = await residentsApi.registerTemporaryResidence(selectedForResidence.residentId, moveInDate);
      setReadiness(prev => prev.map(item => item.residentId === selectedForResidence.residentId
        ? { ...item, registered: true, householdId: result.householdId }
        : item));
      setSelectedForResidence(null);
      toast.success(result.message);
    } catch (err) {
      toast.error(doiLoi(err));
    } finally {
      setRegisteringResidence(false);
    }
  };

  const handleNotifyIncompleteProfile = async (item: TemporaryResidenceReadiness) => {
    if (item.profileComplete || item.registered || notifyingResidentId) return;
    setNotifyingResidentId(item.residentId);
    try {
      await managerApi.createNotification({
        audience: 'PERSONAL',
        ...(item.userId ? { userId: item.userId } : { apartmentCode: item.apartment }),
        title: 'Vui lòng bổ sung hồ sơ cư trú',
        content: `Hồ sơ cư trú tại Tòa ${item.block} · Căn ${item.apartment} đang thiếu: ${item.missingFields.join(', ')}. Vui lòng cập nhật thông tin trên ứng dụng để ban quản lý hoàn tất đăng ký tạm trú.`,
        type: 'PROFILE_COMPLETION',
      });
      setNotifiedResidentIds(previous => new Set(previous).add(item.residentId));
      toast.success(item.userId
        ? 'Đã gửi thông báo trực tiếp đến tài khoản cư dân.'
        : 'Đã gửi thông báo theo căn hộ vì hồ sơ chưa liên kết tài khoản.');
    } catch (err) {
      toast.error(doiLoi(err));
    } finally {
      setNotifyingResidentId(null);
    }
  };

  const filtered = residents.filter(r => {
    return (
      (r.name.toLowerCase().includes(search.toLowerCase()) || r.apartment.toLowerCase().includes(search.toLowerCase()) || r.phone.includes(search)) &&
      (viewTab === 'ALL' ? true : r.status === viewTab) &&
      (blockFilter ? r.block === blockFilter : true)
    );
  });

  const availableBlocks = Array.from(new Set(residents.map(r => r.block))).filter(Boolean).sort();
  const counts = {
    COMPLETE: readiness.filter(item => item.profileComplete).length,
    MISSING: readiness.filter(item => !item.profileComplete).length,
    REGISTERED: readiness.filter(item => item.registered).length,
  };
  const filteredReadiness = readiness.filter(item => {
    const resident = residents.find(r => r.id === item.residentId);
    const matchesSearch = item.residentName.toLowerCase().includes(search.toLowerCase())
      || item.apartment.toLowerCase().includes(search.toLowerCase());
    const matchesBlock = blockFilter ? item.block === blockFilter : true;
    const matchesStatus = viewTab === 'ALL' || resident?.status === viewTab;
    const matchesResidency = residenceFilter === 'ALL'
      || (residenceFilter === 'COMPLETE' && item.profileComplete && !item.registered)
      || (residenceFilter === 'MISSING' && !item.profileComplete)
      || (residenceFilter === 'REGISTERED' && item.registered);
    return matchesSearch && matchesBlock && matchesStatus && matchesResidency;
  });

  const openCreate = () => { setSelected(null); setModal('create'); };

  return (
    <div className="fade-in stack-lg ql-page">
      {modal === 'create' && <ResidentFormModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'edit' && selected && <ResidentFormModal resident={selected} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal === 'import' && (
        <ExcelImportModal title="Nhập cư dân từ Excel"
          importPath="/residence/residents/import" templatePath="/residence/residents/import-template.xlsx" templateFileName="mau-nhap-cu-dan.xlsx"
          description="Khớp theo Số CCCD (nếu có), sau đó theo Họ tên + Mã căn hộ: đã có thì cập nhật, chưa có thì tạo mới. Ngày ghi dd/MM/yyyy."
          onClose={() => setModal(null)} onDone={() => void load()} />
      )}
      {taoTaiKhoanCho && <TaoTaiKhoanModal resident={taoTaiKhoanCho} onClose={() => setTaoTaiKhoanCho(null)} onDone={handleTaoTaiKhoan} />}
      {selectedForResidence && (
        <TemporaryResidenceModal
          resident={selectedForResidence}
          onClose={() => { if (!registeringResidence) setSelectedForResidence(null); }}
          onSubmit={handleRegisterTemporaryResidence}
          saving={registeringResidence}
        />
      )}

      {/* Không cần kiểm tra vai trò ở nút tạo: RequireRole chỉ cho ADMIN và MANAGER vào
          trang này, mà cả hai đều có quyền ghi (xem auth/permissions.ts). */}
      <PageHeader
        title="Danh bạ cư dân"
        subtitle="Hồ sơ cư dân theo tòa, căn hộ và tình trạng đăng ký tạm trú."
        actions={<>
          <button className="btn btn-secondary" onClick={() => void xuatExcel()} disabled={exporting}>
            {exporting ? <Loader2 className="w-4 h-4 spin" /> : <Download className="w-4 h-4" />} Xuất Excel
          </button>
          <button className="btn btn-secondary" onClick={() => setModal('import')}><Upload className="w-4 h-4" /> Nhập Excel</button>
          <button className="btn btn-primary" onClick={openCreate}><Plus className="w-4 h-4" /> Tạo hồ sơ mới</button>
        </>}
      />

      {/* Toolbar: lọc chung cho cả khối tạm trú và bảng cư dân */}
      <div className="toolbar">
        <SearchBox value={search} onChange={setSearch} placeholder="Tìm tên, căn hộ, số điện thoại…" />
        <select className="form-input compact" aria-label="Lọc theo trạng thái cư trú" value={viewTab} onChange={e => setViewTab(e.target.value as typeof viewTab)}>
          <option value="ALL">Tất cả ({residents.length})</option>
          <option value="ACTIVE">Đang cư trú ({residents.filter(r => r.status === 'ACTIVE').length})</option>
          <option value="MOVED_OUT">Chuyển đi ({residents.filter(r => r.status === 'MOVED_OUT').length})</option>
        </select>
        {/* Chỉ một tòa thì lọc theo tòa vô nghĩa — ẩn đi. */}
        {availableBlocks.length > 1 && (
          <select className="form-input compact" aria-label="Lọc theo tòa" value={blockFilter} onChange={e => setBlockFilter(e.target.value)}>
            <option value="">Tất cả các tòa</option>
            {availableBlocks.map(b => <option key={b} value={b}>Tòa {b}</option>)}
          </select>
        )}
        <span className="ml-auto text-sm text-muted">{filtered.length} cư dân</span>
        <button className="btn-icon" onClick={() => void load()} disabled={loading} aria-label="Tải lại danh sách" title="Tải lại">
          <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} />
        </button>
      </div>

      {loiTrang && !loading ? (
        <Alert tone="danger" title="Không tải được danh sách cư dân" action={<button className="btn btn-secondary btn-sm" onClick={() => void load()}><RefreshCw className="w-4 h-4" /> Thử lại</button>}>
          {loiTrang}
        </Alert>
      ) : (
        <>
          {/* Hồ sơ phục vụ đăng ký tạm trú */}
          <Panel
            title="Kiểm tra hồ sơ đăng ký tạm trú"
            icon={<ClipboardCheck className="w-5 h-5 text-accent" />}
            actions={<Badge tone="neutral">{readiness.length} hồ sơ được kiểm tra</Badge>}
          >
            <p className="text-sm text-muted mb-4">
              Chỉ hồ sơ đã xác thực CCCD và đủ thông tin cư trú mới được ghi nhận vào sổ tạm trú nội bộ.
            </p>
            <div className="ql-filter-cards">
              {READINESS_FILTERS.map(item => (
                <button
                  key={item.key}
                  type="button"
                  className="ql-filter-card"
                  aria-pressed={residenceFilter === item.key}
                  style={{ '--tone-color': item.color } as React.CSSProperties}
                  onClick={() => setResidenceFilter(residenceFilter === item.key ? 'ALL' : item.key)}
                >
                  <div className="text-xs text-muted">{item.label}</div>
                  <div className="ql-filter-value tabular">{counts[item.key]}</div>
                </button>
              ))}
            </div>

            {loading ? (
              <Skeleton lines={3} />
            ) : filteredReadiness.length === 0 ? (
              <EmptyState icon={<ClipboardCheck className="w-5 h-5" />} title="Không có hồ sơ phù hợp" description="Không có hồ sơ phù hợp với bộ lọc hiện tại. Thử bỏ bớt bộ lọc phía trên." />
            ) : (
              <div>
                {filteredReadiness.map(item => {
                  const notifying = notifyingResidentId === item.residentId;
                  const canRegister = item.profileComplete && !item.registered;
                  return (
                    <div key={item.residentId} className="list-row flex-wrap">
                      <div className="flex-1">
                        <div className="row gap-1">
                          <strong className="text-sm">{item.residentName}</strong>
                          {item.registered && <Badge tone="success">Đã ghi nhận</Badge>}
                        </div>
                        <div className="text-xs text-muted">Tòa {item.block} · Căn {item.apartment}</div>
                        {!item.profileComplete && <div className="text-xs text-warning mt-2">Thiếu: {item.missingFields.join(' · ')}</div>}
                        {canRegister && <div className="text-xs text-success mt-2">Đã đủ thông tin để đăng ký.</div>}
                      </div>
                      <div className="row justify-end">
                        {!item.profileComplete && !item.registered && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={notifying}
                            title={item.userId ? 'Gửi trực tiếp đến tài khoản cư dân' : 'Gửi theo căn hộ vì hồ sơ chưa liên kết tài khoản'}
                            onClick={() => void handleNotifyIncompleteProfile(item)}
                          >
                            {notifying
                              ? <><RefreshCw className="w-4 h-4 spin" /> Đang gửi...</>
                              : <><Send className="w-4 h-4 text-warning" /> {notifiedResidentIds.has(item.residentId) ? 'Gửi lại nhắc' : 'Thông báo bổ sung'}</>}
                          </button>
                        )}
                        <button
                          type="button"
                          className={`btn btn-sm ${canRegister ? 'btn-primary' : 'btn-secondary'}`}
                          disabled={!canRegister}
                          title={item.profileComplete ? (item.registered ? 'Cư dân đã được ghi nhận' : 'Đăng ký tạm trú') : 'Cần bổ sung đủ thông tin hồ sơ'}
                          onClick={() => setSelectedForResidence(item)}
                        >
                          {item.registered ? <><CheckCircle2 className="w-4 h-4" /> Đã đăng ký</> : item.profileComplete ? <><ClipboardCheck className="w-4 h-4" /> Đăng ký tạm trú</> : 'Chưa đủ hồ sơ'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          {/* Bảng cư dân */}
          {loading ? (
            <div className="panel"><LoadingState label="Đang tải danh sách cư dân…" /></div>
          ) : filtered.length === 0 ? (
            <div className="panel">
              {residents.length === 0
                ? <EmptyState icon={<Users className="w-5 h-5" />} title="Chưa có cư dân" description="Tạo hồ sơ cư dân đầu tiên để bắt đầu quản lý danh bạ." action={<button className="btn btn-primary btn-sm" onClick={openCreate}><Plus className="w-4 h-4" /> Tạo hồ sơ mới</button>} />
                : <EmptyState icon={<Users className="w-5 h-5" />} title="Không tìm thấy cư dân" description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc." />}
            </div>
          ) : (
            <div className="table-container panel">
              <table>
                <thead>
                  <tr>
                    <th>Cư dân</th>
                    <th>Căn hộ</th>
                    <th>Liên hệ</th>
                    <th>CCCD / CMND</th>
                    <th>Ngày vào</th>
                    <th>Trạng thái</th>
                    <th className="actions">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(r => (
                    <tr key={r.id}>
                      <td>
                        <div className="ql-person">
                          {r.avatar
                            ? <AuthenticatedImage src={r.avatar} alt="" className="ql-avatar" />
                            : <span className="ql-avatar" aria-hidden="true">{r.name.charAt(0)}</span>}
                          <div className="flex-1">
                            <div className="font-semibold truncate">{r.name}</div>
                            <span className="cell-sub">{r.gender === 'FEMALE' ? 'Nữ' : 'Nam'}{r.userId && <> · <span className="text-success">Có tài khoản</span></>}</span>
                          </div>
                        </div>
                      </td>
                      <td className="ql-nowrap">{r.apartment}<span className="cell-sub">Tòa {r.block}</span></td>
                      <td className="tabular ql-nowrap">{r.phone}{r.email && <span className="cell-sub">{r.email}</span>}</td>
                      <td className="tabular ql-nowrap">
                        {r.idCard}
                        <span className={`cell-sub ${r.verificationStatus === 'VERIFIED' ? 'text-success' : ''}`}>
                          {r.verificationStatus === 'VERIFIED' ? 'Đã xác thực' : r.verificationStatus === 'NOT_VERIFIED' ? 'Chưa xác thực' : 'Đang xử lý'}
                        </span>
                      </td>
                      <td className="tabular ql-nowrap">{r.joinDate}</td>
                      <td>{r.status === 'ACTIVE' ? <Badge tone="success" dot>Đang cư trú</Badge> : <Badge tone="neutral" dot>Chuyển đi</Badge>}</td>
                      <td className="actions">
                        {!r.userId && r.status === 'ACTIVE' && (
                          <button className="btn-icon" aria-label={`Tạo tài khoản cho ${r.name}`} title="Tạo tài khoản" onClick={() => setTaoTaiKhoanCho(r)}>
                            <KeyRound className="w-4 h-4" />
                          </button>
                        )}
                        <button className="btn-icon" aria-label={`Sửa hồ sơ ${r.name}`} title="Sửa" onClick={() => { setSelected(r); setModal('edit'); }}>
                          <Edit className="w-4 h-4" />
                        </button>
                        <button className="btn-icon danger" aria-label={`Xóa hồ sơ ${r.name}`} title="Xóa" onClick={() => void handleDelete(r)}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
