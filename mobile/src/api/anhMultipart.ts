import { File } from 'expo-file-system';
import { ApiError } from './client';
import type { TepChon } from './files';

/** Expo SDK 58 accepts expo-file-system File directly in multipart FormData. */
export async function themAnhMultipart(form: FormData, field: string, image: TepChon, name = image.name) {
  const limit = 5 * 1024 * 1024;
  if (image.size != null && image.size > limit) throw new ApiError(413, 'Mỗi ảnh không được quá 5 MB.');
  let file: File;
  let data: ArrayBuffer;
  try {
    file = new File(image.uri);
    data = await file.arrayBuffer();
  } catch {
    throw new ApiError(0, 'Không đọc được ảnh trên thiết bị. Hãy chụp hoặc chọn lại ảnh.');
  }
  if (!data.byteLength) throw new ApiError(400, 'Ảnh không có dữ liệu. Hãy chọn lại ảnh.');
  if (data.byteLength > limit) throw new ApiError(413, 'Mỗi ảnh không được quá 5 MB.');
  // React Native's Blob cannot be constructed from ArrayBuffer. The Expo File
  // supplies bytes() to expo/fetch without that conversion.
  form.append(field, file, name);
}
