import { useRef, useState } from 'react';
import { Image, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ApiError } from '../../api/client';
import { guiMinhChung, xemMinhChung } from '../../api/minhChungChuyenKhoan';
import { Alert, Button, HopThoai, space, toast } from '../../ui';

/** Evidence stays private: authenticated fetch, held in memory only while its modal is open. */
export function MinhChungChuyenKhoan({ paymentId, choPhepGui = false }: { paymentId: string; choPhepGui?: boolean }) {
  const busy = useRef(false);
  const [dangXuLy, setDangXuLy] = useState(false);
  const [loi, setLoi] = useState('');
  const [anh, setAnh] = useState<string | null>(null);
  const xuLy = async (gui: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setDangXuLy(true); setLoi('');
    try {
      if (gui) {
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.8,
          preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible });
        if (result.canceled || !result.assets[0]) return;
        const file = result.assets[0];
        const type = file.mimeType ?? 'image/jpeg';
        if (!['image/jpeg', 'image/png'].includes(type)) throw new Error('Chọn ảnh minh chứng JPG hoặc PNG.');
        if (file.fileSize != null && file.fileSize > 5 * 1024 * 1024) throw new Error('Ảnh minh chứng không được quá 5 MB.');
        await guiMinhChung(paymentId, { uri: file.uri, name: file.fileName ?? 'minh-chung.jpg', type, size: file.fileSize });
        toast('Đã gửi minh chứng để ban quản lý đối chiếu.');
      } else setAnh(await xemMinhChung(paymentId));
    } catch (err) {
      setLoi(err instanceof ApiError ? err.detail : err instanceof Error ? err.message : 'Không kết nối được máy chủ.');
    } finally { busy.current = false; setDangXuLy(false); }
  };
  return <View style={{ gap: space.sm }}>
    {choPhepGui && <Button title="Gửi/thay ảnh minh chứng" icon="attach-outline" variant="secondary" disabled={dangXuLy} onPress={() => void xuLy(true)} />}
    <Button title={dangXuLy ? 'Đang xử lý…' : 'Xem minh chứng'} icon="image-outline" variant="secondary" disabled={dangXuLy} onPress={() => void xuLy(false)} />
    {loi ? <Alert tone="warning">{loi}</Alert> : null}
    {anh && <HopThoai title="Minh chứng chuyển khoản" onClose={() => setAnh(null)}>
      <Image source={{ uri: anh }} style={{ width: '100%', height: 380 }} resizeMode="contain" accessibilityLabel="Ảnh minh chứng chuyển khoản" />
    </HopThoai>}
  </View>;
}
