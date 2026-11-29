import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Alert as RNAlert, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ApiError } from '../../api/client';
import type { TepChon } from '../../api/files';
import { residentsApi, type CccdOcrResult, type ResidentProfile } from '../../api/residents';
import { Alert, Button, Field, LoadingState, Panel, space, text, toast } from '../../ui';
import { CccdImagePicker, ThongTinCccdDaXacThuc, ThongTinDong, TrangThaiXacThuc, TruongVanBanOcr } from './ProfileCccd';
import { chuanHoaKetQuaOcr, loiThongTinCccd } from './profileCccdHelpers';

const LOAI_ANH = ['image/jpeg', 'image/png', 'image/webp'];

const doiLoi = (err: unknown) => err instanceof ApiError ? err.detail : 'Không kết nối được máy chủ.';

/** Hỏi chụp ảnh hay chọn từ thư viện (thay `<input type=file capture>` của web). */
function hoiNguonAnh(): Promise<'camera' | 'library' | null> {
  return new Promise(resolve => {
    RNAlert.alert('Ảnh CCCD', undefined, [
      { text: 'Chụp ảnh', onPress: () => resolve('camera') },
      { text: 'Chọn từ thư viện', onPress: () => resolve('library') },
      { text: 'Hủy', style: 'cancel', onPress: () => resolve(null) },
    ], { cancelable: true, onDismiss: () => resolve(null) });
  });
}

/**
 * Tab "Xác thực CCCD" của ProfilePage web: chọn ảnh 2 mặt → OCR → cư dân kiểm tra/sửa → xác nhận.
 * Hồ sơ cư dân do màn cha nạp và giữ (dùng chung với phần thông tin chung).
 */
export function XacThucCccd({ hoSoCuDan, setHoSoCuDan, dangTaiHoSo, loiHoSo, onThuLai }: {
  hoSoCuDan: ResidentProfile | null;
  setHoSoCuDan: Dispatch<SetStateAction<ResidentProfile | null>>;
  dangTaiHoSo: boolean;
  loiHoSo: string;
  onThuLai: () => void;
}) {
  const [ketQuaOcr, setKetQuaOcr] = useState<CccdOcrResult | null>(null);
  const [dangOcr, setDangOcr] = useState(false);
  const [loiOcr, setLoiOcr] = useState('');
  const [dangXacNhan, setDangXacNhan] = useState(false);
  const [loiXacNhan, setLoiXacNhan] = useState('');
  const [fileMatTruoc, setFileMatTruoc] = useState<TepChon | null>(null);
  const [fileMatSau, setFileMatSau] = useState<TepChon | null>(null);
  const dangChon = useRef(false);
  const dangXuLy = useRef(false);

  const chonFile = async (mat: 'front' | 'back') => {
    if (dangChon.current || dangXuLy.current) return;
    dangChon.current = true;
    try {
      const nguon = await hoiNguonAnh();
      if (!nguon) return;
      const opts: ImagePicker.ImagePickerOptions = {
        mediaTypes: 'images', quality: 0.8,
        // iOS: đổi HEIC sang JPEG để backend đọc được.
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      };
      let kq: ImagePicker.ImagePickerResult;
      if (nguon === 'camera') {
        const quyen = await ImagePicker.requestCameraPermissionsAsync();
        if (!quyen.granted) { setLoiOcr('Cần quyền máy ảnh để chụp CCCD.'); return; }
        kq = await ImagePicker.launchCameraAsync(opts);
      } else {
        kq = await ImagePicker.launchImageLibraryAsync(opts);
      }
      if (kq.canceled || !kq.assets[0]) return;
      const a = kq.assets[0];
      const type = a.mimeType ?? 'image/jpeg';
      if (!LOAI_ANH.includes(type)) { setLoiOcr('Chỉ chấp nhận file hình ảnh JPG, PNG hoặc WebP.'); return; }
      if (a.fileSize != null && a.fileSize > 5 * 1024 * 1024) { setLoiOcr('Mỗi ảnh CCCD không được lớn hơn 5 MB.'); return; }

      setKetQuaOcr(null);
      setLoiOcr('');
      const tep: TepChon = { uri: a.uri, name: a.fileName ?? `cccd-${mat}.${type.split('/')[1]}`, type, size: a.fileSize };
      if (mat === 'front') setFileMatTruoc(tep); else setFileMatSau(tep);
      setLoiXacNhan('');
    } catch {
      setLoiOcr('Không mở được camera hoặc thư viện ảnh. Hãy kiểm tra quyền truy cập và thử lại.');
    } finally {
      dangChon.current = false;
    }
  };

  const lamLaiCccd = () => {
    setKetQuaOcr(null);
    setFileMatTruoc(null);
    setFileMatSau(null);
    setLoiOcr('');
    setLoiXacNhan('');
  };

  const guiOcrCccd = async () => {
    if (dangXuLy.current) return;
    if (!fileMatTruoc || !fileMatSau) {
      setLoiOcr('Vui lòng chọn đủ ảnh mặt trước và mặt sau CCCD.');
      return;
    }
    dangXuLy.current = true;
    setDangOcr(true);
    setLoiOcr('');
    setKetQuaOcr(null);
    try {
      const result = await residentsApi.verifyCccd(fileMatTruoc, fileMatSau);
      // Chỉ chuẩn hóa lỗi trình bày do OCR (khoảng trắng/dấu câu), không tự
      // đoán lại tên địa danh để tránh ghi sai dữ liệu CCCD.
      setKetQuaOcr(chuanHoaKetQuaOcr(result));
      setHoSoCuDan(p => p ? { ...p, verificationStatus: 'PENDING_VERIFICATION' } : p);
    } catch (err) {
      setLoiOcr(doiLoi(err));
      // A local read/network failure may never reach OCR. Reflect the persisted
      // status when reachable; preserve the last known profile while offline.
      try { setHoSoCuDan(await residentsApi.getMe()); } catch { /* Retry when connected. */ }
    } finally {
      dangXuLy.current = false;
      setDangOcr(false);
    }
  };

  const suaVanBanOcr = (field: Exclude<keyof CccdOcrResult, 'citizenId'>, value: string) => {
    setKetQuaOcr(prev => prev ? { ...prev, [field]: value || null } : prev);
    setLoiXacNhan('');
  };

  const boSungMatSauCccd = () => {
    lamLaiCccd();
    setHoSoCuDan(prev => prev ? { ...prev, verificationStatus: 'NOT_VERIFIED' } : prev);
  };

  const xacNhanThongTin = async () => {
    if (!ketQuaOcr || dangXuLy.current) return;
    const loi = loiThongTinCccd(ketQuaOcr);
    if (loi) { setLoiXacNhan(loi); return; }
    dangXuLy.current = true;
    setDangXacNhan(true);
    setLoiXacNhan('');
    try {
      const capNhat = await residentsApi.confirmCccd({
        citizenId: ketQuaOcr.citizenId ?? '',
        fullName: ketQuaOcr.fullName ?? '',
        dateOfBirth: ketQuaOcr.dateOfBirth ?? null,
        gender: ketQuaOcr.gender ?? null,
        nationality: ketQuaOcr.nationality ?? null,
        hometown: ketQuaOcr.hometown ?? null,
        address: ketQuaOcr.address ?? null,
        issueDate: ketQuaOcr.issueDate ?? null,
        expiryDate: ketQuaOcr.expiryDate ?? null,
      });
      setHoSoCuDan(capNhat);
      lamLaiCccd();
      toast('Xác thực CCCD thành công!');
    } catch (err) {
      setLoiXacNhan(doiLoi(err));
    } finally {
      dangXuLy.current = false;
      setDangXacNhan(false);
    }
  };

  return (
    <>
      {dangTaiHoSo && <LoadingState label="Đang tải hồ sơ cư dân…" />}

      {loiHoSo ? (
        <Alert tone="danger" title="Không tải được hồ sơ cư dân"
          action={<Button variant="secondary" icon="refresh" title="Thử lại" onPress={onThuLai} />}>
          {loiHoSo}
        </Alert>
      ) : null}

      {hoSoCuDan && <>
        <Panel title="Trạng thái xác thực" icon="shield-checkmark-outline">
          <TrangThaiXacThuc status={hoSoCuDan.verificationStatus} />
          <View>
            <ThongTinDong label="Căn hộ" value={`${hoSoCuDan.block} - ${hoSoCuDan.apartmentCode}`} />
            <ThongTinDong label="Số CCCD đăng ký" value={hoSoCuDan.idCard} />
            {hoSoCuDan.verifiedAt && (
              <ThongTinDong label="Xác thực lúc" value={new Date(hoSoCuDan.verifiedAt).toLocaleString('vi-VN')} />
            )}
          </View>
        </Panel>

        {hoSoCuDan.verificationStatus === 'VERIFIED' ? (
          <ThongTinCccdDaXacThuc profile={hoSoCuDan} onReverify={!hoSoCuDan.issueDate ? boSungMatSauCccd : undefined} />
        ) : (
          <Panel title="Xác thực bằng CCCD" icon="card-outline">
            {!ketQuaOcr && <>
              <Text style={text.muted}>
                Chụp hoặc chọn ảnh <Text style={{ fontWeight: '700' }}>hai mặt</Text> CCCD gắn chip, rõ nét, không lóa. Mỗi ảnh tối đa 5 MB.
              </Text>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <CccdImagePicker label="Mặt trước CCCD" hint="Thông tin cá nhân, quê quán, nơi thường trú"
                  preview={fileMatTruoc?.uri ?? null} disabled={dangOcr || dangXacNhan} onPress={() => void chonFile('front')} />
                <CccdImagePicker label="Mặt sau CCCD" hint="Ngày cấp và ngày hết hạn"
                  preview={fileMatSau?.uri ?? null} disabled={dangOcr || dangXacNhan} onPress={() => void chonFile('back')} />
              </View>

              {loiOcr ? <Alert tone="danger">{loiOcr}</Alert> : null}

              <Button
                icon="chevron-forward"
                title={dangOcr ? 'Đang nhận diện CCCD…' : 'Nhận diện CCCD'}
                loading={dangOcr}
                disabled={!fileMatTruoc || !fileMatSau}
                onPress={() => void guiOcrCccd()}
              />
            </>}

            {/* Kết quả OCR để cư dân kiểm tra */}
            {ketQuaOcr && <>
              <Alert tone="info" title="Kiểm tra thông tin trước khi xác nhận">
                Kiểm tra và sửa thông tin OCR trước khi xác nhận. Số CCCD phải khớp hồ sơ đã đăng ký; nếu sai số, hãy chụp lại.
              </Alert>
              <View>
                <ThongTinDong label="Số CCCD" value={ketQuaOcr.citizenId} />
                <Field label="Họ và tên" value={ketQuaOcr.fullName ?? ''} maxLength={100} editable={!dangXacNhan} onChangeText={v => suaVanBanOcr('fullName', v)} />
                <Field label="Ngày sinh (YYYY-MM-DD)" value={ketQuaOcr.dateOfBirth ?? ''} maxLength={10} editable={!dangXacNhan} onChangeText={v => suaVanBanOcr('dateOfBirth', v)} />
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <Button title="Nam" variant={ketQuaOcr.gender === 'MALE' ? 'primary' : 'secondary'} disabled={dangXacNhan} onPress={() => suaVanBanOcr('gender', 'MALE')} />
                  <Button title="Nữ" variant={ketQuaOcr.gender === 'FEMALE' ? 'primary' : 'secondary'} disabled={dangXacNhan} onPress={() => suaVanBanOcr('gender', 'FEMALE')} />
                </View>
                <Field label="Quốc tịch" value={ketQuaOcr.nationality ?? ''} maxLength={100} editable={!dangXacNhan} onChangeText={v => suaVanBanOcr('nationality', v)} />
                <TruongVanBanOcr label="Quê quán" value={ketQuaOcr.hometown} onChange={v => suaVanBanOcr('hometown', v)} />
                <TruongVanBanOcr label="Nơi thường trú" value={ketQuaOcr.address} onChange={v => suaVanBanOcr('address', v)} />
                <Field label="Ngày cấp (YYYY-MM-DD)" value={ketQuaOcr.issueDate ?? ''} maxLength={10} editable={!dangXacNhan} onChangeText={v => suaVanBanOcr('issueDate', v)} />
                <Field label="Ngày hết hạn (YYYY-MM-DD)" value={ketQuaOcr.expiryDate ?? ''} maxLength={10} editable={!dangXacNhan} onChangeText={v => suaVanBanOcr('expiryDate', v)} />
              </View>

              {loiXacNhan ? <Alert tone="danger">{loiXacNhan}</Alert> : null}

              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button style={{ flex: 1 }} variant="secondary" icon="refresh" title="Quét lại"
                  disabled={!fileMatTruoc || !fileMatSau || dangOcr || dangXacNhan} onPress={() => void guiOcrCccd()} />
                <Button style={{ flex: 1 }} variant="secondary" title="Chụp lại" disabled={dangOcr || dangXacNhan} onPress={lamLaiCccd} />
              </View>
              <Button icon="checkmark-circle-outline" title={dangXacNhan ? 'Đang xác nhận…' : 'Xác nhận thông tin'}
                loading={dangXacNhan} onPress={() => void xacNhanThongTin()} />
            </>}
          </Panel>
        )}
      </>}
    </>
  );
}
