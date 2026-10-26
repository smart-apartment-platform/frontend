import { useState } from 'react';
import { Download, FileSpreadsheet, Loader2, SearchCheck, Upload } from 'lucide-react';
import { ApiError } from '../api/client';
import { excelApi, type ImportResult } from '../api/excel';
import { Alert, Badge, Field, Modal, useToast } from './ui';

const MAX_BYTES = 5 * 1024 * 1024;

function loiApi(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Không kết nối được máy chủ.';
  if (err.status === 413) return 'File vượt quá 5 MB.';
  return err.detail;
}

/** Đổi kết quả nhập thành một câu ngắn cho toast/ô tóm tắt. */
function tomTatNhap(r: ImportResult): string {
  const phan = [`${r.created} tạo mới`, `${r.updated} cập nhật`];
  if (r.skipped) phan.push(`${r.skipped} bỏ qua`);
  return `${r.total} dòng: ${phan.join(', ')}`;
}

type Props = {
  title: string;
  /** Đường API nhập (sau /api/v1), vd `/residence/residents/import`. */
  importPath: string;
  /** Đường API file mẫu, vd `/residence/residents/import-template.xlsx`. */
  templatePath: string;
  templateFileName: string;
  /** Tham số query phụ gửi kèm cả file mẫu lẫn lệnh nhập (vd `{ period }`). */
  params?: Record<string, string>;
  /** Có giá trị = chưa cho tải mẫu/kiểm tra (vd chưa chọn kỳ hợp lệ). */
  blockedReason?: string;
  description?: React.ReactNode;
  /** Ô nhập phụ đặt trên ô chọn file (vd chọn kỳ). */
  extra?: React.ReactNode;
  onClose: () => void;
  /** Gọi sau khi nhập thật thành công (để trang tải lại danh sách). */
  onDone: (r: ImportResult) => void;
};

/**
 * Hộp thoại nhập Excel dùng chung: tải mẫu → chọn file → "Kiểm tra" (dryRun=true) → chỉ khi
 * không có lỗi mới bật "Nhập dữ liệu". Kết quả kiểm tra gắn với đúng file + tham số lúc kiểm:
 * đổi file hoặc đổi kỳ là phải kiểm lại.
 */
export function ExcelImportModal({ title, importPath, templatePath, templateFileName, params, blockedReason, description, extra, onClose, onDone }: Props) {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [fileErr, setFileErr] = useState('');
  const [busy, setBusy] = useState<'template' | 'check' | 'import' | null>(null);
  const [loi, setLoi] = useState('');
  const [ketQua, setKetQua] = useState<{ sig: string; r: ImportResult } | null>(null);

  const sig = file ? `${file.name}:${file.size}:${file.lastModified}|${JSON.stringify(params ?? {})}` : '';
  const kq = ketQua && ketQua.sig === sig ? ketQua.r : null;
  const coTheNhap = !!kq && kq.errors.length === 0 && !blockedReason && busy === null;

  const chonFile = (f: File | null) => {
    setLoi('');
    setKetQua(null);
    if (f && !f.name.toLowerCase().endsWith('.xlsx')) { setFile(null); setFileErr('Chỉ nhận file Excel .xlsx.'); return; }
    if (f && f.size > MAX_BYTES) { setFile(null); setFileErr('File vượt quá 5 MB.'); return; }
    setFileErr('');
    setFile(f);
  };

  const taiMau = async () => {
    setBusy('template'); setLoi('');
    try { await excelApi.tai(templatePath, templateFileName, params); }
    catch (e) { setLoi(loiApi(e)); }
    finally { setBusy(null); }
  };

  const kiemTra = async () => {
    if (!file) return;
    setBusy('check'); setLoi('');
    try { setKetQua({ sig, r: await excelApi.nhap(importPath, file, true, params) }); }
    catch (e) { setKetQua(null); setLoi(loiApi(e)); }
    finally { setBusy(null); }
  };

  const nhap = async () => {
    if (!file || !coTheNhap) return;
    setBusy('import'); setLoi('');
    try {
      const r = await excelApi.nhap(importPath, file, false, params);
      if (r.errors.length) {
        // Dữ liệu đổi giữa lần kiểm và lần nhập: backend không ghi gì, hiện lỗi mới.
        setKetQua({ sig, r });
        toast.error('Dữ liệu có lỗi, chưa nhập dòng nào. Xem bảng lỗi.');
        return;
      }
      toast.success(`Đã nhập ${tomTatNhap(r)}.`);
      onDone(r);
      onClose();
    } catch (e) {
      setLoi(loiApi(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal title={title} icon={<FileSpreadsheet className="w-5 h-5" />} width={720}
      onClose={() => { if (busy !== 'import') onClose(); }}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy === 'import'}>Đóng</button>
        <button type="button" className="btn btn-secondary" onClick={() => void kiemTra()} disabled={!file || !!blockedReason || busy !== null}>
          {busy === 'check' ? <Loader2 className="w-4 h-4 spin" /> : <SearchCheck className="w-4 h-4" />} Kiểm tra
        </button>
        <button type="button" className="btn btn-primary" onClick={() => void nhap()} disabled={!coTheNhap}
          title={!kq ? 'Bấm "Kiểm tra" trước' : kq.errors.length ? 'Sửa hết lỗi rồi kiểm tra lại' : undefined}>
          {busy === 'import' ? <Loader2 className="w-4 h-4 spin" /> : <Upload className="w-4 h-4" />} Nhập dữ liệu
        </button>
      </>}>
      <div className="stack">
        <p className="text-sm text-muted">
          {description ?? 'Dòng đầu là tiêu đề cột theo file mẫu. Tối đa 2000 dòng, file ≤ 5 MB.'}{' '}
          Có lỗi ở bất kỳ dòng nào thì không dòng nào được nhập.
        </p>

        {extra}

        <div className="row">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void taiMau()} disabled={!!blockedReason || busy !== null}>
            {busy === 'template' ? <Loader2 className="w-4 h-4 spin" /> : <Download className="w-4 h-4" />} Tải file mẫu
          </button>
        </div>

        <Field label="File Excel (.xlsx)" htmlFor="excel-import-file" error={fileErr} hint={file ? `${file.name} · ${(file.size / 1024).toFixed(0)} KB` : undefined}>
          <input id="excel-import-file" className="form-input" type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={e => chonFile(e.target.files?.[0] ?? null)} disabled={busy !== null} />
        </Field>

        {blockedReason && <Alert tone="warning">{blockedReason}</Alert>}
        {loi && <Alert tone="danger" title="Không xử lý được file">{loi}</Alert>}

        {kq && (
          <>
            <div className="row">
              <Badge tone="neutral">Tổng {kq.total} dòng</Badge>
              <Badge tone="success">Tạo mới {kq.created}</Badge>
              <Badge tone="primary">Cập nhật {kq.updated}</Badge>
              {kq.skipped > 0 && <Badge tone="warning">Bỏ qua {kq.skipped}</Badge>}
              {kq.errors.length > 0 && <Badge tone="danger">{kq.errors.length} lỗi</Badge>}
            </div>
            {kq.errors.length === 0
              ? <Alert tone="success">File hợp lệ. Bấm "Nhập dữ liệu" để ghi.</Alert>
              : (
                <div className="table-container" style={{ maxHeight: 280, overflowY: 'auto', border: '1px solid var(--surface-border)' }}>
                  <table>
                    <thead><tr><th style={{ width: 70 }}>Dòng</th><th style={{ width: 180 }}>Cột</th><th>Lỗi</th></tr></thead>
                    <tbody>
                      {kq.errors.map((e, i) => (
                        <tr key={`${e.row}-${e.column ?? ''}-${i}`}>
                          <td className="tabular">{e.row}</td>
                          <td>{e.column || '—'}</td>
                          <td>{e.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </>
        )}
      </div>
    </Modal>
  );
}
