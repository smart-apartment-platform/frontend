import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Blob → base64 (bỏ tiền tố data URI). RN không có Blob.arrayBuffer nhưng có FileReader.readAsDataURL. */
function base64Cua(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error ?? new Error('Không đọc được tệp.'));
    r.readAsDataURL(blob);
  });
}

/**
 * Bản mobile của `luuFile` web (thẻ <a download>): ghi Blob vào bộ nhớ đệm của app rồi mở
 * bảng chia sẻ hệ thống để người dùng lưu vào Tệp, gửi qua Zalo/mail…
 */
export async function luuFile(blob: Blob, tenFile: string) {
  const f = new File(Paths.cache, tenFile);
  if (f.exists) f.delete();
  f.create();
  const expected = await base64Cua(blob);
  await f.write(expected, { encoding: 'base64' });
  // Không mở bảng chia sẻ nếu file cache bị ghi thiếu (một số Android/Expo Go
  // có thể nhận Blob nhưng không hoàn tất ghi URI file://). Kiểm tra này giữ
  // cho lỗi nằm ở mobile thay vì phát tán một file hỏng sang ứng dụng khác.
  if (!f.exists || f.size !== blob.size) {
    if (f.exists) f.delete();
    throw new Error('Không ghi đủ dữ liệu báo cáo vào bộ nhớ tạm.');
  }
  // Read the native file back. A size check alone cannot detect corrupt bytes
  // of the same length; only share the file that matches the API response.
  if ((await f.base64()).replace(/\s/g, '') !== expected.replace(/\s/g, '')) {
    f.delete();
    throw new Error('Nội dung tệp lưu trên thiết bị không khớp bản tải về. Vui lòng thử lại.');
  }
  await Sharing.shareAsync(f.uri, { mimeType: blob.type || undefined, dialogTitle: tenFile });
}
