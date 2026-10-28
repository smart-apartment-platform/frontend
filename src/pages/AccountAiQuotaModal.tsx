import { useState, useEffect } from 'react';
import type { Account } from '../api/users';
import { usersApi } from '../api/users';
import { agentAdminApi, type AiUsage } from '../api/agentAdmin';
import { doiLoi } from './accountUtils';
import { Modal, Alert, Field, Skeleton, useToast } from '../components/ui';
import { RefreshCw, Save, Gauge } from 'lucide-react';

/** Rỗng = null (theo vai trò); ngược lại phải là số nguyên ≥ 1. undefined = không hợp lệ. */
function docSo(v: string): number | null | undefined {
  const t = v.trim();
  if (t === '') return null;
  return /^\d+$/.test(t) && Number(t) >= 1 && Number(t) <= TOI_DA && Number.isSafeInteger(Number(t)) ? Number(t) : undefined;
}

const TOI_DA = 1_000_000_000;
const LOI_SO = 'Nhập số nguyên từ 1 đến 1.000.000.000, hoặc để trống.';
const NGUON: Record<AiUsage['limitSource'], string> = { ROLE: 'theo vai trò', ACCOUNT: 'riêng tài khoản' };

export function AiQuotaModal({ account, onClose, onSaved }: {
  account: Account;
  onClose: () => void;
  onSaved: (updated: Account) => void;
}) {
  const toast = useToast();
  const [usage, setUsage] = useState<AiUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loiTai, setLoiTai] = useState('');
  const [msg, setMsg] = useState(account.aiDailyMessageLimit != null ? String(account.aiDailyMessageLimit) : '');
  const [tok, setTok] = useState(account.aiDailyTokenLimit != null ? String(account.aiDailyTokenLimit) : '');
  const [saving, setSaving] = useState(false);
  const [loiLuu, setLoiLuu] = useState('');

  useEffect(() => {
    let huy = false;
    agentAdminApi.usage(account.id)
      .then(u => { if (!huy) setUsage(u); })
      .catch(err => { if (!huy) setLoiTai(doiLoi(err)); })
      .finally(() => { if (!huy) setLoading(false); });
    return () => { huy = true; };
  }, [account.id]);

  const msgVal = docSo(msg);
  const tokVal = docSo(tok);
  const hopLe = msgVal !== undefined && tokVal !== undefined;
  // Placeholder = số hiệu lực khi trường đó KHÔNG bị ghi đè (lúc đó usage trả đúng mặc định của vai trò).
  const phMsg = usage && account.aiDailyMessageLimit == null ? String(usage.messageLimit) : 'Theo vai trò';
  const phTok = usage && account.aiDailyTokenLimit == null ? String(usage.tokenLimit) : 'Theo vai trò';

  const luu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hopLe) return;
    setSaving(true);
    setLoiLuu('');
    try {
      const sau = await usersApi.setAiQuota(account.id, { aiDailyMessageLimit: msgVal, aiDailyTokenLimit: tokVal });
      onSaved(sau);
      toast.success('Đã lưu hạn mức trợ lý AI.');
      onClose();
    } catch (err) {
      setLoiLuu(doiLoi(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Hạn mức AI — ${account.fullName || account.username}`}
      icon={<Gauge className="w-5 h-5 text-accent" />} onClose={onClose} width={480}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Đóng</button>
        <button type="submit" form="form-han-muc-ai" className="btn btn-primary" disabled={saving || !hopLe}>
          {saving ? <><RefreshCw className="w-4 h-4 spin" /> Đang lưu...</> : <><Save className="w-4 h-4" /> Lưu</>}
        </button>
      </>}>
      <form id="form-han-muc-ai" onSubmit={luu} className="stack-lg">
        <section className="stack-sm">
          <h3 className="eyebrow m-0">Mức dùng hôm nay</h3>
          {loading ? <Skeleton lines={2} />
            : loiTai ? <Alert tone="danger" title="Không tải được mức dùng">{loiTai}</Alert>
            : usage && (
              <>
                <p className="text-sm m-0">Tin nhắn: <strong>{usage.messagesToday}/{usage.messageLimit}</strong></p>
                <p className="text-sm m-0">Token: <strong>{usage.tokensToday}/{usage.tokenLimit}</strong></p>
                <p className="text-sm text-muted m-0">Hạn mức hiện áp dụng: {NGUON[usage.limitSource]}.</p>
              </>
            )}
        </section>

        <section className="stack-sm">
          <Field label="Số tin mỗi ngày" htmlFor="hm-tin" error={msgVal === undefined ? LOI_SO : undefined}
            hint="Để trống = theo vai trò.">
            <input id="hm-tin" className="form-input" inputMode="numeric" value={msg}
              placeholder={phMsg}
              onChange={e => setMsg(e.target.value)} />
          </Field>
          <Field label="Số token mỗi ngày" htmlFor="hm-token" error={tokVal === undefined ? LOI_SO : undefined}
            hint="Để trống = theo vai trò.">
            <input id="hm-token" className="form-input" inputMode="numeric" value={tok}
              placeholder={phTok}
              onChange={e => setTok(e.target.value)} />
          </Field>
        </section>

        {loiLuu && <Alert tone="danger">{loiLuu}</Alert>}
      </form>
    </Modal>
  );
}
