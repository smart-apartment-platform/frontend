import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, FileUp, RefreshCw, Search } from 'lucide-react';
import {
  agentAdminApi, type KnowledgeHit, type KnowledgeOverview,
} from '../api/agentAdmin';
import { Alert, Badge, EmptyState, LoadingState, PageHeader, Panel, useConfirm, useToast } from '../components/ui';
import { doiLoi } from './accountUtils';
import { loiAgent } from '../api/agent';
import '../styles/quan-tri.css';

const MAX_BYTES = 1024 * 1024;

const thoiGian = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Kho tri thức của trợ lý AI (ADMIN): nạp file nội quy .md, hỏi thử, xem lịch sử nạp. */
export function AgentKnowledgePage() {
  const toast = useToast();
  const confirm = useConfirm();
  const inputRef = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<KnowledgeOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loi, setLoi] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loiFile, setLoiFile] = useState('');
  const [dangNap, setDangNap] = useState(false);
  const [q, setQ] = useState('');
  const [dangHoi, setDangHoi] = useState(false);
  const [ketQua, setKetQua] = useState<KnowledgeHit[] | null>(null);

  const tai = useCallback(async () => {
    setLoading(true);
    setLoi('');
    try {
      setData(await agentAdminApi.knowledge());
    } catch (err) {
      setLoi(doiLoi(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void tai(); }, [tai]);

  const chonFile = (f: File | null) => {
    setLoiFile('');
    if (f && !f.name.toLowerCase().endsWith('.md')) {
      setLoiFile('Chỉ nhận file .md (Markdown).');
      f = null;
    } else if (f && f.size > MAX_BYTES) {
      setLoiFile('File vượt quá 1 MB.');
      f = null;
    }
    setFile(f);
    if (!f && inputRef.current) inputRef.current.value = '';
  };

  const nap = async () => {
    if (!file) return;
    if (!(await confirm({
      title: 'Nạp file tri thức mới?',
      message: 'Nạp file này sẽ THAY TOÀN BỘ kho tri thức hiện tại. Tiếp tục?',
      confirmText: 'Nạp và thay thế',
      tone: 'danger',
    }))) return;
    setDangNap(true);
    try {
      const r = await agentAdminApi.upload(file);
      toast.success(`Đã nạp ${r.chunkCount} đoạn`);
      chonFile(null);
      setKetQua(null);
      await tai();
    } catch (err) {
      chonFile(null);
      toast.error(loiAgent(err));
    } finally {
      setDangNap(false);
    }
  };

  const hoiThu = async (e: React.FormEvent) => {
    e.preventDefault();
    const tuKhoa = q.trim();
    if (!tuKhoa) return;
    setDangHoi(true);
    try {
      setKetQua(await agentAdminApi.search(tuKhoa));
    } catch (err) {
      setKetQua(null);
      toast.error(loiAgent(err));
    } finally {
      setDangHoi(false);
    }
  };

  const hienTai = data?.current[0];

  return (
    <div className="fade-in stack-lg quan-tri-page">
      <PageHeader
        title="Kho tri thức AI"
        subtitle="Nội quy và hướng dẫn mà trợ lý AI dùng để trả lời cư dân"
        icon={<BookOpen className="w-5 h-5" />}
        actions={
          <button className="btn btn-secondary btn-sm" onClick={() => void tai()} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'spin' : ''}`} /> Làm mới
          </button>
        }
      />

      {loi && (
        <Alert tone="danger" title="Không tải được kho tri thức"
          action={<button className="btn btn-secondary btn-sm" onClick={() => void tai()}>Thử lại</button>}>
          {loi}
        </Alert>
      )}

      <Panel title="Bản đang dùng">
        {loading && !data ? <LoadingState /> : hienTai ? (
          <dl className="row gap-4" style={{ flexWrap: 'wrap' }}>
            <div><dt className="text-xs text-muted">Tên file</dt><dd className="font-semibold text-sm">{hienTai.file_name}</dd></div>
            <div><dt className="text-xs text-muted">Người nạp</dt><dd className="text-sm">{hienTai.uploaded_by}</dd></div>
            <div><dt className="text-xs text-muted">Nạp lúc</dt><dd className="text-sm tabular">{thoiGian(hienTai.uploaded_at)}</dd></div>
            <div><dt className="text-xs text-muted">Số đoạn</dt><dd className="text-sm tabular">{hienTai.chunk_count}</dd></div>
          </dl>
        ) : (
          !loi && <EmptyState icon={<BookOpen className="w-5 h-5" />} title="Chưa nạp nội quy"
            description="Nạp file .md bên dưới để trợ lý AI có căn cứ trả lời." />
        )}
      </Panel>

      <Panel title="Nạp file mới" icon={<FileUp className="w-4 h-4" />}>
        {dangNap ? <LoadingState label="Đang tách đoạn và tạo vector, vui lòng chờ…" /> : (
          <div className="stack">
            <div className="row gap-2">
              <input ref={inputRef} type="file" accept=".md,text/markdown" className="form-input"
                aria-label="Chọn file nội quy .md" onChange={e => chonFile(e.target.files?.[0] ?? null)} />
              <button className="btn btn-primary btn-sm" disabled={!file} onClick={() => void nap()}>
                <FileUp className="w-4 h-4" /> Nạp file
              </button>
            </div>
            <div className="text-xs text-muted">Chỉ nhận file .md, tối đa 1 MB. Nạp mới sẽ thay toàn bộ kho tri thức hiện tại.</div>
            {loiFile && <div className="form-error" role="alert">{loiFile}</div>}
          </div>
        )}
      </Panel>

      <Panel title="Hỏi thử" icon={<Search className="w-4 h-4" />}>
        <form className="row gap-2" onSubmit={e => void hoiThu(e)}>
          <input className="form-input" value={q} onChange={e => setQ(e.target.value)}
            placeholder="Ví dụ: giờ yên tĩnh trong chung cư" aria-label="Câu hỏi thử" />
          <button className="btn btn-secondary btn-sm" type="submit" disabled={dangHoi || !q.trim()}>
            <Search className="w-4 h-4" /> Tìm
          </button>
        </form>
        {dangHoi && <LoadingState label="Đang tìm…" />}
        {ketQua && !dangHoi && (ketQua.length === 0 ? (
          <EmptyState title="Không có đoạn nào phù hợp" />
        ) : (
          <ul className="stack mt-2" style={{ listStyle: 'none', padding: 0 }}>
            {ketQua.map((h, i) => (
              <li key={i} className="panel panel-body">
                <div className="row gap-2">
                  <span className="font-semibold text-sm">{h.headingPath || '(không có mục)'}</span>
                  <Badge tone="primary">Điểm {h.score.toFixed(2)}</Badge>
                </div>
                <p className="text-sm text-secondary">
                  {h.content.length > 200 ? `${h.content.slice(0, 200)}…` : h.content}
                </p>
              </li>
            ))}
          </ul>
        ))}
      </Panel>

      <Panel title="Lịch sử nạp" flush>
        <div className="table-container">
          <table>
            <thead>
              <tr><th>Tên file</th><th>Người nạp</th><th>Nạp lúc</th><th>Số đoạn</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>
              {data && data.history.length > 0 ? data.history.map(h => (
                <tr key={h.id}>
                  <td className="text-sm">{h.file_name}</td>
                  <td className="text-sm">{h.uploaded_by}</td>
                  <td className="text-sm tabular nowrap">{thoiGian(h.uploaded_at)}</td>
                  <td className="text-sm tabular">{h.chunk_count}</td>
                  <td><Badge tone={h.active ? 'success' : 'neutral'}>{h.active ? 'Đang dùng' : 'Đã thay'}</Badge></td>
                </tr>
              )) : (
                <tr><td colSpan={5}><EmptyState title="Chưa có lần nạp nào" /></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
