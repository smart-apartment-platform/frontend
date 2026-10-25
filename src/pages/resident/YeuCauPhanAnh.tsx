import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Paperclip, Plus, Send, Wrench, X } from 'lucide-react';
import { filesApi, VIDEO_TYPES } from '../../api/files';
import { residentPortalApi, type RequestAttachment, type ResidentRequest } from '../../api/residentPortal';
import { DinhKemPhanAnh, DongThoiGianPhanAnh, SaoDanhGia } from '../../components/PhanAnh';
import { LOAI_PHAN_ANH, nhanLoai } from '../../components/phanAnhNhan';
import { Badge, EmptyState, Field, Panel, useConfirm, useToast, type Tone } from '../../components/ui';

const TOI_DA_DINH_KEM = 5;
const TRANG_THAI: Record<string, string> = { NEW: 'Mới tạo', PROCESSING: 'Đang xử lý', DONE: 'Đã hoàn tất', CANCELLED: 'Đã hủy' };
const TONE: Record<string, Tone> = { NEW: 'primary', PROCESSING: 'warning', DONE: 'success', CANCELLED: 'neutral' };

type TepDaTai = RequestAttachment & { ten: string };

function FormTaoYeuCau({ onCreated }: { onCreated: (r: ResidentRequest) => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', category: 'THIET_BI', detail: '' });
  const [tep, setTep] = useState<TepDaTai[]>([]);
  const [dangTai, setDangTai] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);

  async function chonTep(files: FileList | null) {
    if (!files?.length) return;
    setMessage('');
    const chon = Array.from(files).slice(0, TOI_DA_DINH_KEM - tep.length);
    if (files.length > chon.length) setMessage(`Chỉ đính kèm tối đa ${TOI_DA_DINH_KEM} tệp.`);
    setDangTai(true);
    try {
      const moi: TepDaTai[] = [];
      for (const f of chon) {
        const url = await filesApi.upload(f);
        moi.push({ url, kind: VIDEO_TYPES.includes(f.type) ? 'VIDEO' : 'IMAGE', ten: f.name });
      }
      setTep(cu => [...cu, ...moi]);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không tải được tệp.');
    } finally {
      setDangTai(false);
      if (input.current) input.current.value = '';
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setMessage('');
    try {
      const created = await residentPortalApi.createRequest({ ...form, attachments: tep.map(({ url, kind }) => ({ url, kind })) });
      onCreated(created);
      setForm({ title: '', category: 'THIET_BI', detail: '' });
      setTep([]);
      toast.success('Đã gửi yêu cầu tới ban quản lý.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không thể gửi yêu cầu.');
    } finally {
      setSaving(false);
    }
  }

  return <Panel title="Tạo yêu cầu mới" icon={<Plus className="w-4 h-4 text-accent" />}>
    <form onSubmit={submit}>
      <Field label="Tiêu đề" htmlFor="cd-r-title" required><input id="cd-r-title" className="form-input" required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Ví dụ: Vòi nước bị rò rỉ" /></Field>
      <Field label="Phân loại" htmlFor="cd-r-cat"><select id="cd-r-cat" className="form-input" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{LOAI_PHAN_ANH.map(l => <option key={l.ma} value={l.ma}>{l.nhan}</option>)}</select></Field>
      <Field label="Mô tả" htmlFor="cd-r-detail"><textarea id="cd-r-detail" className="form-input" rows={4} value={form.detail} onChange={e => setForm({ ...form, detail: e.target.value })} /></Field>
      <Field label={`Ảnh / video đính kèm (${tep.length}/${TOI_DA_DINH_KEM})`} hint="Ảnh tối đa 10 MB, video tối đa 50 MB.">
        {tep.length > 0 && <div className="mb-4">
          {tep.map(t => <div key={t.url} className="list-row text-sm"><span className="truncate flex-1">{t.kind === 'VIDEO' ? 'Video' : 'Ảnh'}: {t.ten}</span><button type="button" className="btn-icon danger" aria-label={`Bỏ ${t.ten}`} onClick={() => setTep(cu => cu.filter(x => x.url !== t.url))}><X className="w-4 h-4" /></button></div>)}
        </div>}
        <input ref={input} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={e => void chonTep(e.target.files)} />
        <div><button type="button" className="btn btn-secondary" disabled={dangTai || tep.length >= TOI_DA_DINH_KEM} onClick={() => input.current?.click()}><Paperclip className="w-4 h-4" /> {dangTai ? 'Đang tải lên…' : 'Thêm ảnh/video'}</button></div>
      </Field>
      {message && <div className="form-error mb-4" role="alert">{message}</div>}
      <button className="btn btn-primary btn-block btn-lg" disabled={saving || dangTai} type="submit"><Send className="w-4 h-4" /> {saving ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
    </form>
  </Panel>;
}

function ChiTiet({ r, onRated }: { r: ResidentRequest; onRated: (r: ResidentRequest) => void }) {
  const [sao, setSao] = useState(0);
  const [nhanXet, setNhanXet] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  async function danhGia() {
    if (!sao) { setMessage('Vui lòng chọn số sao.'); return; }
    setSaving(true); setMessage('');
    try {
      onRated(await residentPortalApi.rateRequest(r.id, { rating: sao, comment: nhanXet.trim() || null }));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không thể gửi đánh giá.');
    } finally {
      setSaving(false);
    }
  }

  return <div className="stack-sm mt-2">
    <DinhKemPhanAnh items={r.attachments} />
    <DongThoiGianPhanAnh history={r.history} />
    {r.rating != null && <div><SaoDanhGia value={r.rating} />{r.ratingComment && <p className="text-sm text-secondary m-0">{r.ratingComment}</p>}</div>}
    {r.status === 'DONE' && r.rating == null && <div className="stack-sm">
      <span className="text-sm">Đánh giá việc xử lý:</span>
      <SaoDanhGia value={sao} onChange={setSao} />
      <textarea className="form-input" rows={2} maxLength={1000} aria-label="Nhận xét" placeholder="Nhận xét (không bắt buộc)" value={nhanXet} onChange={e => setNhanXet(e.target.value)} />
      {message && <span className="form-error m-0" role="alert">{message}</span>}
      <div><button type="button" className="btn btn-primary" disabled={saving} onClick={() => void danhGia()}>{saving ? 'Đang gửi…' : 'Gửi đánh giá'}</button></div>
    </div>}
  </div>;
}

export function RequestPage({ requests, setRequests }: { requests: ResidentRequest[]; setRequests: (r: ResidentRequest[]) => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [mo, setMo] = useState<string | null>(null);

  async function cancel(r: ResidentRequest) {
    if (!(await confirm({ title: 'Hủy yêu cầu này?', message: r.title, confirmText: 'Hủy yêu cầu', tone: 'danger' }))) return;
    try {
      await residentPortalApi.cancelRequest(r.id);
      // Tải lại để dòng thời gian có mốc "Đã hủy" do máy chủ ghi.
      setRequests(await residentPortalApi.requests());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể hủy yêu cầu.');
    }
  }

  const capNhat = (r: ResidentRequest) => setRequests(requests.map(x => x.id === r.id ? r : x));

  // Điện thoại: form gửi yêu cầu lên trước (việc hay làm nhất), danh sách theo dõi bên dưới.
  return <div className="cd-request-grid">
    <FormTaoYeuCau onCreated={r => setRequests([r, ...requests])} />
    <Panel title="Theo dõi yêu cầu" icon={<Wrench className="w-4 h-4 text-accent" />}>
      {requests.length ? requests.map(r => <div key={r.id} className="list-row items-start">
        <div className="flex-1 stack-sm gap-1">
          <div className="row gap-1 items-start">
            <span className="font-semibold flex-1">{r.title}</span>
            <Badge tone={TONE[r.status] ?? 'primary'}>{TRANG_THAI[r.status] ?? r.status}</Badge>
          </div>
          <div className="text-xs text-muted">{nhanLoai(r.category)} · {new Date(r.createdAt).toLocaleString('vi-VN')}</div>
          <p className="text-sm text-secondary m-0">{r.detail || 'Không có mô tả.'}</p>
          <div className="row gap-1">
            <button type="button" className="btn btn-secondary btn-sm" aria-expanded={mo === r.id} onClick={() => setMo(mo === r.id ? null : r.id)}>{mo === r.id ? 'Thu gọn' : 'Xem chi tiết'}{r.attachments.length ? ` (${r.attachments.length} tệp)` : ''}</button>
            {r.status === 'NEW' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void cancel(r)}>Hủy</button>}
          </div>
          {mo === r.id && <ChiTiet r={r} onRated={capNhat} />}
        </div>
      </div>) : <EmptyState icon={<Wrench className="w-5 h-5" />} title="Chưa có yêu cầu dịch vụ" description="Gặp sự cố trong căn hộ? Gửi yêu cầu ở khung “Tạo yêu cầu mới”, ban quản lý sẽ xử lý." />}
    </Panel>
  </div>;
}
