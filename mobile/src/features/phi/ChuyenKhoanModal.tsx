import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import type { BankTransferConfig } from '../../api/phiCuaToi';
import { Alert, Button, HopThoai, InfoRow, colors, radius, space, text } from '../../ui';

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
  onTransferred: () => void;
}) {
  return (
    <HopThoai title="Chuyển khoản thanh toán" onClose={onClose}
      footer={(
        <>
          <Button title="Đóng" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title={submitting ? 'Đang gửi…' : 'Tôi đã chuyển khoản'} loading={submitting}
            disabled={submitting} onPress={onTransferred} style={{ flex: 1 }} />
        </>
      )}>
      <View style={s.header}>
        <Text style={text.strong}>Hóa đơn {invoice.code}</Text>
        <Text style={text.muted}>Căn {invoice.apartmentCode} · kỳ {invoice.period}</Text>
        <Text style={s.amount}>{amount.toLocaleString('vi-VN')} đ</Text>
      </View>

      {config.demo && <Alert tone="warning" title="QR DEMO — không chuyển tiền thật">
        Đây là dữ liệu giả để xem thử giao diện. Không quét mã này để chuyển tiền.
      </Alert>}

      <View style={s.qrFrame}>
        <QRCode value={qrPayload} size={220} quietZone={10} />
      </View>

      <View style={s.details}>
        <InfoRow label="Ngân hàng" value={config.bankName} />
        <InfoRow label="Số tài khoản" value={<Text selectable style={text.strong}>{config.accountNumber}</Text>} />
        <InfoRow label="Chủ tài khoản" value={config.accountName} />
        <InfoRow label="Số tiền" value={<Text style={text.strong}>{amount.toLocaleString('vi-VN')} đ</Text>} />
        <InfoRow label="Nội dung" value={<Text selectable style={text.strong}>{memo}</Text>} />
      </View>

      <Alert tone="info" title="Chờ ban quản lý đối chiếu">
        Chỉ bấm “Tôi đã chuyển khoản” sau khi ngân hàng báo giao dịch thành công. Hóa đơn chỉ được ghi nhận đã thu sau khi quản lý kiểm tra và xác nhận.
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
