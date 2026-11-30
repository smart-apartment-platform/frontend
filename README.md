# SmartRes — Frontend

Giao diện của **Smart Residence Platform** (nền tảng quản trị chung cư thông minh), gồm:

| Thư mục | Là gì | Công nghệ |
|---|---|---|
| `/` (gốc repo) | Ứng dụng web cho cả 4 vai trò: quản trị, ban quản lý, bảo vệ, cư dân | React 19, TypeScript, Vite, React Router |
| [`mobile/`](mobile/) | Ứng dụng di động | Expo (React Native), Expo Router |

Backend (API gateway, 5 dịch vụ Java, ai-service, CSDL) nằm ở repo [`smart-apartment-platform/backend`](https://github.com/smart-apartment-platform/backend). Giao diện không tự chạy được nếu thiếu backend — mọi dữ liệu đều lấy qua API.

---

## Cách nhanh nhất: chạy cùng backend bằng Docker

Nếu chỉ cần **xem hệ thống chạy**, không cần cài gì trong repo này: làm theo mục *Chạy nhanh* trong README của repo backend. Repo frontend được clone vào thư mục `frontend/` bên trong repo backend, và `docker compose up -d --build` tự build giao diện bằng [`Dockerfile`](Dockerfile) ở đây. Mở http://localhost.

Các mục dưới đây dành cho việc **chạy giao diện ở chế độ phát triển** (sửa code thấy ngay).

---

## Web

### Yêu cầu

- Node.js ≥ 22 và npm
- Backend đang chạy (Docker hoặc từ IDE — xem README backend)

### Chạy

```bash
npm ci
```

Backend chạy từ IDE (gateway ở cổng 8080):

```bash
npm run dev
```

Backend chạy toàn bộ bằng Docker (chỉ nginx mở cổng 80):

```bash
VITE_API_TARGET=http://localhost:80 npm run dev
```

Mở http://localhost:5173. Giao diện luôn gọi đường dẫn tương đối `/api`, `/ws`, `/go2rtc`; Vite dev server chuyển tiếp chúng tới backend ([`vite.config.ts`](vite.config.ts)) giống hệt cách nginx làm khi triển khai, nên không cần cấu hình CORS. Chọn sai đích thì mọi lời gọi API trả `502`.

| Biến (khi `npm run dev`) | Mặc định | Ý nghĩa |
|---|---|---|
| `VITE_API_TARGET` | `http://localhost:8080` | Nơi nhận `/api` và `/ws` |
| `VITE_GO2RTC_TARGET` | `http://localhost:1984` | go2rtc — ảnh và video trực tiếp từ camera |

### Tài khoản dùng thử

Sau khi nạp dữ liệu mẫu ở backend (`node tools/seed/index.mjs`):

| Vai trò | Tài khoản | Mật khẩu |
|---|---|---|
| Quản trị hệ thống | `admin` | `admin123` |
| Ban quản lý | `huong.tran` | `Seed@2026` |
| Bảo vệ | `hung.le` | `Seed@2026` |
| Cư dân | `hai.nguyen` | `Seed@2026` |

Chỉ dùng cho môi trường phát triển.

### Build và kiểm tra

```bash
npm run build      # kiểm tra kiểu (tsc -b) rồi build ra dist/
npm run lint       # oxlint
npm run preview    # xem thử bản build
```

`npm run build` chạy `tsc` trước, nên lỗi kiểu dữ liệu làm hỏng build.

### Docker

[`Dockerfile`](Dockerfile) build ra image `web` = nginx + thư mục `dist/`. Cấu hình nginx (chuyển `/api`, `/ws`, `/go2rtc` vào gateway) **không** nằm trong image mà được mount từ `infra/nginx/nginx.conf` của repo backend.

```bash
docker build -t srp/web .
```

CI ([`.github/workflows/release.yml`](.github/workflows/release.yml)): merge vào `main` build image `web:main-<sha>` lên GHCR và cập nhật bản web trên máy chủ demo; đẩy tag `v*` build image `web:<tag>` để ghim vào bản phát hành của backend. Thay đổi chỉ trong `mobile/` hoặc file `.md` không kích hoạt build.

### Cấu trúc mã nguồn

```
src/
├── main.tsx, App.tsx      # khởi tạo, khai báo route và phân quyền theo vai trò
├── api/                   # một file cho mỗi nhóm API; client.ts gắn token, tự refresh, đọc lỗi RFC 7807
├── auth/                  # phiên đăng nhập, RequireAuth / RequireRole, quyền chi tiết, trạng thái ca trực
├── pages/                 # trang theo chức năng (phần lớn đặt thẳng ở đây, vd *ManagementPage.tsx)
│   ├── security/          #   màn hình bảo vệ: tra cứu, cửa, khách, giao hàng, cảnh báo, tuần tra…
│   ├── resident/          #   cổng cư dân: hộ gia đình, khách thăm, phương tiện, phản ánh
│   ├── patrol/            #   cấu hình và báo cáo tuần tra
│   └── manager/           #   lịch bảo trì của ban quản lý
├── components/            # thành phần dùng chung: Layout, biểu đồ, camera, cửa, khẩn cấp, trợ lý AI, ui/
├── realtime/              # WebSocket nhận cảnh báo, sự kiện ra vào theo thời gian thực
└── styles/, index.css     # giao diện
```

---

## Mobile (`mobile/`)

Ứng dụng Expo SDK 58, dùng chung backend với web. Route nằm trong `mobile/src/app/` (Expo Router).

### Yêu cầu

- Node.js ≥ 22
- iOS: macOS có Xcode và iOS Simulator; Android: Android Studio có emulator (hoặc điện thoại thật cùng mạng LAN với máy chạy backend)

### Cấu hình địa chỉ backend

App gọi **thẳng gateway** (không qua proxy như web). Chép file mẫu rồi sửa nếu cần:

```bash
cd mobile && cp .env.example .env.local
```

| Biến | Giá trị |
|---|---|
| `EXPO_PUBLIC_API_URL` | iOS Simulator: `http://localhost:8080` · Android emulator: `http://10.0.2.2:8080` · máy thật: `http://<IP-LAN-của-máy>:8080` |
| `EXPO_PUBLIC_GO2RTC_URL` | go2rtc, mặc định `http://localhost:1984` |

Khi backend chạy bằng Docker, gateway không mở cổng 8080 ra máy — dùng `http://localhost` (nginx, cổng 80) hoặc IP LAN của máy.

### Chạy

```bash
cd mobile && npm ci
```

```bash
npm run ios        # build và mở trên iOS Simulator (lần đầu lâu: sinh thư mục ios/ và cài CocoaPods)
```

```bash
npm run android    # build và mở trên Android emulator
```

App có config plugin native riêng (`mobile/plugins/`) nên cần **development build** (`npm run ios` / `npm run android`), không dùng Expo Go. Sau lần build đầu, chỉ cần `npm start` để mở lại Metro.

Gặp lỗi khi chạy trên macOS:
- `pod install` báo lỗi mã hóa: chạy trong terminal có `LANG=en_US.UTF-8`.
- Metro không thấy file mới sửa (máy không cài watchman): `npx expo start --clear`.

Thư mục `ios/` và `android/` được Expo sinh ra (Continuous Native Generation) — không sửa tay; cấu hình native nằm trong `app.json` và `mobile/plugins/`.

### Kiểm tra

```bash
npm run typecheck && npm run lint && npm test
```

Build APK Android trên Windows: [`mobile/scripts/README.md`](mobile/scripts/README.md).
