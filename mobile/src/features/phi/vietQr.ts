import type { BankTransferConfig } from '../../api/phiCuaToi';

function tlv(tag: string, value: string): string {
  if (value.length > 99) throw new Error('Giá trị QR quá dài.');
  return `${tag}${String(value.length).padStart(2, '0')}${value}`;
}

function crc16Ccitt(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function readTag(payload: string, tag: string): string | undefined {
  for (let offset = 0; offset + 4 <= payload.length;) {
    const id = payload.slice(offset, offset + 2);
    const length = payload.slice(offset + 2, offset + 4);
    if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(length)) return;
    const next = offset + 4 + Number(length);
    if (next > payload.length) return;
    if (id === tag) return payload.slice(offset + 4, next);
    offset = next;
  }
}

/** Số tài khoản hiển thị phải khớp với đích nhận tiền mã hóa trong QR quét được. */
export function docTaiKhoanNhanMoMo(payload: string): string | undefined {
  if (!/^[\x20-\x7e]+6304[0-9A-F]{4}$/.test(payload)
      || crc16Ccitt(payload.slice(0, -4)) !== payload.slice(-4)) return;
  const merchant = readTag(payload, '38');
  if (!merchant || readTag(merchant, '00') !== 'A000000727' || readTag(merchant, '02') !== 'QRIBFTTA') return;
  const recipient = readTag(merchant, '01');
  if (!recipient || readTag(recipient, '00') !== '971025') return;
  const account = readTag(recipient, '01');
  return account && /^[A-Z0-9]{6,19}$/.test(account) ? account : undefined;
}

/** Build VietQR/NAPAS 247 payload locally; no account or invoice data is sent to a QR service. */
export function taoPayloadVietQr(config: BankTransferConfig, amountVnd: number, memo: string): string {
  if (!/^\d{6}$/.test(config.bankId)) throw new Error('Mã ngân hàng phải gồm 6 chữ số.');
  if (!/^\d{6,19}$/.test(config.accountNumber)) throw new Error('Số tài khoản không hợp lệ.');
  if (!Number.isSafeInteger(amountVnd) || amountVnd <= 0 || String(amountVnd).length > 13) {
    throw new Error('Số tiền chuyển khoản không hợp lệ.');
  }
  if (!/^[A-Za-z0-9 ]{1,25}$/.test(memo)) throw new Error('Nội dung chuyển khoản phải không dấu và tối đa 25 ký tự.');

  const account = tlv('00', config.bankId) + tlv('01', config.accountNumber);
  const merchantAccount = tlv('00', 'A000000727') + tlv('01', account) + tlv('02', 'QRIBFTTA');
  const additionalData = tlv('08', memo);
  const beforeCrc = '000201010212' + tlv('38', merchantAccount) + '5303704'
    + tlv('54', String(amountVnd)) + '5802VN' + tlv('62', additionalData) + '6304';
  return beforeCrc + crc16Ccitt(beforeCrc);
}

export function noiDungVietQr(invoiceCode: string): string {
  const memo = invoiceCode.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, '').slice(0, 25);
  if (!memo) throw new Error('Không tạo được nội dung đối soát cho hóa đơn.');
  return memo;
}
