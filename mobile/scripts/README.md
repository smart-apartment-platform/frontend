# Android Release trên Windows

Yêu cầu: Java/Android SDK của Expo 58, CMake **3.31.6** trong SDK (Ninja 1.12+), LongPathsEnabled của Windows. Không cần sửa thư mục Android bằng tay.

1. Đặt `EXPO_PUBLIC_API_URL` trong `mobile/.env.local` tới Gateway có thể truy cập từ thiết bị. Không đặt khóa Gemini/FPT/MoMo secret vào Mobile.
2. Khi native project chưa có hoặc cấu hình plugin thay đổi, chạy `npx expo prebuild --platform android --no-install` từ thư mục Mobile. Đây là thư mục CNG được sinh lại, không lưu sửa đổi native thủ công tại đó.
3. Chạy:

```powershell
.\scripts\build-android-release.ps1
```

Để build bản dùng backend đã triển khai, truyền URL tường minh (giá trị này được dùng cho cả prebuild và bundle, ưu tiên hơn `.env.local`):

```powershell
.\scripts\build-android-release.ps1 -ApiUrl 'https://srp.taildd3051.ts.net'
```

Client tự thêm `/api/v1`; script cũng chấp nhận URL kết thúc bằng `/api/v1` và chuẩn hóa về tên miền gốc. WebSocket dùng `wss://srp.taildd3051.ts.net/ws/realtime`; proxy camera dùng `https://srp.taildd3051.ts.net/go2rtc`. `.env.production` chứa các endpoint công khai để tái lập cấu hình; `.env.local` vẫn ưu tiên khi phát triển nên cần kiểm tra trước khi build thủ công.

Nếu tên miền chỉ được mở bằng Tailscale Serve, thiết bị cần thuộc tailnet và có quyền truy cập. Muốn dùng Internet trực tiếp, endpoint cần được xuất bản công khai, ví dụ Tailscale Funnel, và HTTPS phải hoạt động từ thiết bị. Build thành công không tự chứng minh đường truyền đó đã hoạt động.

Có thể truyền `-AndroidSdk`, `-CxxRoot` (đường dẫn ngắn, có quyền ghi), `-Architecture arm64-v8a` hoặc `x86_64`. Script giới hạn một Gradle worker/một tác vụ C++ để tránh cạn RAM; không hạ mức kiểm tra lint hoặc đổi dependency.

Kết quả: `android/app/build/outputs/apk/release/app-release.apk`. `arm64-v8a` là mặc định cho điện thoại Android 64 bit; APK này chỉ chứa ABI đã chọn.

**Signing:** native template hiện dùng debug keystore cho biến thể Release. Đây là APK thử nội bộ; muốn phát hành production cần cấu hình signing riêng với keystore được bảo quản ngoài Git và API HTTPS phù hợp. Không coi build thành công là bằng chứng đã kiểm thử mọi chức năng trên thiết bị.

Plugin `withApiNetworkSecurity` cho phép HTTP riêng hostname API đã cấu hình khi prebuild; các host HTTP khác vẫn bị chặn. Khi đổi API host cần prebuild/build lại.

Tham khảo: [Expo Windows long paths](https://docs.expo.dev/troubleshooting/windows-long-paths/), [Expo CNG](https://docs.expo.dev/workflow/continuous-native-generation/).
