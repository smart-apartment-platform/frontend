import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import type { BankTransferChannel, BankTransferConfig } from '../../api/phiCuaToi';
import { Alert, Button, HopThoai, InfoRow, Segmented, colors, radius, space, text } from '../../ui';
import { docTaiKhoanNhanMoMo } from './vietQr';

export interface ChuyenKhoanInvoice {
  code: string;
  apartmentCode: string;
  period: string;
}

export function ChuyenKhoanModal({
  config, invoice, amount, memo, qrPayload, submitting, onClose, onTransferred,
}: {
  config: BankTransferConfig;
  invoice: ChuyenKhoanInvoice;
  amount: number;
  memo: string;
  qrPayload: string;
  submitting: boolean;
  onClose: () => void;
  onTransferred: (channel: BankTransferChannel) => void;
}) {
  const [channel, setChannel] = useState<BankTransferChannel>('BANK');
  const wallet = channel === 'MOMO_WALLET' ? config.momoWallet : null;
  const receivingAccount = wallet ? docTaiKhoanNhanMoMo(wallet.qrPayload) : config.accountNumber;

  return (
    <HopThoai title="Chuyển khoản thanh toán" onClose={onClose}
      footer={(
        <>
          <Button title="Đóng" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title={submitting ? 'Đang gửi…' : 'Tôi đã chuyển khoản'} loading={submitting}
            disabled={submitting} onPress={() => onTransferred(channel)} style={{ flex: 1 }} />
        </>
      )}>
      <View style={s.header}>
        <Text style={text.strong}>Hóa đơn {invoice.code}</Text>
        <Text style={text.muted}>Căn {invoice.apartmentCode} · kỳ {invoice.period}</Text>
        <Text style={s.amount}>{amount.toLocaleString('vi-VN')} đ</Text>
      </View>

      {config.momoWallet && (
        <Segmented
          value={channel}
          options={[
            { value: 'BANK', label: config.bankName },
            { value: 'MOMO_WALLET', label: 'Ví MoMo' },
          ]}
          onChange={value => { if (!submitting) setChannel(value); }}
        />
      )}

      {config.demo && <Alert tone="warning" title="QR DEMO — không chuyển tiền thật">
        Đây là dữ liệu giả để xem thử giao diện. Không quét mã này để chuyển tiền.
      </Alert>}

      <View style={s.qrFrame}>
        <QRCode value={wallet?.qrPayload ?? qrPayload} size={220} quietZone={10} />
      </View>

      <View style={s.details}>
        <InfoRow label="Chuyển đến" value={wallet ? 'Ví MoMo' : config.bankName} />
        {receivingAccount && (
          <InfoRow label={wallet ? 'STK nhận tiền MoMo' : 'Số tài khoản'} value={<Text selectable style={text.strong}>{receivingAccount}</Text>} />
        )}
        <InfoRow label="Người nhận" value={wallet?.accountName ?? config.accountName} />
        <InfoRow label="Số tiền" value={<Text style={text.strong}>{amount.toLocaleString('vi-VN')} đ</Text>} />
        <InfoRow label="Nội dung" value={<Text selectable style={text.strong}>{memo}</Text>} />
      </View>

      {wallet && <Alert tone="info">Quét bằng MoMo hoặc app ngân hàng hỗ trợ VietQR. Kiểm tra tên người nhận, nhập đúng số tiền và ghi nội dung ở trên để quản lý đối chiếu.</Alert>}

      <Alert tone="info" title="Chờ ban quản lý đối chiếu">
        Chỉ bấm “Tôi đã chuyển khoản” sau khi {wallet ? 'MoMo' : 'ngân hàng'} báo giao dịch thành công. Hóa đơn chỉ được ghi nhận đã thu sau khi quản lý đối chiếu và xác nhận.
      </Alert>
    </HopThoai>
  );
}

const s = StyleSheet.create({
  header: { alignItems: 'center', gap: space.xs },
  amount: { color: colors.primary, fontSize: 26, fontWeight: '800', marginTop: space.xs },
  qrFrame: { alignSelf: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md },
  details: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.md, gap: space.sm },
});
