# iLD Together — Bản đồ Kiến thức Kiến trúc `01_Modular_Prototype`

> **Mục đích:** Giúp lập trình viên và AI Agent nắm chính xác cấu trúc mã nguồn đã module hóa tại `ild-code/01_Modular_Prototype/` và biết ngay **cần sửa ở file nào / hàm nào**.

---

## 1. Tổng quan nhanh

| Hạng mục | Chi tiết |
|---|---|
| Kiến trúc | SPA mô-đun hóa (8 CSS + 19 JS thuần, không framework), biên dịch qua `build.py` thành `index.demo.html` chạy độc lập |
| Điểm vào chính | `ild-code/01_Modular_Prototype/src/template.html` → build ra `ild-code/01_Modular_Prototype/index.demo.html` và đồng bộ ra `ild-code/index.demo.html` |
| Trình thiết kế đồ họa | `ild-code/01_Modular_Prototype/editor/` (vue-fabric-editor nhúng qua `iframe`, giao tiếp bằng `postMessage`) |
| Ngày nghiệp vụ cố định | `ENV.businessDate = '2026-11-02'` (`ENV.version = 4`, `ENV.closureLimitDays = 3`) |
| Lưu trữ cục bộ | `sessionStorage`: `ild-together-demo-session` (phiên độc lập từng tab); `localStorage`: `ild-together-demo-data`, `ild-together-demo-prefs`, `ild-together-demo-draft` |
| Quy chuẩn thiết kế | Xem [DESIGN.md](file:///c:/Users/PC/Desktop/icpc%20200/ild-code/DESIGN.md) (10 điều cấm & 4 mốc màn hình `1280px / 1024px / 768px / 390px`) |

---

## 2. Cấu trúc 8 Stylesheet & 19 Module Script

### 2.1. Stylesheets (`src/styles/`)
- `01_variables.css`: Token màu (`espresso` Đen-Trắng, `herbal` Xanh lá-Trắng, `data-night="true"` chế độ tối, Crema amber, badge trạng thái).
- `02_base.css`: Typography (`Be Vietnam Pro`), reset, buttons, badges, custom slim scrollbar.
- `03_components.css`: Cards, modals (`confirmDialog`), toasts, forms, tables.
- `04_layout.css`: Khung `.shell`, `.page`, `.load-line`, `.airlock-overlay`, `.footer`, `.popover`.
- `05_login.css`: Màn hình đăng nhập chia cột + thẻ chọn 4 vai trò + hero trang chủ.
- `06_features.css`: Stepper 5 bước, Context Rail 2 cột chi tiết phiếu, thẻ dịch vụ HR.
- `07_enhancements.css`: `morph-header`, Dashboard Bento 12 cột, News magazine layout, Jobin Recruitment (List/Card/Kanban), Crema workspace, Rest Lock curtain, iLD Studio.
- `08_responsive.css`: Media queries đồng bộ cho `<= 1200px`, `<= 1024px`, `<= 768px` (Tablet dọc & Mobile shell), `<= 390px` (Smartphone BYOD).

### 2.2. Scripts (`src/scripts/`)
1. `01_config.js`: `ENV`, khóa `STORAGE`, cờ `DEMO_LOCK`.
2. `02_strings.js`: Toàn bộ từ điển tiếng Việt `STRINGS` (alias `S`), danh sách 26 nhân sự `S.people`, dữ liệu mẫu `ticketSeed`, `newsSeed`, `documents`, `faqSeed`, `jobs`.
3. `03_routes.js`: `MAIN_ROUTES` (`home`, `tickets`, `recruitment`, `chatbot`, `news`, `recognition`), `PSEUDO_ROUTES`, `ROUTE_PARENTS`, `ROUTE_TITLES`.
4. `04_icons.js`: Bộ icon SVG thuần (`ICONS`, `NAV_ICONS`).
5. `05_utils.js`: `clone`, `esc`, `fmt`, `icon`, `btn`, `ibtn`, `empty`, `wordmark`, `dateObj`, `workDays`, `calendarDays`, `normalize`, `RECRUIT_STATUSES`, `getRecruitStatus`.
6. `06_mock_data.js`: `makeSeed()`, `migrateData()`, đọc/ghi `localStorage`/`sessionStorage`, biến toàn cục `db` và `state`, cùng repository CRUD cho `cremaConversations` và `cremaMessages`.
7. `07_permissions.js`: Ma trận phân quyền (`confidential`, `hrStaff`, `recruiter`, `moderator`, `newsWriter`, `newsApprover`, `isLeadOrHead`), phạm vi đọc/xử lý (`canReadTicket`, `canProcessTicket`, `canAssignTicket`, `canMutateTicket`, `canApproveNews`, `canReadNews`, `canReadCard`, `canConfirmTrial`), logic SLA (`ticketSla`, `ticketClosureWindow`, `autoCloseExpiredTickets`, `sortTickets`).
8. `08_ui_core.js`: `searchData` (`Ctrl+K`), `toast`, `notify`, `playSound`, `showLoadLine`, `confirmDialog`, `setModal`/`closeModal`, `docStatus`, `backRow`.
9. `09_shell.js`: `renderLogin` (4 thẻ vai trò), `renderTopnav` (`morph-header` + khay kéo thả tệp + menu hồ sơ + chuông thông báo), `fitTopnav`, `tabbarMarkup`, `renderShell`, `brewMarkup`.
10. `10_router.js`: `parseRoute`, `go`, `goBack`, `PREFS_DEFAULTS`, `renderPage` (map `renderers` điều phối tất cả route).
11. `11_view_home.js`: `DASHBOARD_CONFIGS` cho 8 vai trò (`wMyTickets`, `wShortcuts`, `wPriorityQueue`, `wProbationVerify`, `wRecruitFunnel`, `wKpiManager`, `wConfidentialMini`, `wKpiDirector`, `wEmergencySign`…) và trang giám sát `renderPlantTelemetryPage`.
12. `12_view_tickets.js`: Danh sách phiếu, bộ lọc 6 giai đoạn, chi tiết phiếu 2 cột, `ticketStepperMarkup`, điều phối liên phòng ban (`renderAssignDeptInline`), ghi chú nội bộ, đánh giá CSAT, `renderHR`, `renderTicketLookupPage`, `renderScannerPage`, `renderSlaReportPage`, `reportMetrics`, `exportSla`.
13. `13_view_news.js`: `renderNews` (phân loại thể loại + Kho lưu trữ + Chờ duyệt), `renderNewsComposePage`, `submitNews`, `renderNewsDetailPage`, `approveNews`, `submitRejectNews`, phản ứng cảm xúc, `weekBirthdays`.
14. `14_view_recruitment.js`: Giao diện Nhân viên & Quản lý kiểu Jobin (`renderRecruitment`, `renderJobDetailPage` với List/Card/Kanban, xử lý hàng loạt `submitBulkRecruit`), `renderJobFormPage`, `renderApplicationFormPage`, `renderApplicationDetailPage`, `advanceCandidateStatus`, `confirmTrial`.
15. `15_view_crema.js`: Không gian Crema AI (Sidebar hội thoại + Hero/Chat canvas), `classifyCrema`, `askCrema`, đính kèm ảnh qua Canvas (`handleCremaFiles`), giọng nói (`startCremaSpeech`), `renderLibraryPage`, `renderDocDetailPage`, `makeTextPdf`.
16. `16_view_social.js`: `renderBirthday`, `renderBirthdayWishPage`, `renderBirthdaySecretPage`, `renderWishDetailPage`, `renderRecognition`, `renderCardFormPage`, `thankCard` (hiệu ứng phủ sương), `jarMarkup`, `renderRecognitionReportPage`, `exportRecognitionCsv`.
17. `17_view_settings.js`: Đối tượng `Settings`, `authenticate`/`completeLogin`, `startLogout`/`finishLogout`, `openSearch`, `makeQR`/`qrSvg`, `renderSettingsPage` (8–9 nhóm cài đặt), `renderAccountPage`, `renderPasswordPage`, `renderHelpPage`, `renderPrivacyPage`, `renderForgotPage`, `renderMorePage`.
18. `18_events.js`: `triggerRestLock`/`unlockRestLock`, `startCamera`, `handleClick` (`switch(action)`), listeners toàn cục (`submit`, `input`, `change`, `keydown`, `paste`, `dragenter/drop`, `pointer*`, `hashchange`).
19. `19_boot.js`: `runLogicTests` (**15 bài kiểm tra nghiệp vụ**), `renderTestResults`, `boot()`, đồng bộ `storage` giữa các tab.

---

## 3. Lệnh Build & Kiểm thử chuẩn

Chạy từ thư mục gốc `c:\Users\PC\Desktop\icpc 200`:
- **Đóng gói HTML chạy độc lập:** `python ild-code/01_Modular_Prototype/build.py`
- **Chạy 15 bài kiểm tra logic:** `node tools/verify_prototype.js`
- **Kiểm tra từ ngữ cấm (`AGENTS.md`):** `python tools/audit_forbidden_terms.py`
- **Kiểm tra khả năng truy cập route:** `python tools/audit_routes_reachability.py`

*(Lưu ý: Mỗi khi đổi cấu trúc `makeSeed` trong `06_mock_data.js`, cần xóa khóa `ild-together-demo-data` trong `localStorage` hoặc bấm nút **Đặt lại toàn bộ dữ liệu mẫu ban đầu** trong Cài đặt > Dữ liệu demo để nạp seed mới.)*
