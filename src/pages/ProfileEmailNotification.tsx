import { useEffect, useState } from 'react';
import { BellRing, Mail } from 'lucide-react';
import { notificationSettingsApi } from '../api/notificationSettings';
import { ApiError } from '../api/client';
import { Alert, Panel, Skeleton, useToast } from '../components/ui';

/** Công tắc "Nhận thông báo qua email" ở hồ sơ cư dân. `email` = email hiện có của hồ sơ. */
export function ProfileEmailNotification({ email, onDoiEmail }: { email: string | null | undefined; onDoiEmail?: () => void }) {
  const toast = useToast();
  const [bat, setBat] = useState<boolean | null>(null);
  const [loi, setLoi] = useState('');
  const [dangLuu, setDangLuu] = useState(false);

  useEffect(() => {
    let huy = false;
    notificationSettingsApi.get()
      .then(s => { if (!huy) setBat(s.emailEnabled); })
      .catch((err: unknown) => { if (!huy) setLoi(err instanceof ApiError ? err.detail : 'Không tải được cài đặt thông báo.'); });
    return () => { huy = true; };
  }, []);

  const doi = async (giaTri: boolean) => {
    const truoc = bat;
    setBat(giaTri);
    setDangLuu(true);
    try {
      const s = await notificationSettingsApi.update({ emailEnabled: giaTri });
      // PUT có thể trả thân rỗng (204) — khi đó giữ giá trị vừa chọn.
      if (s) setBat(s.emailEnabled);
      toast.success(giaTri ? 'Đã bật nhận thông báo qua email.' : 'Đã tắt nhận thông báo qua email.');
    } catch (err) {
      setBat(truoc);
      toast.error(err instanceof ApiError ? err.detail : 'Không lưu được cài đặt.');
    } finally {
      setDangLuu(false);
    }
  };

  const coEmail = !!email?.trim();

  return (
    <Panel title="Thông báo qua email" icon={<BellRing className="w-4 h-4" />} className="mt-6">
      {loi ? <Alert tone="danger">{loi}</Alert> : bat === null ? <Skeleton lines={2} /> : (
        <div className="stack-sm">
          <label className="hs-switch" htmlFor="hs-email-notify">
            <input id="hs-email-notify" type="checkbox" role="switch" checked={bat} disabled={dangLuu}
              onChange={e => void doi(e.target.checked)} />
            <span className="hs-switch-track" aria-hidden="true" />
            <span>
              <span className="font-semibold text-sm">Nhận thông báo qua email</span>
              <span className="form-hint" style={{ display: 'block' }}>
                Gửi bản sao thông báo của ban quản lý, hóa đơn và nhắc phí tới {coEmail ? <b>{email}</b> : 'email của bạn'}. Thông báo khẩn cấp luôn được gửi.
              </span>
            </span>
          </label>
          {bat && !coEmail && (
            <Alert tone="warning">Hồ sơ chưa có email nên chưa gửi được thư. Thêm email để bắt đầu nhận.</Alert>
          )}
          {onDoiEmail && (
            <div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onDoiEmail}>
                <Mail className="w-4 h-4" /> {coEmail ? 'Đổi email nhận thông báo' : 'Thêm email'}
              </button>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
