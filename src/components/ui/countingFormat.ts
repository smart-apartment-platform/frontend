export type DinhDang = { truoc: string; sau: string; so: number; le: number; ngan: string; thapPhan: string };

/**
 * Tách "1.850.000 đ" / "12,5%" / "320 ms" / 42 thành phần số + tiền tố/hậu tố + dấu phân cách.
 * Không phải số (ReactNode, "—", nhiều cụm số) → null, StatCard hiện nguyên như cũ.
 */
export function tachSo(value: React.ReactNode): DinhDang | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    const s = String(value);
    return { truoc: '', sau: '', so: value, le: s.includes('.') ? s.split('.')[1].length : 0, ngan: '', thapPhan: '.' };
  }
  if (typeof value !== 'string') return null;
  const khop = /^(\D*?)(-?\d[\d.,]*)(\D*)$/.exec(value);
  if (!khop) return null;
  const [, truoc, loi, sau] = khop;
  let ngan = '', thapPhan = '.';
  const cham = loi.includes('.'), phay = loi.includes(',');
  if (cham && phay) { thapPhan = loi.lastIndexOf('.') > loi.lastIndexOf(',') ? '.' : ','; ngan = thapPhan === '.' ? ',' : '.'; }
  else if (cham || phay) {
    const d = cham ? '.' : ',';
    // Chỉ coi là phân cách nghìn khi mọi nhóm sau dấu đều đủ 3 chữ số (1.850.000); "12,5" là thập phân.
    if (/^-?\d{1,3}([.,]\d{3})+$/.test(loi)) ngan = d; else thapPhan = d;
  }
  const raw = loi.split(ngan || '\u0000').join('').replace(thapPhan, '.');
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return null;
  const so = Number(raw);
  return { truoc, sau, so, le: raw.includes('.') ? raw.split('.')[1].length : 0, ngan, thapPhan };
}

export function dinhDang(n: number, f: DinhDang) {
  const [nguyen, le] = Math.abs(n).toFixed(f.le).split('.');
  const nhom = f.ngan ? nguyen.replace(/\B(?=(\d{3})+(?!\d))/g, f.ngan) : nguyen;
  return `${f.truoc}${n < 0 ? '-' : ''}${nhom}${le ? f.thapPhan + le : ''}${f.sau}`;
}
