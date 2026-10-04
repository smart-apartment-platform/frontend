import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, ClipboardCheck, RefreshCw, UserCheck } from 'lucide-react';
import { accessApi, type SecurityDeliveryActionInput, type SecurityDeliveryInput, type SecurityVisitor } from '../../api/access';
import { errorText, useSecurityOutlet } from './shared';

const courierCompanies = [
  'SPX Express (Shopee)',
  'Giao Hàng Nhanh (GHN)',
  'Giao Hàng Tiết Kiệm (GHTK)',
  'Viettel Post',
  'J&T Express',
  'VNPost / EMS',
  'Ninja Van',
  'BEST Express',
  'GrabExpress',
  'Ahamove',
  'Lazada Logistics (LEX)',
  'Nhất Tín Express',
  'DHL Express',
  'FedEx',
] as const;

export function GiaoHangTab() {
  const { refreshKey, notify } = useSecurityOutlet();
  const [deliveries, setDeliveries] = useState<SecurityVisitor[]>([]);
  const [deliveryForm, setDeliveryForm] = useState<SecurityDeliveryInput>({ apartmentCode: '', shipperName: '', shipperPhone: '', orderCode: null });
  const [deliveryCompany, setDeliveryCompany] = useState('');
  const [customDeliveryCompany, setCustomDeliveryCompany] = useState('');
  const [deliverySaving, setDeliverySaving] = useState(false);
  const [deliveryActionId, setDeliveryActionId] = useState('');
  const [handoverCards, setHandoverCards] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try { setDeliveries(await accessApi.deliveries()); }
    catch (err) { notify(errorText(err), 'error'); }
  }, [notify]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- nạp lại theo refreshKey
  useEffect(() => { void load(); }, [refreshKey]);

  async function createDelivery(e: FormEvent) {
    e.preventDefault(); setDeliverySaving(true);
    try {
      const created = await accessApi.createDelivery({ ...deliveryForm, apartmentCode: deliveryForm.apartmentCode.trim(), shipperName: deliveryForm.shipperName.trim(), shipperPhone: deliveryForm.shipperPhone.trim(), orderCode: deliveryForm.orderCode?.trim() || null });
      setDeliveries(current => [created, ...current]);
      setDeliveryForm({ apartmentCode: '', shipperName: '', shipperPhone: '', orderCode: null });
      setDeliveryCompany('');
      setCustomDeliveryCompany('');
      notify('Đã lập phiếu giao hàng. Cư dân đã nhận thông báo xác nhận.');
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setDeliverySaving(false); }
  }

  async function recordDelivery(delivery: SecurityVisitor) {
    setDeliveryActionId(delivery.id);
    try {
      const event = await accessApi.verify({ subjectType: 'SHIPPER', subjectName: delivery.visitorName, identifier: delivery.accessCode, apartmentCode: delivery.apartmentCode, accessMethod: 'MANUAL', direction: 'IN', decision: 'ALLOWED', note: delivery.orderCode ? `Đơn ${delivery.orderCode}` : 'Giao hàng tại chốt' });
      if (event.decision === 'ALLOWED') notify(`Đã ghi nhận shipper ${delivery.visitorName} vào căn ${delivery.apartmentCode}.`);
      else notify(event.note || 'Cư dân chưa cho phép shipper vào.', 'error');
      await load();
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setDeliveryActionId(''); }
  }

  async function updateDelivery(delivery: SecurityVisitor, action: SecurityDeliveryActionInput['action']) {
    const recipientIdCard = handoverCards[delivery.id]?.trim() || '';
    if (action === 'HANDOVER' && recipientIdCard.length < 6) {
      notify('Nhập CCCD cư dân để xác nhận bàn giao hàng.', 'error');
      return;
    }
    setDeliveryActionId(`${delivery.id}:${action}`);
    try {
      await accessApi.updateDelivery(delivery.id, { action, recipientIdCard: action === 'HANDOVER' ? recipientIdCard : null });
      setHandoverCards(current => ({ ...current, [delivery.id]: '' }));
      notify(action === 'HOLD' ? 'Đã nhận hàng tại chốt. Shipper có thể rời đi; cư dân sẽ nhận hàng sau.' : 'Đã xác nhận bàn giao hàng cho cư dân.');
      await load();
    } catch (err) { notify(errorText(err), 'error'); }
    finally { setDeliveryActionId(''); }
  }

  return <div style={{ display: 'grid', gap: '1.25rem' }}>
    <section className="glass-panel" style={{ padding: '1.25rem' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: '.55rem', fontSize: '1.05rem', marginBottom: '.35rem' }}><ClipboardCheck className="w-4 h-4" style={{ color: 'var(--primary-color)' }} /> Giao hàng tại chốt</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '.82rem', marginBottom: '1rem' }}>Shipper có thể đến bất kỳ lúc nào. Bảo vệ lập phiếu tại đây; cư dân xác nhận để shipper vào. Nếu cư dân không thấy thông báo hoặc không nghe máy, bấm “Tạm nhận tại chốt” để shipper giao hàng và rời đi.</p>
      <form onSubmit={createDelivery} style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr)) auto', gap: '.65rem', alignItems: 'end' }}>
        <label className="form-group" style={{ marginBottom: 0 }}>Căn hộ<input className="form-input" required value={deliveryForm.apartmentCode} onChange={event => setDeliveryForm({ ...deliveryForm, apartmentCode: event.target.value })} placeholder="A-101" /></label>
        <label className="form-group" style={{ marginBottom: 0 }}>Đơn vị giao hàng<select className="form-input" required value={deliveryCompany} onChange={event => { const company = event.target.value; setDeliveryCompany(company); setDeliveryForm(current => ({ ...current, shipperName: company === 'OTHER' ? '' : company })); }}><option value="">Chọn đơn vị</option>{courierCompanies.map(company => <option key={company} value={company}>{company}</option>)}<option value="OTHER">Khác</option></select></label>
        {deliveryCompany === 'OTHER' && <label className="form-group" style={{ marginBottom: 0 }}>Tên đơn vị khác<input className="form-input" required value={customDeliveryCompany} onChange={event => { const company = event.target.value; setCustomDeliveryCompany(company); setDeliveryForm(current => ({ ...current, shipperName: company })); }} placeholder="Nhập tên đơn vị giao hàng" /></label>}
        <label className="form-group" style={{ marginBottom: 0 }}>Số điện thoại<input className="form-input" required value={deliveryForm.shipperPhone} onChange={event => setDeliveryForm({ ...deliveryForm, shipperPhone: event.target.value })} placeholder="09…" /></label>
        <label className="form-group" style={{ marginBottom: 0 }}>Mã đơn (nếu có)<input className="form-input" value={deliveryForm.orderCode ?? ''} onChange={event => setDeliveryForm({ ...deliveryForm, orderCode: event.target.value })} placeholder="Không bắt buộc" /></label>
        <button className="btn btn-primary" type="submit" disabled={deliverySaving}>{deliverySaving ? <RefreshCw className="w-4 h-4 spin" /> : <CheckCircle2 className="w-4 h-4" />} Lập phiếu</button>
      </form>
      <div style={{ marginTop: '1rem' }}>{deliveries.length ? deliveries.map(delivery => <div key={delivery.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '.8rem 0', borderTop: '1px solid var(--surface-border)', flexWrap: 'wrap' }}><div><b>{delivery.visitorName}</b><small style={{ display: 'block', color: 'var(--text-muted)' }}>Căn {delivery.apartmentCode} · {delivery.phone}{delivery.orderCode ? ` · Đơn ${delivery.orderCode}` : ''}</small></div><div style={{ display: 'flex', alignItems: 'center', gap: '.6rem', flexWrap: 'wrap' }}>{delivery.status === 'APPROVED' ? <button className="btn btn-primary" disabled={deliveryActionId === delivery.id} onClick={() => void recordDelivery(delivery)}><UserCheck className="w-4 h-4" /> {deliveryActionId === delivery.id ? 'Đang ghi nhận…' : 'Ghi nhận shipper vào'}</button> : delivery.status === 'PENDING' ? <><span className="badge badge-warning">Chờ cư dân xác nhận</span><button className="btn btn-secondary" disabled={deliveryActionId === `${delivery.id}:HOLD`} onClick={() => void updateDelivery(delivery, 'HOLD')}>{deliveryActionId === `${delivery.id}:HOLD` ? 'Đang nhận…' : 'Tạm nhận tại chốt'}</button></> : <><span className="badge badge-warning">Đang giữ tại chốt</span><input className="form-input" style={{ width: 155 }} value={handoverCards[delivery.id] ?? ''} onChange={event => setHandoverCards(current => ({ ...current, [delivery.id]: event.target.value }))} placeholder="CCCD người nhận" /><button className="btn btn-primary" disabled={deliveryActionId === `${delivery.id}:HANDOVER`} onClick={() => void updateDelivery(delivery, 'HANDOVER')}>{deliveryActionId === `${delivery.id}:HANDOVER` ? 'Đang giao…' : 'Đã giao cư dân'}</button></>}</div></div>) : <p style={{ color: 'var(--text-muted)', fontSize: '.84rem' }}>Chưa có shipper nào đang chờ xử lý.</p>}</div>
    </section>
  </div>;
}
