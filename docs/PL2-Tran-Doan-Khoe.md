# Trần Đoàn Khỏe – nhiệm vụ và vị trí mã nguồn theo bảng PL2

Bảng này nối 12 tuần có tên Trần Đoàn Khỏe trong Phụ lục 2, trang 181–182, với 45 vị trí được đánh dấu trong 36 tệp web và mobile. Các chú thích ngay trong hàm giải thích cách lấy dữ liệu, kiểm tra điều kiện và cập nhật giao diện. Các lớp Java được dẫn kèm để giải thích cách giao diện gọi backend. Phân công theo PL2 mô tả trách nhiệm trong nhóm, không xác lập tác giả từng dòng mã.

**Cách tìm trong VS Code** — Mở thư mục `frontend`, nhấn `Ctrl + Shift + F`, tắt tìm kiếm bằng biểu thức chính quy và nhập `[PL2 T` để tìm các vị trí bắt đầu. Tìm `[PL2 T07` để xem riêng tuần 07. Có thể mở tệp và nhấn `Ctrl + G` để đến số dòng trong bảng.

Các tên như `KhachTab.scan` chỉ hàm cục bộ `scan` bên trong component `KhachTab`. Các tên `filtered`, `filteredEvents` và `visibleVisitors` chỉ biến chứa danh sách đã lọc. Liên kết Java cần hai thư mục `frontend` và `backend` đặt cạnh nhau như trong thư mục khóa luận.

## Ba luồng nên mở khi phản biện

| Minh họa | Trình tự mở mã |
| --- | --- |
| Khách đến thăm | [Cư dân đăng ký](../src/pages/resident/KhachTham.tsx#L58) → [Quản lý duyệt](../src/pages/ManagerOperationsPage.tsx#L233) → [Bảo vệ quét QR](../src/pages/security/KhachTab.tsx#L96) → [Xem lịch sử](../src/pages/security/LichSuTab.tsx#L18) |
| Nhận diện tại cổng | [Gửi khung hình](../src/pages/QuetMatPage.tsx#L406) → [Bảo vệ xác nhận nếu cần](../src/pages/QuetMatPage.tsx#L522) → [Theo dõi cửa](../src/pages/security/CuaTab.tsx#L138) hoặc [xem cảnh báo](../src/pages/security/CanhBaoTab.tsx#L42) |
| Phí của cư dân | [Xem nợ](../src/pages/ResidentBillingPage.tsx#L62) → [Mở MoMo](../src/pages/ResidentBillingPage.tsx#L99) → [Kiểm tra giao dịch](../src/pages/BillingReturnPage.tsx#L34) → [Đối chiếu hóa đơn quản lý](../src/pages/BillingManagementPage.tsx#L46) |

## Tuần 02 – Nền web và đăng nhập

Màn hình `/login`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `App` | [`App.tsx` dòng 66](../src/App.tsx#L66) | Khai báo đường dẫn và chia trang công khai, trang yêu cầu đăng nhập. |
| `LoginPage → handleSubmit` | [`LoginPage.tsx` dòng 38](../src/pages/LoginPage.tsx#L38) | Nhận dữ liệu biểu mẫu và chọn trang đích theo quyền sau khi đăng nhập. |
| `AuthProvider → login` | [`AuthProvider.tsx` dòng 33](../src/auth/AuthProvider.tsx#L33) | Gọi [authApi.login](../src/api/auth.ts#L79), lưu token, sau đó gọi [authApi.me](../src/api/auth.ts#L90) để lấy vai trò và quyền. |

Thử mở một trang cần quyền trước khi đăng nhập. `handleSubmit` kiểm tra đường dẫn cũ qua `canSee` rồi mới điều hướng.

**Lớp Java liên quan** — [AuthController](../../backend/backend/identity-service/src/main/java/vn/edu/srp/identity/controller/AuthController.java#L30).

## Tuần 03 – Sơ đồ và luồng quản lý cư dân, căn hộ

Màn hình `/residents`, `/apartments`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `ResidentManagementPage → load` | [`ResidentManagementPage.tsx` dòng 48](../src/pages/ResidentManagementPage.tsx#L48) | Tải hồ sơ cư dân và điều kiện tạm trú bằng [residentsApi](../src/api/residents.ts#L159). |
| `ApartmentManagementPage → filtered` | [`ApartmentManagementPage.tsx` dòng 260](../src/pages/ApartmentManagementPage.tsx#L260) | Tìm căn theo mã căn hoặc tên người ở, lọc tiếp theo trạng thái. Dữ liệu lấy từ [apartmentsApi.list](../src/api/apartments.ts#L76). |

Khi được hỏi về UML, mở UC02 trong mục 3.1.6 của báo cáo để xem luồng hoạt động và trình tự, mục 3.1.17 để xem sơ đồ lớp. Bản vẽ tham khảo nằm trong [sơ đồ lớp rút gọn](../../backend/docs/so-do/bieu-do-lop-rut-gon.png).

**Lớp Java liên quan** — [ResidentController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ResidentController.java#L46), [TemporaryResidenceController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/TemporaryResidenceController.java#L22), [ApartmentController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ApartmentController.java#L36).

## Tuần 04 – Kết nối biểu mẫu quản lý với API

Màn hình `/residents`, `/apartments`, `/households`, `/vehicles`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `ResidentFormModal → handleSubmit` | [`ResidentManagementModals.tsx` dòng 58](../src/pages/ResidentManagementModals.tsx#L58) | Lọc căn theo tòa, sau đó gọi [residentsApi.create hoặc update](../src/api/residents.ts#L165). Form nằm trong `ResidentManagementModals.tsx`. |
| `ApartmentFormModal → handleSubmit` | [`ApartmentManagementPage.tsx` dòng 155](../src/pages/ApartmentManagementPage.tsx#L155) | Chuẩn hóa mã căn và các trường số trước khi gọi [apartmentsApi](../src/api/apartments.ts#L75). |
| `HouseholdFormModal → submit` | [`HouseholdManagementPage.tsx` dòng 54](../src/pages/HouseholdManagementPage.tsx#L54) | Kiểm tra đúng một chủ hộ trước khi gửi thành viên qua [householdsApi](../src/api/households.ts#L43). |
| `VehicleFormModal → handleSubmit` | [`VehicleManagementPage.tsx` dòng 68](../src/pages/VehicleManagementPage.tsx#L68) | Kiểm tra chủ xe, biển số và trạng thái chờ duyệt trước khi gọi [vehiclesApi](../src/api/vehicles.ts#L63). |

API quản lý xe nằm trong `ResidentPortalController` ở nhóm đường dẫn `/resident/admin/vehicles`.

**Lớp Java liên quan** — [ResidentController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ResidentController.java#L46), [ApartmentController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ApartmentController.java#L36), [HouseholdController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/HouseholdController.java#L26), [ResidentPortalController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ResidentPortalController.java#L27).

## Tuần 05 – Đăng ký, tra cứu và duyệt khách

Màn hình `/resident/visitors`, `/operations/khach`, `/security/khach`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `VisitorPage → submit` | [`KhachTham.tsx` dòng 58](../src/pages/resident/KhachTham.tsx#L58) | Cư dân gửi [visitorsApi.create](../src/api/visitors.ts#L65), sau đó tải lại khách của mình qua `mine`. |
| `ManagerOperationsPage → visibleVisitors` | [`ManagerOperationsPage.tsx` dòng 205](../src/pages/ManagerOperationsPage.tsx#L205) | Ban quản lý tìm theo từ khóa và trạng thái trên dữ liệu của [visitorsApi.listAll](../src/api/visitors.ts#L62). |
| `ManagerOperationsPage → decideVisitor` | [`ManagerOperationsPage.tsx` dòng 233](../src/pages/ManagerOperationsPage.tsx#L233) | Ban quản lý gọi [visitorsApi.decide](../src/api/visitors.ts#L66). Nếu có xung đột 409, màn hình tải lại dữ liệu. |
| `KhachTab → load` | [`KhachTab.tsx` dòng 60](../src/pages/security/KhachTab.tsx#L60) | Bảo vệ đối chiếu khách chờ, khách đã duyệt và khách đang ở trong tòa qua [accessApi.gateInside](../src/api/access.ts#L107). |

Để tìm khách, mở `visibleVisitors`. Màn hình [TraCuuTab](../src/pages/security/TraCuuTab.tsx#L36) phục vụ tra cư dân và phương tiện. Có thể minh họa theo các ca T06–T08.

**Lớp Java liên quan** — [VisitorController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/VisitorController.java#L34), [GateController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/GateController.java#L25), [AccessSecurityController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/AccessSecurityController.java#L25).

## Tuần 06 – Tích hợp xử lý ảnh và hiển thị kết quả

Màn hình `/profile`, `/quet-mat`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `DangKyKhuonMat → kiemTraRoiNhan` | [`DangKyKhuonMat.tsx` dòng 198](../src/components/DangKyKhuonMat.tsx#L198) | Kiểm tra chất lượng và góc mặt. Khi đủ ảnh, [guiDangKy](../src/components/DangKyKhuonMat.tsx#L284) gửi ảnh qua [facesApiFor](../src/api/faces.ts#L103). |
| `ProfilePage → guiOcrCccd` | [`ProfilePage.tsx` dòng 191](../src/pages/ProfilePage.tsx#L191) | Gọi [residentsApi.verifyCccd](../src/api/residents.ts#L217), hiển thị thông tin OCR để cư dân đối chiếu trước khi xác nhận. |
| `QuetMatPage → motNhip` | [`QuetMatPage.tsx` dòng 406](../src/pages/QuetMatPage.tsx#L406) | Gọi [quetMatApi.identify](../src/api/quetMat.ts#L102) với ảnh, cổng và chiều. Vẽ khung, cập nhật nhật ký và hiển thị thẻ chờ. |

Tách hai bước khi trình bày. Web chụp và hiển thị kết quả. Phía máy chủ thực hiện nhận diện và áp quy tắc cho qua, chờ hoặc từ chối.

**Lớp Java liên quan** — [ResidentController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ResidentController.java#L46), [HouseholdPortalController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/HouseholdPortalController.java#L30), [FaceScanController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/FaceScanController.java#L32), [FaceScanService](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/service/FaceScanService.java#L55), [FaceDecision](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/service/FaceDecision.java#L13).

## Tuần 07 – Quét QR, lịch sử ra vào và xác nhận của bảo vệ

Màn hình `/security/khach`, `/security/lich-su`, `/quet-mat`, `/security/cua`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `QuetQrCamera → report` | [`QuetQrCamera.tsx` dòng 39](../src/pages/security/QuetQrCamera.tsx#L39) | Loại lần đọc QR liên tiếp trùng cả mã và chiều di chuyển trước khi chuyển cho `KhachTab`. |
| `KhachTab → scan` | [`KhachTab.tsx` dòng 96](../src/pages/security/KhachTab.tsx#L96) | Gọi [accessApi.gateScan](../src/api/access.ts#L106) và hiển thị kết quả dựa trên `allowed`. HTTP 200 vẫn có thể là lượt bị từ chối. |
| `LichSuTab → filteredEvents` | [`LichSuTab.tsx` dòng 18](../src/pages/security/LichSuTab.tsx#L18) | Tìm lịch sử qua [accessApi.events](../src/api/access.ts#L95), sau đó lọc đối tượng, chiều và quyết định. |
| `QuetMatPage → chot` | [`QuetMatPage.tsx` dòng 522](../src/pages/QuetMatPage.tsx#L522) | Tại màn quét mặt, gửi `pendingId` và `allow` qua [quetMatApi.confirm](../src/api/quetMat.ts#L133). |
| `CuaTab → chot` | [`CuaTab.tsx` dòng 159](../src/pages/security/CuaTab.tsx#L159) | Tại màn hình cổng, xử lý thẻ chờ từ danh sách hoặc từ sự kiện `face.pending`. |

T08–T09 kiểm tra quét vào rồi quét vào lần nữa. T29 kiểm tra quét vào rồi ra. Xác nhận bằng `pendingId` thuộc luồng khuôn mặt.

**Lớp Java liên quan** — [GateController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/GateController.java#L25), [AccessSecurityController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/AccessSecurityController.java#L25), [FaceScanController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/FaceScanController.java#L32).

## Tuần 08 – Thử nghiệm cửa ESP32 và hiển thị cảnh báo

Màn hình `/security/cua`, `/security/canh-bao`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `CuaTab` | [`CuaTab.tsx` dòng 138](../src/pages/security/CuaTab.tsx#L138) | Sau xác thực, nhận `door.state` qua [kết nối WebSocket](../src/realtime/realtime.ts#L31), cập nhật cửa theo ID. Xem riêng lệnh mở thủ công ở [doorsApi.open](../src/api/doors.ts#L31). |
| `CanhBaoTab` | [`CanhBaoTab.tsx` dòng 42](../src/pages/security/CanhBaoTab.tsx#L42) | Theo dõi `canh-bao.moi`, `canh-bao.cap-nhat` và tải lại sau mất kết nối qua [alertsApi.list](../src/api/alerts.ts#L50). |

`ALLOWED` là quyết định cấp quyền. Để trình bày việc mở cửa, hãy đối chiếu thêm trạng thái thiết bị. Backend có nhánh điều khiển cửa qua MQTT hoặc mô phỏng, cùng tùy chọn HTTP trong `FaceScanService.moCuaEsp32`.

**Lớp Java liên quan** — [FaceScanService](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/service/FaceScanService.java#L55), [DoorService](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/service/DoorService.java#L45), [MqttDoorActuator](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/client/MqttDoorActuator.java#L39), [DoorController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/DoorController.java#L21), [AlertController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/AlertController.java#L22), [Esp32FaceSignalService](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/client/Esp32FaceSignalService.java#L30).

## Tuần 10 – Hóa đơn và công nợ của hai vai trò

Màn hình `/billing`, `/phi-cua-toi`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `BillingManagementPage → load` | [`BillingManagementPage.tsx` dòng 46](../src/pages/BillingManagementPage.tsx#L46) | Quản lý tải [invoicesApi.list](../src/api/invoices.ts#L131), đồng bộ bảng và chi tiết theo cùng ID hóa đơn. |
| `ResidentBillingPage` | [`ResidentBillingPage.tsx` dòng 62](../src/pages/ResidentBillingPage.tsx#L62) | Cư dân xem `totalDue` từ [phiCuaToiApi.danhSach](../src/api/phiCuaToi.ts#L146) và mở tab lịch sử để gọi `lichSu`. |

So sánh cùng kỳ và cùng căn hộ ở hai màn hình. T30 kiểm tra trường hợp cư dân xem hóa đơn của căn khác.

**Lớp Java liên quan** — [InvoiceController](../../backend/backend/billing-service/src/main/java/vn/edu/srp/billing/controller/InvoiceController.java#L15), [ResidentBillingController](../../backend/backend/billing-service/src/main/java/vn/edu/srp/billing/controller/ResidentBillingController.java#L22).

## Tuần 11 – Bảng điều khiển thu phí và kết quả thanh toán

Màn hình `/dashboard`, `/billing`, `/phi-cua-toi`, `/billing/return`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `napSoLieu` | [`dashboard.ts` dòng 89](../src/api/dashboard.ts#L89) | Cộng tổng hóa đơn theo trạng thái. Nếu có giao dịch thu một phần, cần so với khoản thực thu. |
| `DashboardPage` | [`DashboardPage.tsx` dòng 44](../src/pages/DashboardPage.tsx#L44) | Đưa số liệu tổng hợp vào [BieuDoThuPhi](../src/components/BieuDoThuPhi.tsx#L29). |
| `BillingManagementPage → recordManual` | [`BillingManagementPage.tsx` dòng 151](../src/pages/BillingManagementPage.tsx#L151) | Quản lý ghi nhận số tiền còn nợ qua [invoicesApi.recordManual](../src/api/invoices.ts#L187) rồi tải lại danh sách. |
| `ResidentBillingPage → traTien` | [`ResidentBillingPage.tsx` dòng 99](../src/pages/ResidentBillingPage.tsx#L99) | Cư dân chuyển đến `payUrl` do [phiCuaToiApi.traMoMo](../src/api/phiCuaToi.ts#L159) trả về. |
| `BillingReturnPage` | [`BillingReturnPage.tsx` dòng 34](../src/pages/BillingReturnPage.tsx#L34) | Dùng `orderId` gọi [invoicesApi.confirm](../src/api/invoices.ts#L226). Chỉ hiện thành công khi trạng thái là `SUCCEEDED`. |

Phần web hiển thị thông báo theo kết quả từ backend. T12 là phép thử xử lý IPN có chữ ký sai ở máy chủ.

**Lớp Java liên quan** — [InvoiceController](../../backend/backend/billing-service/src/main/java/vn/edu/srp/billing/controller/InvoiceController.java#L15), [PaymentController](../../backend/backend/billing-service/src/main/java/vn/edu/srp/billing/controller/PaymentController.java#L14), [ResidentBillingController](../../backend/backend/billing-service/src/main/java/vn/edu/srp/billing/controller/ResidentBillingController.java#L22), [MoMoPaymentController](../../backend/backend/billing-service/src/main/java/vn/edu/srp/billing/controller/MoMoPaymentController.java#L13).

## Tuần 12 – Giao diện trợ lý và đối chiếu theo vai trò

Màn hình `/resident/assistant` và cửa sổ chat trong `Layout`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `AgentChatPanel` | [`AgentChatPanel.tsx` dòng 25](../src/components/agent/AgentChatPanel.tsx#L25) | Chọn câu hỏi gợi ý theo `GOI_Y` của tài khoản. Quyền dữ liệu được kiểm tra phía máy chủ. |
| `AgentChatPanel → gui` | [`AgentChatPanel.tsx` dòng 53](../src/components/agent/AgentChatPanel.tsx#L53) | Gửi câu hỏi qua [agentApi.chatStream](../src/api/agent.ts#L71), hiển thị công cụ đang chạy, nội dung trả về, trích dẫn và thẻ hành động. |
| `ActionCardView → lam` | [`ActionCardView.tsx` dòng 14](../src/components/agent/ActionCardView.tsx#L14) | Khi người dùng chọn xác nhận hoặc hủy, gọi [agentApi.confirm hoặc cancel](../src/api/agent.ts#L93) rồi hiển thị kết quả. |

Có thể đối chiếu E22 và E24 bằng cách hỏi doanh thu với tài khoản bảo vệ và quản lý. Dùng A01 để phân biệt lúc tạo thẻ với lúc ghi lượt khách.

**Lớp Java liên quan** — [ChatController](../../backend/backend/agent-service/src/main/java/vn/edu/srp/agent/controller/ChatController.java#L17), [ToolCatalog](../../backend/backend/agent-service/src/main/java/vn/edu/srp/agent/tools/ToolCatalog.java#L22), [GatewayClient](../../backend/backend/agent-service/src/main/java/vn/edu/srp/agent/client/GatewayClient.java#L25), [ActionController](../../backend/backend/agent-service/src/main/java/vn/edu/srp/agent/controller/ActionController.java#L13), [ActionService](../../backend/backend/agent-service/src/main/java/vn/edu/srp/agent/service/ActionService.java#L20).

## Tuần 13 – Hoàn thiện màn hình vận hành trên web

Màn hình `/operations`, `/tong-quan`, `/security`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `Layout` | [`Layout.tsx` dòng 201](../src/components/Layout.tsx#L201) | Lọc menu theo quyền tài khoản. Xem thêm [RequireRole](../src/auth/RequireRole.tsx) khi truy cập bằng đường dẫn trực tiếp. |
| `ManagerOperationsPage → load` | [`ManagerOperationsPage.tsx` dòng 183](../src/pages/ManagerOperationsPage.tsx#L183) | Ban quản lý tải dữ liệu theo mục vận hành qua [managerApi](../src/api/manager.ts#L86), khách thăm và đặt chỗ. |
| `ResidentDashboardPage` | [`ResidentDashboardPage.tsx` dòng 228](../src/pages/ResidentDashboardPage.tsx#L228) | Cư dân xem thông tin căn, phí, thông báo và yêu cầu từ [napSoLieuCuDan](../src/api/bangDieuKhienCuDan.ts#L91). |
| `SecurityLayout` | [`SecurityLayout.tsx` dòng 32](../src/pages/security/SecurityLayout.tsx#L32) | Màn hình bảo vệ lấy trạng thái ca trực từ [useTrongCa](../src/auth/useTrongCa.ts#L24) rồi chuyển cho các tab. |

Đối chiếu ba tài khoản bằng cùng một lượt khách. Mỗi vai trò có nhiệm vụ và tập thao tác khác nhau trên cùng dữ liệu.

**Lớp Java liên quan** — [ResidentPortalController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ResidentPortalController.java#L27), [VisitorController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/VisitorController.java#L34), [AccessSecurityController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/AccessSecurityController.java#L25), [TrongCaController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/TrongCaController.java#L17).

## Tuần 14 – Đăng nhập và bốn vai trò trên Expo

Thư mục `mobile/src`

| Component và vị trí xử lý | Tệp và dòng ghi chú | Nội dung cần giải thích |
| --- | --- | --- |
| `LoginScreen → submit` | [`login.tsx` dòng 28](../mobile/src/app/login.tsx#L28) | Đọc dữ liệu đăng nhập và hiển thị lỗi. [RootNavigator](../mobile/src/app/_layout.tsx#L21) chuyển nhóm màn hình khi có phiên. |
| `AuthProvider → login` | [`AuthProvider.tsx` dòng 34](../mobile/src/auth/AuthProvider.tsx#L34) | Gọi [authApi.login](../mobile/src/api/auth.ts#L83) và `authApi.me` trên mobile để nạp danh tính, vai trò và quyền. |
| `TongQuanScreen` | [`index.tsx` dòng 20](../mobile/src/app/%28app%29/%28tabs%29/index.tsx#L20) | Tab tổng quan kiểm tra vai trò cư dân rồi dùng [staffLanding](../mobile/src/auth/nav.ts#L97) cho các tài khoản nhân viên. |
| `ChucNangScreen` | [`dich-vu.tsx` dòng 12](../mobile/src/app/%28app%29/%28tabs%29/dich-vu.tsx#L12) | Lọc menu chức năng qua [visibleNav](../mobile/src/auth/nav.ts#L90) và hiển thị số việc cần xử lý. |
| `AdminDashboardScreen → load` | [`admin.tsx` dòng 72](../mobile/src/app/%28app%29/admin.tsx#L72) | `ADMIN` tổng hợp tài khoản, cư dân, căn hộ và thu phí từ bốn API. |
| `DashboardPage → tai` | [`dashboard.tsx` dòng 35](../mobile/src/app/%28app%29/dashboard.tsx#L35) | `MANAGER` nạp thông tin vận hành qua [napSoLieu](../mobile/src/api/dashboard.ts#L23). |
| `TongQuanAnNinh → load` | [`index.tsx` dòng 19](../mobile/src/app/%28app%29/security/index.tsx#L19) | `SECURITY` xem thống kê ra vào, sự cố và bưu kiện chờ nhận. |
| `TongQuanScreen` | [`TongQuanCuDan.tsx` dòng 215](../mobile/src/features/tong-quan/TongQuanCuDan.tsx#L215) | `RESIDENT` dùng [napSoLieuCuDan](../mobile/src/api/bangDieuKhienCuDan.ts#L88). Hàm được nhập vào tab tổng quan với tên `TongQuanCuDan`. |

Có hai hàm cùng tên `TongQuanScreen`. Tệp `(tabs)/index.tsx` chọn màn hình theo vai trò. Tệp `features/tong-quan/TongQuanCuDan.tsx` hiển thị dữ liệu riêng của cư dân.

**Lớp Java liên quan** — [AuthController](../../backend/backend/identity-service/src/main/java/vn/edu/srp/identity/controller/AuthController.java#L30), [UserController](../../backend/backend/identity-service/src/main/java/vn/edu/srp/identity/controller/UserController.java#L38), [ResidentController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ResidentController.java#L46), [ApartmentController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ApartmentController.java#L36), [InvoiceController](../../backend/backend/billing-service/src/main/java/vn/edu/srp/billing/controller/InvoiceController.java#L15), [AccessSecurityController](../../backend/backend/access-service/src/main/java/vn/edu/srp/access/controller/AccessSecurityController.java#L25), [ParcelController](../../backend/backend/residence-service/src/main/java/vn/edu/srp/residence/controller/ParcelController.java#L29).

## Nhiệm vụ chung của cả nhóm

| Tuần | Phần việc và nơi đối chiếu |
| --- | --- |
| 01 | Phạm vi và bốn vai trò ở Chương 1, sơ đồ use case ở mục 3.1.1. Xem [bảng quyền web](../src/auth/permissions.ts#L11) để minh họa quyền trên màn hình. |
| 09 | Kiểm tra camera, kết quả ra vào, WebSocket và cảnh báo tại tuần 06–08. Luồng sự cố và SOS có [SuCoTab](../src/pages/security/SuCoTab.tsx#L10), [ResidentSosPanel](../src/components/emergency/ResidentSosPanel.tsx#L15) và [EmergencyPage](../src/pages/EmergencyPage.tsx#L6). |
| 15 | Đối chiếu web và mobile qua các màn hình trên, xem [kết quả kiểm tra mobile](../mobile/docs/deployed-backend-20261130.md) và các ca ở mục 4.3 của báo cáo. |
| 16 | Báo cáo, phụ lục, hướng dẫn và kịch bản bảo vệ là tài liệu chung. Có thể dùng ba luồng đầu bảng để tập trình bày. |
