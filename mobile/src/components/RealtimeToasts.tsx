import { useEffect } from 'react';
import { toast } from '../ui';
import {
  REALTIME_ALERT_NEW,
  REALTIME_DOOR_STATE,
  REALTIME_FACE_PENDING,
  subscribeRealtime,
  type RealtimeMessage,
} from '../realtime/realtime';

type EventData = Record<string, unknown>;

function dataOf(value: unknown): EventData {
  return value && typeof value === 'object' ? value as EventData : {};
}

function textOf(data: EventData, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

/**
 * Phản hồi realtime trên mobile tương đương AlertToasts của web.
 * Web dùng toast nổi trong layout; React Native dùng hộp thoại hệ thống vì
 * các màn hình mobile có thể đang ở bất kỳ tab hoặc màn chi tiết nào.
 */
export function RealtimeToasts() {
  useEffect(() => {
    const onMessage = (message: RealtimeMessage) => {
      const data = dataOf(message.data);

      if (message.type === REALTIME_ALERT_NEW) {
        const subject = textOf(data, 'tenDoiTuong', 'dinhDanh') ?? 'Không xác định';
        const gate = textOf(data, 'cong', 'gate');
        const kind = textOf(data, 'loai');
        toast(`${subject}${gate ? ` · ${gate}` : ''}`, kind === 'ANH_GIA' ? 'Nghi ngờ ảnh giả' : 'Cảnh báo an ninh mới');
        return;
      }

      if (message.type === REALTIME_FACE_PENDING) {
        const camera = textOf(data, 'cameraName', 'gate', 'cameraId') ?? 'camera';
        const subject = textOf(data, 'subjectName', 'ten', 'canHo');
        toast(subject ? `${subject} · ${camera}` : `Có lượt nhận diện cần chốt tại ${camera}`, 'Cần bảo vệ xác nhận');
        return;
      }

      if (message.type === REALTIME_DOOR_STATE) {
        const door = textOf(data, 'name', 'ten', 'deviceId') ?? 'cửa';
        const state = textOf(data, 'status', 'trangThai', 'state');
        if (state) toast(`${door}: ${state}`, 'Trạng thái cửa cập nhật');
      }
    };

    return subscribeRealtime(onMessage);
  }, []);

  return null;
}
