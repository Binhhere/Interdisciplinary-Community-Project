# DECISIONS — iLD Together (Cập nhật chuẩn `01_Modular_Prototype`)

Tài liệu ghi nhận các quyết định thiết kế, nghiệp vụ và phạm vi mô phỏng của **Nguyên mẫu web tương tác (`01_Modular_Prototype`)**. Dữ liệu demo lưu cục bộ trong trình duyệt (`localStorage` / `sessionStorage`), ngày nghiệp vụ cố định `02/11/2026` (`2026-11-02`), không có backend.

---

## 1. Giao diện, Màu sắc & Đa màn hình
1. **Hai bảng màu thương hiệu trong Cài đặt (`Settings > 1. Giao diện`):**
   - `Đen - Trắng` (`espresso` mặc định: `--primary: #18181B`, `--deep: #0F172A`, nền `--page: #EEF2F6`).
   - `Xanh lá - Trắng` (`herbal`: `--primary: #059669`, `--deep: #064E3B`, nền `--page: #F8FAFC`).
   - Kết hợp 3 chế độ ánh sáng (`Sáng / Tối / Hệ thống`, chế độ tối `data-night="true"` dùng `--page: #0B1620`, `--surface: #12222F`, `--primary: #5AB0EA`).
2. **Đỏ thương hiệu (`#C8102E` / `#E30613`)** chỉ dùng cho điểm nhấn của Logo SVG iLD; đỏ trạng thái/lỗi/quá hạn dùng `--danger: #C62828`. Vàng/hổ phách chỉ làm nền huy hiệu kèm chữ tối tương phản cao.
3. **Khung điều hướng hợp nhất:** Bỏ thanh bên trái cố định; trên máy tính dùng thanh điều hướng đỉnh đầu trang (`morph-header`) tự thu gọn khi cuộn; trên di động/tablet dọc (`<= 768px`) chuyển sang `Bottom Tabbar` 5 mục ở đáy màn hình. Quy chuẩn chi tiết 4 mốc (`1280px`, `1024px`, `768px`, `390px`) được ghi nhận chính thức tại [DESIGN.md](file:///c:/Users/PC/Desktop/icpc%20200/ild-code/DESIGN.md).
4. **Chế độ Nghỉ ngơi màn hình (`Desktop Rest Lock`):** Tự khóa sau 5 phút không thao tác trên máy tính hoặc khi bấm nút Ổ khóa trên thanh điều hướng. Buổi sáng (`< 12:00`) hiển thị `version-white.png` trên nền trắng `#FFFFFF`; buổi chiều/tối (`>= 12:00`) hiển thị `version-yellow.png` trên nền `#F8F4EB`; màn hình dọc hiển thị tranh `ild.png`. Nhấp chuột hoặc nhấn phím để kéo rèm mở lại giao diện đang làm dở.
5. **Logo & Tài sản:** Logo `wordmark()` vẽ bằng SVG thuần, tự thích ứng sáng/tối. Chế độ xem trước di động mô phỏng khung `402×864px` ngay trên trình duyệt.

## 2. Đăng nhập Demo & Phân quyền
6. **Màn hình Đăng nhập chọn nhanh 4 vai trò trọng tâm:** Để phục vụ demo trực quan và đối chiếu song song trên nhiều tab trình duyệt, màn hình đăng nhập dùng bộ thẻ chọn nhanh 4 tài khoản chính (`Nguyễn Văn An` — Kỹ sư nhà máy, `Trần Thị Mai Phương` — Xử lý Nhân sự & Tuyển dụng, `Lê Thị Yến` — Quản lý HR & Bảo mật, `Đặng Quốc Dũng` — Ban Giám đốc) lưu phiên độc lập theo tab qua `sessionStorage` (`ild-together-demo-session`). Các luồng mật khẩu mặc định (`mustChange`) và tài khoản phụ (`ILD-005`..`ILD-008`) vẫn được giữ ở tầng dữ liệu & kiểm thử logic.
7. **Số liệu KPI tổng quan trên Dashboard:** Các thẻ chỉ số quản trị tổng hợp trên Dashboard của Quản lý HR và Tổng Giám đốc được cố định số liệu đẹp để trình diễn; số liệu chi tiết động được tính trực tiếp tại các trang báo cáo chuyên sâu (`#sla-report`, `#recognition-report`, `#recruitment`).

## 3. Phiếu HR & Quy trình Xử lý
8. **Mã tra cứu `HR-####`:** Dữ liệu mẫu gồm `HR-0401`–`HR-0409`, phiếu tạo mới tăng liên tiếp `HR-0410`…; tra cứu mã & quét QR kiểm tra định dạng `^HR-\d{4}$`.
9. **3 loại phiếu & giới hạn tệp:** Phân tách `Yêu cầu` (gồm Lương/Công/Chế độ, Bảo hiểm, Giấy tờ, Liên phòng ban; có mức ưu tiên *Bình thường / Ưu tiên* chỉ hiển thị cho nội bộ HR), `Khiếu nại`, và `Báo cáo` (ẩn danh, chọn nơi nhận *Hộp thư chung HR* hoặc *Riêng Trưởng phòng HR*). Đính kèm tối đa 3 tệp ảnh/PDF, mỗi tệp tối đa `1,5 MB`. Không có quy trình xin nghỉ phép vì nhà máy dùng hệ thống chấm công riêng.
10. **Điều phối liên phòng ban & Ghi chú nội bộ:** HR tiếp nhận phân loại (`Triage`), có thể gán Đơn vị chủ trì & Đơn vị phối hợp (`HR`, `ADMIN`, `FINANCE`, `TECHNICAL`, `HSE`, `PRODUCTION`); phòng ban liên quan có nút xác nhận tiếp nhận. Ghi chú nội bộ HR nằm ở tab riêng, ẩn hoàn toàn với người gửi.
11. **SLA 2 tầng & Cửa sổ CSAT 3 ngày:**
    - SLA chuẩn **7 ngày làm việc** (loại trừ thứ Bảy, Chủ nhật; đóng băng khi chuyển trạng thái `waiting` chờ bổ sung).
    - Trần cứng **15 ngày lịch** vẫn chạy liên tục kể cả khi đang đóng băng.
    - Khi HR hoàn tất và đề nghị nghiệm thu (`pendingClosure = true`), phiếu giữ trạng thái chờ đánh giá CSAT trong **3 ngày**; người gửi chấm 1–5 sao sẽ chuyển `done` và khóa vĩnh viễn, hoặc quá 3 ngày hệ thống tự động đóng & khóa (`autoClosed = true`).
12. **Bảo mật phiếu ẩn danh:** Phiếu ẩn danh mặc định giao cho `yen.lt` (`HR_MANAGER`), chỉ `HR_MANAGER` và `GENERAL_DIRECTOR` xem được ở mọi bề mặt; `HR_HANDLER` và `DEPT_MANAGER` không thấy ngay cả khi tra bằng mã. Người gửi ẩn danh xem lại bằng mã `HR-####`.

## 4. Bản tin & Quản trị Nội dung
13. **Quy trình đăng & duyệt 2 bước:** Bài viết mới soạn luôn khởi tạo ở trạng thái `pending` (Chờ duyệt) và thông báo cho cấp phê duyệt. Tác giả không được tự duyệt bài của mình; tin khẩn (`emergency`) chỉ `GENERAL_DIRECTOR` ký duyệt; tin thường do `HR_MANAGER` / `GENERAL_DIRECTOR` (hoặc `DEPT_MANAGER` theo khối) duyệt hoặc từ chối kèm lý do ngay trên trang (không bật popup).
14. **Hiệu lực & Lưu trữ:** Bài hết hạn (`expires < businessDate`) tự động chuyển sang chế độ Lưu trữ (Archive), không xóa thủ công.
15. **Tương tác cảm xúc:** Giữ bộ **6 biểu tượng cảm xúc emoji + nút `Đồng lòng`** kèm số đếm nền minh họa sinh động trên trang chi tiết bài viết, cùng thanh tiến độ đọc và nút xác nhận *Đã đọc* theo tài khoản.

## 5. Tuyển dụng Nội bộ
16. **Quản lý theo vị trí & Pipeline đa chế độ:** Giao diện quản lý theo từng vị trí tuyển dụng (kiểu Jobin), hỗ trợ 3 chế độ xem (`Bảng / Thẻ / Kanban`), chuyển bước tuần tự (`Tiếp nhận → Thẩm định → Hẹn phỏng vấn → Thử việc → Đã tuyển`, kèm nhánh `Chờ bổ sung` và `Từ chối`), và xử lý hàng loạt nhiều hồ sơ.
17. **Ứng tuyển nội bộ vs Giới thiệu ngoài:** Nội bộ tự điền thông tin từ tài khoản, không cần nộp CV; giới thiệu ngoài bắt buộc SĐT 10 số hoặc `+84`, tệp CV PDF tối đa `1,5 MB` và xác nhận đồng ý của ứng viên. Chỉ khi HR bấm xác nhận qua thử việc mới đủ điều kiện thưởng giới thiệu.

## 6. Trợ lý AI Crema & Thư viện Quy chế
18. **Đa hội thoại riêng tư (Zero Cross-Access):** Mỗi tài khoản có danh sách hội thoại riêng (`cremaConversations`, `cremaMessages`) hỗ trợ tạo mới, ghim, đổi tên trực tiếp, xóa vĩnh viễn (có `confirmDialog`).
19. **Đa phương thức & Bảo mật ảnh:** Hỗ trợ nhập giọng nói (`Web Speech API`) và đính kèm tối đa 3 ảnh/tin nhắn (`<= 10 MB`, vẽ lại qua Canvas để xóa sạch EXIF/GPS và **không lưu ảnh nhị phân** vào `localStorage`/DB).
20. **Trích dẫn xác thực & Phân luồng:** Chỉ trả lời từ 3 văn bản quy chế HSE còn hiệu lực (`ATLD-QD-01`, `PCCC-QD-02`, `NT-QD-03`); văn bản hết hiệu lực (`ATLD-QD-00`) chỉ nằm trong Kho lưu trữ. Câu hỏi về lương/phép/BHXH gợi ý tạo Phiếu HR; nội dung nhạy cảm/đạo đức gợi ý tạo Phiếu ẩn danh; câu chưa có dữ liệu tự động cộng dồn vào danh sách `FAQ cần bổ sung` cho HR theo dõi.

## 7. Gắn kết, Thiệp Tri ân & Sinh nhật
21. **Trình thiết kế đồ họa `iLD Studio` (Canva-style iframe):** Dùng chung cho Thiệp tri ân, Lời chúc sinh nhật và Chúc mừng sinh nhật bí mật; xuất ảnh PNG chất lượng cao qua thông điệp `postMessage`.
22. **Kiểm duyệt Thiệp công khai:** Thiệp **Riêng tư** gửi thẳng đến người nhận; thiệp chọn đăng lên **Tường công khai** khởi tạo ở trạng thái chờ duyệt để Quản lý HR / Ban Giám đốc duyệt trước khi công bố trên Tường vinh danh và tính hạt vào Hũ cà phê phòng ban (tối đa 40 hạt). Thiệp mới nhận được phủ lớp sương mờ, mở bằng rê chuột (~0,5s), chạm giữ (~0,7s), bấm trực tiếp hoặc bàn phím.
23. **Sinh nhật tuần & Sinh nhật bí mật:** Tuần `02/11–08/11/2026`; người dùng có 3 chế độ riêng tư ngày sinh (`Công khai`, `Bí mật — giấu danh tính vẫn nhận lời chúc`, `Ẩn hoàn toàn`), kèm 3 món quà ảo.

## 8. Kiểm chứng & Bảo vệ Học thuật
24. **Bộ 15 kiểm tra logic tự động (`15/15 PASS`):** Chạy tại `boot()`, trong *Trợ giúp > Kiểm tra logic*, và qua lệnh `node tools/verify_prototype.js`.
25. **Chuẩn hóa giao diện doanh nghiệp & Lưu trữ:** Mã nguồn giữ metadata tác giả học thuật ICPC200 (EIU) ở `<meta>` và console log, không phơi văn phong đồ án lên UI. Lưu trữ trình duyệt dùng 4 khóa `ild-together-demo-*` (schema v4). Chế độ thiết bị dùng chung tại phân xưởng (không ghi nhớ phiên, tự xóa bộ nhớ sau 60s không thao tác) được giữ sẵn ở tầng logic & bộ kiểm thử tự động.
