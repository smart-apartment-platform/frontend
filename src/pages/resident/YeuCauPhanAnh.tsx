import { useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Paperclip, Plus, Send, Wrench, X } from 'lucide-react';
import { filesApi, VIDEO_TYPES } from '../../api/files';
import { residentPortalApi, type RequestAttachment, type ResidentRequest } from '../../api/residentPortal';
import { DinhKemPhanAnh, DongThoiGianPhanAnh, SaoDanhGia } from '../../components/PhanAnh';
import { LOAI_PHAN_ANH, nhanLoai } from '../../components/phanAnhNhan';

const TOI_DA_DINH_KEM = 5;
const TRANG_THAI: Record<string, string> = { NEW: 'Mới tạo', PROCESSING: 'Đang xử lý', DONE: 'Đã hoàn tất', CANCELLED: 'Đã hủy' };

function Panel({ children, title, icon }: { children: ReactNode; title: string; icon: ReactNode }) {
  return <section className="glass-panel" style={{ padding: '1.25rem' }}><h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '1rem' }}>{icon}{title}</h2>{children}</section>;
}

type TepDaTai = RequestAttachment & { ten: string };

function FormTaoYeuCau({ onCreated }: { onCreated: (r: ResidentRequest) => void }) {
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
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không thể gửi yêu cầu.');
    } finally {
      setSaving(false);
    }
  }

  return <Panel title="Tạo yêu cầu mới" icon={<Plus className="w-4 h-4" />}>
    <form onSubmit={submit}>
      <label className="form-group">Tiêu đề<input className="form-input" required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Ví dụ: Vòi nước bị rò rỉ" /></label>
      <label className="form-group">Phân loại<select className="form-input" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{LOAI_PHAN_ANH.map(l => <option key={l.ma} value={l.ma}>{l.nhan}</option>)}</select></label>
      <label className="form-group">Mô tả<textarea className="form-input" rows={4} value={form.detail} onChange={e => setForm({ ...form, detail: e.target.value })} /></label>
      <div className="form-group">
        <span>Ảnh / video đính kèm ({tep.length}/{TOI_DA_DINH_KEM})</span>
        <div style={{ display: 'grid', gap: '.35rem', margin: '.35rem 0' }}>
          {tep.map(t => <div key={t.url} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.5rem', fontSize: '.85rem' }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.kind === 'VIDEO' ? 'Video' : 'Ảnh'}: {t.ten}</span><button type="button" className="btn btn-secondary" aria-label={`Bỏ ${t.ten}`} onClick={() => setTep(cu => cu.filter(x => x.url !== t.url))}><X className="w-4 h-4" /></button></div>)}
        </div>
        <input ref={input} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={e => void chonTep(e.target.files)} />
        <button type="button" className="btn btn-secondary" disabled={dangTai || tep.length >= TOI_DA_DINH_KEM} onClick={() => input.current?.click()}><Paperclip className="w-4 h-4" /> {dangTai ? 'Đang tải lên…' : 'Thêm ảnh/video'}</button>
        <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '.3rem' }}>Ảnh tối đa 10 MB, video tối đa 50 MB.</small>
      </div>
      {message && <p style={{ color: 'var(--danger-color)' }}>{message}</p>}
      <button className="btn btn-primary" disabled={saving || dangTai} type="submit"><Send className="w-4 h-4" /> {saving ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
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

  return <div style={{ marginTop: '.5rem' }}>
    <DinhKemPhanAnh items={r.attachments} />
    <DongThoiGianPhanAnh history={r.history} />
    {r.rating != null && <div style={{ marginTop: '.6rem' }}><SaoDanhGia value={r.rating} />{r.ratingComment && <p style={{ fontSize: '.85rem', color: 'var(--text-secondary)' }}>{r.ratingComment}</p>}</div>}
    {r.status === 'DONE' && r.rating == null && <div style={{ marginTop: '.6rem', display: 'grid', gap: '.4rem' }}>
      <span style={{ fontSize: '.85rem' }}>Đánh giá việc xử lý:</span>
      <SaoDanhGia value={sao} onChange={setSao} />
      <textarea className="form-input" rows={2} maxLength={1000} placeholder="Nhận xét (không bắt buộc)" value={nhanXet} onChange={e => setNhanXet(e.target.value)} />
      {message && <span style={{ color: 'var(--danger-color)', fontSize: '.85rem' }}>{message}</span>}
      <div><button type="button" className="btn btn-primary" disabled={saving} onClick={() => void danhGia()}>{saving ? 'Đang gửi…' : 'Gửi đánh giá'}</button></div>
    </div>}
  </div>;
}

export function RequestPage({ requests, setRequests }: { requests: ResidentRequest[]; setRequests: (r: ResidentRequest[]) => void }) {
  const [message, setMessage] = useState('');
  const [mo, setMo] = useState<string | null>(null);

  async function cancel(id: string) {
    setMessage('');
    try {
      await residentPortalApi.cancelRequest(id);
      // Tải lại để dòng thời gian có mốc "Đã hủy" do máy chủ ghi.
      setRequests(await residentPortalApi.requests());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không thể hủy yêu cầu.');
    }
  }

  const capNhat = (r: ResidentRequest) => setRequests(requests.map(x => x.id === r.id ? r : x));

  return <div style={{ display: 'grid', gridTemplateColumns: '.8fr 1.2fr', gap: '1.25rem' }}>
    <FormTaoYeuCau onCreated={r => setRequests([r, ...requests])} />
    <Panel title="Theo dõi yêu cầu" icon={<Wrench className="w-4 h-4" />}>
      {message && <p style={{ color: 'var(--danger-color)' }}>{message}</p>}
      {requests.length ? requests.map(r => <div key={r.id} style={{ padding: '1rem 0', borderBottom: '1px solid var(--surface-border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem' }}>
          <b>{r.title}</b>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
            <span className={`badge badge-${r.status === 'DONE' ? 'success' : r.status === 'PROCESSING' ? 'warning' : 'primary'}`}>{TRANG_THAI[r.status] ?? r.status}</span>
            {r.status === 'NEW' && <button className="btn btn-secondary" onClick={() => void cancel(r.id)}>Hủy</button>}
          </div>
        </div>
        <small style={{ color: 'var(--text-muted)' }}>{nhanLoai(r.category)} · {new Date(r.createdAt).toLocaleString('vi-VN')}</small>
        <p style={{ marginTop: '.35rem', color: 'var(--text-secondary)', fontSize: '.85rem' }}>{r.detail || 'Không có mô tả.'}</p>
        <button type="button" className="btn btn-secondary" onClick={() => setMo(mo === r.id ? null : r.id)}>{mo === r.id ? 'Thu gọn' : 'Xem chi tiết'}{r.attachments.length ? ` (${r.attachments.length} tệp)` : ''}</button>
        {mo === r.id && <ChiTiet r={r} onRated={capNhat} />}
      </div>) : <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có yêu cầu dịch vụ.</div>}
    </Panel>
  </div>;
}
