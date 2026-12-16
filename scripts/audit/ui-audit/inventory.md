# Kiểm kê bề mặt ứng dụng — `01_Modular_Prototype` (`iLD Together`)

## 1. Thông tin kỹ thuật & Kiến trúc dữ liệu
- **Nguồn ứng dụng:** `ild-code/01_Modular_Prototype/` (build ra `index.demo.html` và `index.html` qua `build.py`).
- **Tech stack:** HTML5 + CSS thuần (13 file stylesheet trong `src/styles/`) + Vanilla JavaScript ES6 IIFE/module ghép nối (19 file script trong `src/scripts/`), không dùng React/Vue/framework SPA cho shell chính; riêng `editor/` nhúng `vue-fabric-editor` qua `<iframe>` và `cards/` chứa 4 file thiệp HTML tĩnh/tương tác.
- **Routing:** Client-side hash router (`10_router.js`: `#route` hoặc `#route/param`). Không tách bundle theo route hay thiết bị; toàn bộ shell, PC navigation và mobile navigation render trong `#device > #app`.
- **Nguồn dữ liệu & Backend:**
  - **Dữ liệu chính (100% client-side mock + `localStorage`):** `06_mock_data.js` (`makeSeed()`, lưu khóa `ild-together-demo-data`, `ild-together-demo-session`, `ild-together-demo-prefs`, `ild-together-demo-draft`).
  - **API tùy chọn (có fallback local khi không có backend):**
    - `ENV.cremaApiBase = '/api/crema'` (`POST /chat`, `GET /health`, `GET /backlog`, `POST /ingest`) — khi chạy static server local trả 404/501 và tự fallback sang `classifyCrema()` local (`15_view_crema.js`).
    - `ENV.portalAuthBase = '/api/portal-auth'` (`POST /session`, `DELETE /session`) — khi chạy static server trả 501/404 và bỏ qua âm thầm.
  - **Hệ quả kiểm thử biên:** Không có API thực cho danh sách phiếu/tin/ứng viên/thiệp, nên không kiểm tra được loading spinner mạng thật hoặc lỗi HTTP trên các danh sách chính (`[Chưa kiểm tra - dữ liệu tĩnh client-side]`); riêng Crema AI (`chatbot` & `crema-admin`) có lời gọi `fetch` nên có thể quan sát fallback offline/404/501.
- **Tài khoản & Vai trò (4 tài khoản demo trên màn Đăng nhập):**
  - `ILD-001` — Anh A (`ENGINEER` / Kỹ sư nhà máy)
  - `ILD-002` — Chị B (`HR_HANDLER` / Chuyên viên Nhân sự)
  - `ILD-003` — Chị C (`HR_MANAGER` / Quản lý Nhân sự — có gần như toàn bộ quyền: duyệt tin, duyệt thiệp, quản lý tuyển dụng, quản trị Crema, xem phiếu ẩn danh)
  - `ILD-004` — Anh D (`GENERAL_DIRECTOR` / Ban Giám đốc)
  - *(Trong seed có thêm `DEPT_MANAGER`, `DIGITAL_ADMIN`, `SUPER_ADMIN` nhưng không nằm trong danh sách đăng nhập demo `#login-username`.)*

---

## 2. Danh mục 100% Route (Tổng: 35 route + màn Login/Standby)

### A. Màn hình cổng (Pre-auth / System Overlay)
1. **Login** (`renderLogin` khi `!currentUser()`) — Form `#login-form` chọn vai trò, mật khẩu, link `#forgot`, `#privacy`.
2. **Standby / Rest Lock** (`renderStandby` khi `state.standby = true`) — Màn khóa nghỉ ngơi.

### B. 6 Module chính (`MAIN_ROUTES`)
| STT | Route | Tên hiển thị | File chính | Ghi chú phân quyền & Tab nội bộ |
|---|---|---|---|---|
| 1 | `#home` | Tổng quan | `11_view_home.js` | Khác nhau lớn theo role: Engineer (`Phiếu của tôi`, `Tin nội bộ`, `Gắn kết` + Overview dashboard), HR Handler/Manager/Director (KPI, queue phiếu, biểu đồ tròn tuyển dụng, duyệt tin/thiệp, lịch sinh nhật). |
| 2 | `#tickets` | Phiếu liên hệ | `12_view_tickets.js` | Segment chuyển `#tickets` ↔ `#hr` (`Dịch vụ Nhân sự`). Gồm 4 KPI (với HR), 6 chip trạng thái, lọc loại/ưu tiên/của tôi, sắp xếp, bảng/card danh sách phiếu. |
| 3 | `#recruitment` | Tuyển dụng | `14_view_recruitment.js` | Engineer: Tab `Hồ sơ của tôi` / `Vị trí đang mở`; HR/Recruiter: Danh sách vị trí + thanh pipeline nhỏ trên card + filter trạng thái vị trí. |
| 4 | `#chatbot` | Crema AI | `15_view_crema.js` | Split layout (sidebar lịch sử hội thoại + khung chat chính), gợi ý câu hỏi, popover đính kèm ảnh/chụp/mẫu, nút mic giọng nói, trích dẫn tài liệu inline drawer. |
| 5 | `#news` | Bản tin | `13_view_news.js` | Banner khẩn, filter loại tin (4 pill), lọc phòng ban (`select`), chế độ `Tất cả` / `Chờ duyệt` (với `newsApprover`), toggle kho lưu trữ. |
| 6 | `#recognition` | Gắn kết | `16_view_social.js` | 4 tab (`Tường tri ân`, `Chờ duyệt`, `Của tôi`, `Lọ tri ân`), dropdown `Gửi thiệp`, nút `Báo cáo` / `Xuất CSV`. |

### C. 29 Pseudo-Route (`PSEUDO_ROUTES`)
| Nhóm cha | Route | Mô tả bề mặt | File |
|---|---|---|---|
| `home` | `#more` | Trang "Cá nhân / Tiện ích" (điểm vào từ tab cuối mobile Tabbar) | `17_view_settings.js` |
| `home` | `#plant-telemetry` | Giám sát Phân xưởng & Kỷ lục An toàn | `11_view_home.js` |
| `home` | `#privacy` | Chính sách quyền riêng tư | `17_view_settings.js` |
| `home` | `#forgot` | Hỗ trợ đăng nhập IT | `17_view_settings.js` |
| `tickets` | `#hr` | Danh mục Dịch vụ Nhân sự (6 thẻ dịch vụ) | `12_view_tickets.js` |
| `tickets` | `#ticket-new` | Biểu mẫu gửi phiếu liên hệ (đa trường động theo loại dịch vụ + đính kèm tệp) | `12_view_tickets.js` |
| `tickets` | `#ticket/:id` | Chi tiết sự vụ liên hệ (Stepper, SLA, phân công, điều phối phòng ban, ghi chú nội bộ, phản hồi, đánh giá CSAT) | `12_view_tickets.js` |
| `tickets` | `#ticket-lookup` | Tra cứu phiếu sự vụ theo mã (ẩn danh) | `12_view_tickets.js` |
| `tickets` | `#scan` | Quét mã QR (camera + nhập mã thủ công) | `12_view_tickets.js` |
| `tickets` | `#sla-report` | Báo cáo hiệu suất SLA (thống kê + biểu đồ/bảng phiếu quá hạn) | `12_view_tickets.js` |
| `recruitment` | `#job-new` | Đăng thông báo tuyển dụng mới | `14_view_recruitment.js` |
| `recruitment` | `#job-detail/:idx` | Quản lý vị trí tuyển dụng (pipeline 6 bước, lọc, chọn hàng loạt bulk action, bảng ứng viên, chuyển tab chi tiết) | `14_view_recruitment.js` |
| `recruitment` | `#application-new` | Nộp hồ sơ tuyển dụng / giới thiệu ứng viên | `14_view_recruitment.js` |
| `recruitment` | `#application/:id` | Chi tiết hồ sơ ứng viên + cập nhật trạng thái/phỏng vấn | `14_view_recruitment.js` |
| `news` | `#news-compose` (`/:id`) | Soạn / chỉnh sửa bản tin | `13_view_news.js` |
| `news` | `#news-article/:id` | Chi tiết bản tin + reaction + xác nhận đã đọc + duyệt/từ chối | `13_view_news.js` |
| `chatbot` | `#library` | Thư viện quy chế (3 tab lọc hiệu lực, tìm kiếm, thẻ văn bản) | `15_view_crema.js` |
| `chatbot` | `#doc/:id` | Văn bản quy định nội bộ (chi tiết điều khoản, tải PDF) | `15_view_crema.js` |
| `chatbot` | `#crema-admin` | Quản trị Tri thức & Nạp tài liệu Crema AI (Ingest form + FAQ backlog) | `15_view_crema.js` |
| `recognition` | `#birthday` | Lịch sinh nhật đồng nghiệp (lịch tháng + danh sách chúc mừng) | `16_view_social.js` |
| `recognition` | `#birthday-new` | Gửi lời chúc sinh nhật (nhúng studio thiết kế thiệp) | `16_view_social.js` |
| `recognition` | `#birthday-secret` | Chúc mừng sinh nhật bí mật (nhúng studio thiết kế thiệp) | `16_view_social.js` |
| `recognition` | `#wish/:id` | Chi tiết lời chúc sinh nhật | `16_view_social.js` |
| `recognition` | `#card-new` | Tạo thiệp cảm ơn (nhúng `vue-fabric-editor` iframe / vẽ tay / mẫu có sẵn) | `16_view_social.js` |
| `recognition` | `#recognition-report` | Báo cáo Ghi nhận (thống kê theo giá trị, cá nhân, bảng chi tiết) | `16_view_social.js` |
| `settings` | `#settings` (`/:tab`) | Cài đặt hệ thống (6 tab: Giao diện/Hiển thị, Tài khoản & Bảo mật, Quyền riêng tư, Âm thanh & Thông báo, RBAC, Dữ liệu trên máy, Giới thiệu) | `17_view_settings.js` |
| `settings` | `#account` | Hồ sơ tài khoản | `17_view_settings.js` |
| `settings` | `#password` | Đổi mật khẩu | `17_view_settings.js` |
| `settings` | `#provision-new` | Cấp tài khoản mới (chỉ `SUPER_ADMIN`? kiểm tra render) | `17_view_settings.js` |

---

## 3. Kiểm kê Overlay, Menu, Form & Trạng thái biên

- **Shell Navigation:**
  - `#topnav` (`09_shell.js`): Bị `display: none` ở `<= 768px` (`12_mobile_navigation.css`). Chứa Brand, Context pill, 6 link điều hướng, nút Khóa màn hình, Search (`Ctrl K`/`⌘ K`), Chuông thông báo, Profile menu.
  - `nav.tabbar` (`09_shell.js`): 5 mục cố định ở đáy trên mobile (`Phiếu`, `Bản tin`, `Tổng quan`, `Crema AI`, `Cá nhân`).
  - `#scroll-top-btn`: Nút nổi cuộn lên đầu trang khi `scrollTop > 180`.
- **Modals (`setModal` / `confirmDialog` trong `#modal-root`):**
  1. `openSearch()` (`17_view_settings.js`): Modal tìm kiếm toàn cục (`Ctrl K`). *(Cần kiểm tra cách mở trên mobile khi `#topnav` bị ẩn!)*
  2. `openPassword()` (`17_view_settings.js`): Modal đổi mật khẩu.
  3. `openAccount()` (`17_view_settings.js`): Modal thông tin tài khoản.
  4. `confirmDialog()` (`08_ui_core.js` / `18_events.js`): Xác nhận xóa hội thoại Crema AI, kích hoạt chế độ thiết bị dùng chung (kiosk).
  5. `openDocumentArchive()` (`15_view_crema.js`): Modal kho văn bản hết hiệu lực.
  6. `openRecruitChangeStatusModal`, `openRecruitRequestInfoModal`, `openRecruitRejectModal` (`14_view_recruitment.js`): Modal chuyển trạng thái/yêu cầu bổ sung/từ chối ứng viên (và `applicationTitle` nếu gọi).
  7. `setModal(img.name)` (`18_events.js`): Modal phóng to ảnh đính kèm trong chat Crema AI.
  8. `setModal(S.birthday.wishDetail)` (`16_view_social.js`): Modal chi tiết lời chúc (legacy nếu gọi).
- **Popovers / Dropdowns / Drawers / Tooltips:**
  - `notificationPopover`: Chuông thông báo trong `#topnav` (bị ẩn trên mobile vì `#topnav` `display:none`!).
  - `profileTrayHtml`: Menu hồ sơ trong `#topnav`.
  - `dragTrayHtml`: Khay kéo thả tệp trong `#topnav`.
  - `renderSendCardDropdown()` (`16_view_social.js`): Dropdown nút `Gửi thiệp` trên `recognition` & `birthday`.
  - `renderCremaAttachPopover()` (`15_view_crema.js`): Popover đính kèm ảnh/chụp ảnh/ảnh mẫu trong Crema AI.
  - `toggle-crema-conv-menu`: Menu 3 chấm trên từng hội thoại Crema AI (đổi tên / xóa).
  - `toggle-job-switcher`: Dropdown chuyển nhanh vị trí tuyển dụng ở `job-detail`.
  - `crema-sidebar` (`15_view_crema.js`): Sidebar lịch sử hội thoại Crema (thu gọn/mở rộng ở `<= 1024px`).
  - `citation-inline-drawer` (`15_view_crema.js`): Drawer inline chi tiết trích dẫn văn bản.
  - `showRecruitmentPieTooltip` (`11_view_home.js`): Tooltip biểu đồ tròn tuyển dụng (hover/focus).
- **Forms (13+ form chính):**
  `#login-form`, `#ticket-form`, `#lookup-form`, `#qr-form`, `#new-job-form`, `#application-form`, `#bulk-recruit-form`, `#news-compose`, `#crema-form`, `#crema-ingest-form`, `#card-form`, `#birthday-form`, `#birthday-secret-form`, `#password-form`, `#provision-form`, form phản hồi/ghi chú nội bộ trong `#ticket/:id`, form trong modal tuyển dụng.
- **Trạng thái biên có sẵn trong code:**
  - Empty states: helper `empty()`, danh sách phiếu rỗng/0 kết quả lọc, bản tin rỗng/0 kết quả, tuyển dụng rỗng, ghi chú nội bộ rỗng, thông báo rỗng.
  - Dark mode (`data-night="true"`), Concept (`espresso` vs `herbal`), Reduced Motion (`prefers-reduced-motion` / `motion: reduce`), `density` (`compact` / `comfortable`), `fontScale`.
