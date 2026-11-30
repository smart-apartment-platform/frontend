# Mobile dùng backend triển khai — 30/11/2026

APK đã build, cài cập nhật trên BlueStacks và đăng nhập UI đủ 4 role. Lỗi “Theo dõi yêu cầu” tải liên tục đã sửa và kiểm tra lại trên APK mới. Báo cáo chỉ xác nhận các ca dưới đây, không xác nhận hệ thống hoàn thiện 100%.

- REST: `https://srp.taildd3051.ts.net/api/v1`; origin trong bundle: `https://srp.taildd3051.ts.net`.
- WebSocket cấu hình: `wss://srp.taildd3051.ts.net/ws/realtime`; go2rtc: `https://srp.taildd3051.ts.net/go2rtc`.
- APK: `F:/Nam4/KhoaLuan/artifacts/mobile/20261130/SmartRes-1.0.1-deployed-arm64-release-20261130.apk`.
- Package `vn.smartres.mobile`, version 1.0.1, versionCode 2, arm64-v8a, minSDK 24, targetSDK 36.
- 43.166.703 byte; SHA256 `aa19f4f0cfaef5fd62e09cb9af1f3d2e03cccb6fd304315b6d7d95475dea1dc9`.
- Release variant, ký chứng chỉ Android Debug hiện có để cài nội bộ; chưa phải bản ký đưa lên cửa hàng.

Chỉ sửa Mobile. Web không có file thay đổi; working tree Backend sạch khi kiểm tra kết thúc. Không tạo tài khoản hoặc đổi mật khẩu, không ghi giao dịch tài chính hay chuyển tiền thật. Hai yêu cầu QA và một đánh giá được ghi trên server thật để kiểm thử nghiệp vụ; xem UUID bên dưới. Live PASS dựa vào server triển khai; unit tests giả lập lỗi mạng được ghi riêng.

**Thay đổi source**

| Lỗi / thiếu sót | Nội dung sửa | File thuộc Mobile |
|---|---|---|
| APK trỏ LAN; nguy cơ lặp `/api/v1` | Dùng origin HTTPS, chuẩn hóa URL, đồng nhất cấu hình prebuild/bundle, tăng phiên bản APK | `.env.production`, `.env.example`, `app.json`, `plugins/withApiNetworkSecurity.js`, `scripts/build-android-release.ps1`, `scripts/README.md` |
| Chờ mạng/body quá lâu, lỗi mất kết nối chưa rõ | Deadline bao gồm body, abort và dọn timer/listener; giữ token khi mạng lỗi tạm thời; không tự gửi lại thao tác ghi timeout | `src/api/errors.ts`, `src/api/network.ts`, `src/api/client.ts`, `src/api/auth.ts`, `src/api/agent.ts`, `src/app/login.tsx` |
| Upload tri thức bằng FormData URI không phù hợp SDK | Native upload task có timeout/hủy và kiểm tra response | `src/api/agentAdmin.ts`, `src/api/client.ts` |
| Excel có thể gửi import lần nữa khi kết quả request chưa rõ | Không fallback gửi lại sau ApiError của request đã gửi | `src/api/excel.ts` |
| Tải frame camera không có deadline | Giới hạn tải frame 8 giây | `src/components/AnhTrucTiep.tsx` |
| Theo dõi yêu cầu reload liên tục | `reload`/`refresh` đổi identity mỗi render làm focus effect lặp sau response. Giữ callback ổn định; không để response cũ ghi đè request mới; đổi nhãn loading | `src/ui/useLoader.ts`, `src/ui/index.tsx`, `src/app/(app)/phan-anh.tsx` |
| Thiếu regression | Test timeout/abort/upload/import không lặp và renderHook focus/retry/refresh/response cũ; thêm devDependencies test | `src/api/*.test.ts`, `src/ui/useLoader.test.ts`, `package.json`, `package-lock.json` |

Deadline: auth 20 giây, JSON 30 giây, multipart/OCR và download 90 giây, native upload/AI 120 giây, camera frame 8 giây. Giữ nguyên xác minh chứng chỉ SSL; không dùng ngoại lệ để bỏ qua HTTPS.

**Checklist kiểm thử**

Bằng chứng bên dưới nằm trong `F:/Nam4/KhoaLuan/artifacts/mobile/20261130/`. PASS API đọc không đồng nghĩa đã kiểm tra toàn bộ CRUD hoặc nút bấm trên UI.

| Role / chức năng | Kết quả thực tế và bằng chứng | Trạng thái / phần còn thiếu |
|---|---|---|
| Chung — HTTPS công khai | TLS 1.3, `authorized=true`; web 200; `/identity/auth/me` 401 khi chưa đăng nhập; máy kiểm tra không cài Tailscale client. `tls-verification.json`, `api-smoke.json` | PASS truy cập công khai; chưa xem được `tailscale funnel status` trên máy chủ |
| Chung — cấu hình trong APK | Có origin HTTPS, không còn API LAN cũ/không lặp prefix, bundle khớp output mới, không đóng gói `.env` hay secret Backend. `verification.json` | PASS kiểm tra artifact; không coi mọi chuỗi localhost trong thư viện là API ứng dụng |
| Chung — offline/timeout/abort | Unit tests cho network/auth/upload/AI/Excel; không tự gửi lại thao tác ghi | PASS tự động; NOT TESTED bật chế độ máy bay/4G trên điện thoại thật |
| Chung — chạy APK | Cài cập nhật và đăng nhập UI Resident, Manager, Security, Admin; dashboard/trợ lý đọc server thật. `evidence/` | PASS BlueStacks; NOT TESTED điện thoại vật lý |
| Chung — 13 tài khoản được cấp | 2 Manager, 3 Security, 8 Resident login 200, `/me` đúng role, logout 204. `real-account-api-tests.json` | PASS API; UI dùng một tài khoản đại diện mỗi role |
| Cư dân — hồ sơ, căn hộ, tổng quan, công nợ, thanh toán | API đọc 200 với `nam.nguyen`; dashboard có dữ liệu thật. Trên APK, mục Phí và lịch sử giao dịch tải được, hiện 0đ và không có hóa đơn đến hạn của tài khoản này. `real-account-api-tests.json`, `evidence/resident-dashboard.png`, `evidence/resident-fees-empty-ui.png` | PASS đọc/trạng thái rỗng; thanh toán và đồng bộ công nợ sau duyệt BLOCKED bởi cấu hình nhận tiền 503 |
| Cư dân — khách, yêu cầu, tiện ích, booking, thông báo | API đọc 200. `real-account-api-tests.json` | PASS API đọc; CRUD đầy đủ NOT TESTED |
| Cư dân — theo dõi yêu cầu | Sau sửa danh sách ổn định khi chờ 12 giây; 4 test hook chống lặp. `evidence/request-loop-before-fix.png`, `evidence/request-loop-after-fix.png`, `evidence/request-list-stable-after-12s.png` | PASS; chỉ tải khi mở lại màn/kéo làm mới/bấm thử lại |
| Cư dân → Quản lý → Cư dân — yêu cầu | Ca 1: tạo từ APK, Manager xử lý qua API, Resident API đọc lại DONE. Ca 2: tạo yêu cầu QA qua API; Manager dùng **APK** tìm, bấm **Tiếp nhận** và **Hoàn tất** với ghi chú; Resident dùng **APK** nhận hai thông báo, mở danh sách và timeline NEW → PROCESSING → DONE, gửi đánh giá 5 sao. Hai role đọc lại đúng UUID, ghi chú và đánh giá qua API. `request-workflow.json`, `manager-ui-request-qa.json`, `manager-ui-request-readback.json`, `evidence/manager-qa-new-ui.png`, `evidence/manager-qa-processing-ui.png`, `evidence/manager-qa-done-ui.png`, `evidence/resident-manager-qa-notifications-ui.png`, `evidence/resident-qa-timeline-ui.png`, `evidence/resident-qa-rated-ui.png` | PASS các bước đã thao tác và đọc lại từ server; chưa truy cập SQL trực tiếp vào database, chưa thử mọi loại yêu cầu/trạng thái lỗi |
| Cư dân — upload ảnh | POST 201 rồi GET 200, 393.493 byte và hash khớp icon app không chứa dữ liệu cá nhân. `upload-admin-tests.json` | PASS API thật; chọn ảnh/camera và upload native trên APK NOT TESTED |
| Cư dân/AI — face preview | Ảnh icon bị từ chối: `ok=false`, `faces=0`; trạng thái đăng ký trước/sau không đổi. `upload-admin-tests.json` | PASS ca âm tính; đăng ký 3 góc/nhận diện khuôn mặt hợp lệ NOT TESTED |
| Cư dân/AI — OCR CCCD/FPT | Chưa gửi giấy tờ định danh hợp lệ từ APK | NOT TESTED; cần ảnh và quyền sử dụng phù hợp, dịch vụ server hoạt động |
| Cư dân/Quản lý — QR ngân hàng/MoMo và duyệt | Kiểm tra lại `/billing/bank-transfers/config` sau ca UI vẫn trả 503: thông tin tài khoản nhận chuyển khoản chưa cấu hình đầy đủ. `real-account-api-tests.json`, `manager-ui-request-readback.json` | FAIL API cấu hình; BLOCKED luồng chuyển khoản/duyệt chờ chủ server cấu hình |
| Quản lý — dữ liệu vận hành | Overview, cư dân, căn hộ, hộ gia đình, yêu cầu, booking, hóa đơn, chuyển khoản chờ duyệt, doanh thu, lịch trực: API đọc 200. `real-account-api-tests.json` | PASS đọc; duyệt xe, hợp đồng, phát hành hóa đơn, import/export và CRUD đầy đủ NOT TESTED trên server này |
| Quản lý — tìm kiếm/xử lý yêu cầu trên APK | Tìm đúng tiêu đề QA, thấy trạng thái NEW, bấm Tiếp nhận rồi Hoàn tất; sau mỗi bước thấy trạng thái mới và timeline. `evidence/manager-qa-new-ui.png`, `evidence/manager-qa-processing-ui.png`, `evidence/manager-qa-done-ui.png`, `manager-ui-request-readback.json` | PASS với một yêu cầu QA; không suy rộng thành toàn bộ nút nghiệp vụ |
| Quản lý/AI — câu tự nhập doanh thu kỳ này | Tool `doanh_thu`, kỳ 2026-11 khớp Billing: phát hành 29.450.000đ, thu 12.700.000đ, còn 16.750.000đ; 8 hóa đơn, 3 đã trả/5 chưa trả. `evidence/manager-revenue.png`, API report | PASS intent nội bộ; không phải bằng chứng gọi Gemini |
| Bảo vệ — dữ liệu vận hành | Dashboard, sự cố, lịch sử cổng, khách, parcels, ca hiện tại, bàn giao: API đọc 200; APK dashboard có dữ liệu. `real-account-api-tests.json`, `evidence/security-dashboard.png` | PASS đọc; duyệt/từ chối, giao hàng, tuần tra, xử lý sự cố và bàn giao bằng UI NOT TESTED |
| Bảo vệ/AI — số lượt vào hôm nay | APK trả 2 lượt vào, 0 lượt ra; tool `dang_co_mat`. `evidence/security-ai.png` | PASS intent nội bộ tại thời điểm kiểm thử |
| Cư dân/AI — công nợ của tôi | APK trả đúng kỳ 2026-11, không có hóa đơn của tài khoản này; tool `hoa_don_cua_toi`. `evidence/resident-ai.png` | PASS intent nội bộ |
| Phân quyền — doanh thu | Resident/Security bị từ chối qua trợ lý. `real-account-api-tests.json` | PASS các ca đã thử |
| Phân quyền — tài khoản/audit | Resident, Manager, Security nhận 403. `real-account-api-tests.json` | PASS endpoint đã thử; chưa audit mọi API |
| Admin — đăng nhập | Credential vừa cung cấp bị 401; credential đã xác minh từ lượt trước vẫn đăng nhập API và APK thành công. `upload-admin-tests.json`, `evidence/admin-dashboard.png` | PASS credential đang hoạt động; BLOCKED bộ vừa cấp, cần chủ server đối chiếu |
| Admin — tài khoản/audit/AI/billing | API đọc tài khoản, audit, hóa đơn, chuyển khoản chờ, tri thức, quota và hội thoại: 200. `api-smoke.json`, `upload-admin-tests.json` | PASS đọc; CRUD tài khoản, đổi phân quyền/quota, xóa và upload corpus NOT TESTED |
| Admin — bộ lọc/tìm kiếm yêu cầu trên APK | Lọc Hoàn tất và tìm đúng yêu cầu QA đầu tiên, thấy một kết quả cùng timeline. `evidence/admin-request-done-ui.png` | PASS tìm kiếm/lọc đã thao tác; chưa thử CRUD Admin |
| Admin/AI — preset doanh thu kỳ này | APK trả đúng kỳ/số liệu Billing như Manager. `evidence/admin-revenue.png` | PASS intent nội bộ |
| AI ngoài hệ thống — Gemini/RAG | Chưa có kết quả live đủ điều kiện xác nhận | BLOCKED: xét duyệt tự động đã từ chối bước gửi corpus/dữ liệu tài khoản sang Google Gemini; cần đồng ý cụ thể dữ liệu/đích trước khi thử lại |
| Camera/cổng — WS, RTSP/go2rtc, QR, ESP32 | Đã cấu hình origin công khai/timeout frame; chưa kiểm tra thiết bị thật | NOT TESTED; cần thiết bị, luồng camera và cổng nối server |
| Tài liệu/chia sẻ — PDF, Excel, Quick Share | Chưa thực hiện đầy đủ import/export/đọc file native trên APK với server này | NOT TESTED |
| SOS và nghiệp vụ ghi dữ liệu thật khác | Không phát cảnh báo giả hoặc giao dịch thật | NOT TESTED; cần môi trường test tách biệt để thực hiện đủ |
| API đọc mở rộng theo role | Thử thêm 35 endpoint Mobile bằng tài khoản thật: Cư dân 8, Quản lý 10, Bảo vệ 9, Admin 8. 34 trả 200, endpoint SOS hiện hành trả 204 đúng trạng thái không có SOS. `broad-readonly-api-tests.json` | PASS 35 ca đọc theo kết quả mong đợi; không phải bằng chứng CRUD, kết nối thiết bị hoặc toàn bộ UI |
| Chất lượng — unit test | 98/98 test, 24 file, exit 0. `automated-checks.json`; log `tmp/mobile-deployed-tests-final-20261130.log` ở workspace | PASS |
| Chất lượng — typecheck/lint | Exit 0 cả hai; ESLint `src plugins --max-warnings=0`, không tắt rule. Log `tmp/mobile-deployed-typecheck-final-20261130.log`, `tmp/mobile-deployed-lint-final-20261130.log` | PASS |
| Chất lượng — chạy lại sau kiểm thử live | 98/98 test, 24 file, typecheck và ESLint 0 warning đều exit 0. Log `tmp/mobile-followup-tests-20261130.log`, `tmp/mobile-followup-typecheck-20261130.log`, `tmp/mobile-followup-lint-20261130.log` | PASS; không có thay đổi source chạy trong APK sau build |
| Chất lượng — build/chữ ký | BUILD SUCCESSFUL; chữ ký v2 hợp lệ, cùng chứng chỉ APK trước. `signature.txt`, `badging.txt`, `verification.json`; log `tmp/mobile-apk-deployed-final-20261130.log` | PASS bản nội bộ |

**Cần thành viên phụ trách server xử lý**

1. Cấu hình `BANK_TRANSFER_BANK_ID`, `BANK_TRANSFER_BANK_NAME`, `BANK_TRANSFER_ACCOUNT_NUMBER`, `BANK_TRANSFER_ACCOUNT_NAME`. Với nhận tiền qua ví cá nhân, đối chiếu thêm `BANK_TRANSFER_MOMO_PHONE`, `BANK_TRANSFER_MOMO_ACCOUNT_NAME`, `BANK_TRANSFER_MOMO_QR_PAYLOAD`. Không hardcode Mobile để che lỗi 503. Sau đó test lại QR → báo đã chuyển → quản lý duyệt → công nợ.
2. Đối chiếu credential Admin đang hoạt động với bộ đã cung cấp. Mobile không đổi mật khẩu.
3. Giữ máy chủ/Docker/public HTTPS hoạt động. Đầu phiên TLS reset, các lần sau đã HTTPS bình thường với chứng chỉ hợp lệ. Chưa xác minh cấu hình Funnel từ máy chủ.

**Dữ liệu QA và giới hạn**

- Yêu cầu `9445895b-f7d7-454e-9607-f314762a9b42`, tiêu đề `QA Mobile HTTPS 20261130 - kiểm tra kết nối`, căn hộ A1-502, đã DONE qua API kèm ghi chú kiểm thử/không có sự cố thật.
- Yêu cầu `48a8ba51-77d5-4de0-9eb1-16baeb6409aa`, tiêu đề `QA Mobile manager UI 20261130 - kiem tra nut xu ly`, căn hộ A1-502, đã được Quản lý chuyển NEW → PROCESSING → DONE trên APK; Cư dân xem và đánh giá 5 sao trên APK. Đây là dữ liệu QA, không có sự cố thật.
- File icon upload còn ở `/api/v1/residence/files/74854f37-7773-455d-9a5d-f6fa4e4815eb.png`. Không gắn vào hồ sơ/CCCD/khuôn mặt; không tự xóa audit.
- Đã kiểm tra lưu/truy xuất qua API ở session và role khác; không có SQL trực tiếp tới database trên máy chủ.
- Menu nhân viên có thể đến mục ngoài khung nhìn bằng bàn phím Tab trong BlueStacks; đã mở và xử lý yêu cầu trên APK. Chưa đủ bằng chứng kết luận lỗi cuộn của app. Một lượt điều khiển UI về sau bị ngắt vì BlueStacks mất focus; không gán PASS cho các nút chưa thao tác.
- `api-smoke.json` là lượt trước khi có bộ tài khoản đúng; `real-account-api-tests.json` dùng bộ mới cấp; `upload-admin-tests.json` là lượt Admin sau đó. Giữ lịch sử lỗi, dùng báo cáo này cho kết luận hiện tại.
- Không dùng kết quả intent nội bộ để khẳng định Gemini/FPT thật hoạt động.

**Sử dụng và build lại**

Gửi APK trên sang Android arm64 (Android 7 trở lên), cài và mở bằng Internet; APK không cần Metro/Expo Go. Backend phải online. Không cần chung Wi-Fi nếu HTTPS công khai còn hoạt động; chưa thử trực tiếp 4G/5G trên điện thoại vật lý.

Build từ Mobile: `./scripts/build-android-release.ps1 -ApiUrl 'https://srp.taildd3051.ts.net'`. URL có thể kèm `/api/v1`; script chuẩn hóa prefix. Native project do Expo sinh. Chi tiết kiểm artifact: `verification.json`; hash các file Mobile thay đổi: `source-manifest.json`.
