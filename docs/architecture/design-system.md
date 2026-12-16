# DESIGN — Quy chuẩn Thiết kế Giao diện & Đa màn hình (iLD Together)

Tài liệu này xác lập hệ thống thị giác, **11 Quy tắc tuyệt đối không được làm khi thiết kế**, và **Quy chuẩn co giãn – dịch chuyển tài nguyên ở 4 tỉ lệ màn hình (`1280px`, `1024px`, `768px`, `390px`)** cho nguyên mẫu `01_Modular_Prototype`.

---

## 1. Triết lý & Hệ thống Thị giác hiện hành

- **Concept không gian làm việc sạch kiểu nhà máy hiện đại:** Nền sáng dịu tương phản cao, các khối nội dung phân tách bằng đường kẻ `1px` sắc nét (`--line: #E2E8F0`), không gian thở rộng rãi, gọi nhanh mọi nghiệp vụ qua thanh tìm kiếm toàn cục (`Ctrl+K` / `⌘+K`).
- **Khung điều hướng hợp nhất (Scroll-Morphing Topbar + Bottom Tabbar):**
  - Trên máy tính (`> 768px`): Dùng duy nhất thanh điều hướng đỉnh đầu trang (`morph-header`, cao `64px`) chứa Logo SVG, 6 liên kết phân hệ chính (`Tổng quan`, `Phiếu liên hệ`, `Tuyển dụng`, `Crema`, `Bản tin`, `Gắn kết`), nút Khóa màn hình nghỉ ngơi, Tìm kiếm nhanh, Chuông thông báo và Menu hồ sơ. Khi cuộn trang `> 36px`, thanh điều hướng tự thu gọn thành viên thuốc nổi (`is-condensed`). Bỏ hoàn toàn thanh bên trái (Sidebar) cố định.
  - Trên máy tính bảng dọc & điện thoại (`<= 768px`): Thanh điều hướng đỉnh thu gọn còn `58px` hiển thị Logo + tên trang hiện tại (`morph-context-pill`) + nút quay lại (`morph-back-btn` ở trang con); toàn bộ điều hướng chính chuyển xuống thanh Tabbar 5 mục cố định ở đáy màn hình (`Tổng quan`, `HR`, `Crema`, `Bản tin`, `Thêm`).
- **Hệ màu & Tùy biến cá nhân (`Settings > 1. Giao diện`):**
  - **2 bảng màu thương hiệu:** `Đen - Trắng` (`espresso` mặc định: `--primary: #18181B`, `--deep: #0F172A`, `--page: #EEF2F6`) và `Xanh lá - Trắng` (`herbal`: `--primary: #059669`, `--deep: #064E3B`, `--page: #F8FAFC`).
  - **3 chế độ ánh sáng:** `Sáng`, `Tối` (`data-night="true"`, `--page: #0B1620`, `--surface: #12222F`, `--primary: #5AB0EA`), và `Hệ thống`.
  - **Đỏ thương hiệu (`#C8102E` / `#E30613`):** Chỉ dùng cho chấm điểm nhấn của Logo iLD SVG; đỏ cảnh báo/lỗi/quá hạn dùng `--danger: #C62828` (chữ tối trên nền `--st-red-bg`).
  - **3 cỡ chữ (`15px / 16px / 18px`), 2 mật độ (`Thoáng / Gọn`), 3 mức chuyển động (`Tự động / Giảm / Đầy đủ`)**.
- **Logo & Tài nguyên hình ảnh (`04_Assets/images/`):**
  - Logo `iLD` là SVG vector thuần (`wordmark()`), tự đổi màu mực đen/đỏ trên nền sáng và trắng/đỏ trên nền tối.
  - **Màn hình Nghỉ ngơi (`Desktop Rest Lock` — kích hoạt thủ công bằng nút Ổ khóa trên Header hoặc tự động sau 5 phút không thao tác trên máy tính):**
    - Trước `12:00`: Nền trắng `#FFFFFF` + ảnh `version-white.png`.
    - Từ `12:00` trở đi: Nền kraft ấm `#F8F4EB` + ảnh `version-yellow.png` (cho phép chuyển tay Sáng/Chiều).
    - Màn hình dọc di động: Dùng tranh nhà máy tỉ lệ `1:1` (`ild.png`).
- **Số liệu nghiệp vụ dạng đồng hồ đo:** Mọi mã phiếu (`HR-####`), bộ đếm ngày SLA, ngày an toàn (`842 ngày Zero LTI`) phải dùng `tabular-nums` (`.num`) đi kèm đơn vị rõ ràng.

---

## 2. 11 Quy tắc TUYỆT ĐỐI KHÔNG ĐƯỢC LÀM khi thiết kế (Hard Design Do-Nots)

**Nội dung trong giao diện làm việc hằng ngày:** Chỉ hiển thị thông tin nghiệp vụ, nhãn, trạng thái và hành động cần thiết. Không tự sinh lời chào, văn tự sự, mô tả trang hay hướng dẫn thao tác thừa; không thêm onboarding hoặc mẹo khi chưa được yêu cầu. Giữ thông báo lỗi, nhãn truy cập, cảnh báo bảo mật/an toàn và chỉ dẫn ngắn thực sự cần thiết để hoàn thành tác vụ. Rà soát và loại bỏ văn bản thừa trong phạm vi giao diện đang sửa.

1. **TUYỆT ĐỐI KHÔNG dùng thuật ngữ sai thực tế nhà máy:**
   - Cấm dùng *công nhân / worker / operator / labour* → 100% dùng **Kỹ sư / Kỹ sư sản xuất / Kỹ sư vận hành / Kỹ sư nhà máy**.
   - Cấm dùng *ca / 3 ca / ca làm / ca kíp / ca trực / đổi ca / trưởng ca / giao ca / shift* → dùng **Tổ chuyền công nghệ, phân xưởng sản xuất, quản lý/giám sát sản xuất**.
   - Cấm dùng từ *kiosk* hay *mã băm* trên giao diện và tài liệu đặc tả → dùng **Thiết bị sẵn có tại phân xưởng & Điện thoại cá nhân (BYOD)** và **Mã tra cứu (`HR-####`)**.
2. **TUYỆT ĐỐI KHÔNG lạm dụng Popup / Modal (`setModal`):**
   - Hộp thoại nổi **chỉ** được dùng cho xác nhận Yes/No ngắn gọn (`confirmDialog`, ví dụ xác nhận xóa hội thoại, đặt lại dữ liệu) hoặc thông báo 1 dòng không nhập liệu (ngoại lệ duy nhất: hộp tìm kiếm nhanh `Ctrl+K` và phóng to xem ảnh chat).
   - Mọi biểu mẫu nhập liệu, chi tiết phiếu/hồ sơ/bản tin, báo cáo SLA/Gắn kết, điều phối phòng ban, ghi chú nội bộ và trình thiết kế thiệp phải đặt thành **trang con riêng** hoặc **khung mở rộng trực tiếp trên trang** (`inline-panel`).
3. **TUYỆT ĐỐI KHÔNG tạo luồng "Xin nghỉ phép" (Leave Request):**
   - Nhà máy đã có hệ thống chấm công riêng. Cổng chỉ tiếp nhận thắc mắc/đối chiếu bảng công hoặc thiếu phép qua Phiếu HR, không thiết kế form xin nghỉ phép.
4. **TUYỆT ĐỐI KHÔNG dùng chữ màu Vàng (`#C5A059`) hoặc chữ nhạt trên nền sáng:**
   - Màu vàng/hổ phách chỉ được dùng làm **nền huy hiệu** đi kèm chữ tối tương phản cao (`#1E293B` / `#7A4B00`) và icon để kỹ sư đọc rõ dưới ánh sáng xưởng.
5. **TUYỆT ĐỐI KHÔNG chỉ dùng màu sắc để phân biệt trạng thái:**
   - Mọi trạng thái (Quá hạn, Sắp đến hạn, Đóng băng SLA, Chờ duyệt, Đã khóa, Hết hiệu lực) phải luôn đi kèm đủ **Icon + Nhãn chữ + Nền/Viền** (ví dụ viền đứt/chấm khi đóng băng).
6. **TUYỆT ĐỐI KHÔNG để lộ dữ liệu chéo hoặc danh tính bảo mật:**
   - Phiếu ẩn danh chỉ `HR_MANAGER` và `GENERAL_DIRECTOR` xem được ở mọi bề mặt (bảng, tìm kiếm, báo cáo, tra cứu mã).
   - Hội thoại Crema tách biệt tuyệt đối theo chủ sở hữu; không lưu dữ liệu ảnh gốc vào `localStorage`/DB và luôn xóa EXIF/GPS qua Canvas trước khi xử lý.
   - Sinh nhật ở chế độ *Bí mật* không hiển thị tên, phòng ban hay ngày sinh trước ngày kỷ niệm.
7. **TUYỆT ĐỐI KHÔNG để bảng tràn ngang hoặc nút chạm dưới `44px` trên di động:**
   - Nút bấm, ô chọn và mục danh sách tương tác chính phải đạt vùng chạm tối thiểu `44px`; toàn bộ khung nhìn không sinh thanh cuộn ngang (`overflow-x: hidden`).
8. **TUYỆT ĐỐI KHÔNG để trạng thái rỗng trơ trọi hoặc thiếu phản hồi vi mô ("Anti-AI Slop"):**
   - Mọi vùng rỗng đều dùng `empty()` có biểu tượng minh họa và hướng dẫn hành động tiếp theo; nút sao chép mã phải chuyển trạng thái *"Đã sao chép!"*; mọi hoạt ảnh phải tắt gọn khi bật giảm chuyển động.
9. **TUYỆT ĐỐI KHÔNG để lộ văn phong tự sự đồ án sinh viên lên bề mặt UI doanh nghiệp & tệp xuất:**
   - Giữ ngôn ngữ chuyên nghiệp, súc tích, không để câu chữ ghi chú nội bộ học thuật lên giao diện người dùng hay tệp PDF/CSV xuất ra.
10. **TUYỆT ĐỐI KHÔNG tự ý deploy Netlify & KHÔNG sửa giao diện mà không mở trình duyệt kiểm tra:**
    - Mọi chỉnh sửa phải biên dịch qua `build.py` và mở trực tiếp trên máy local để kiểm tra đủ 4 mốc khung nhìn (`1280px`, `1024px`, `768px`, `390px`).
11. **TUYỆT ĐỐI KHÔNG ép `padding-top: 0` + `height` cố định, `min-height` lệch `padding`, `width: 100%` tràn ngang thanh lọc hoặc chèn mũi tên giả trên `<select>`:**
    - Khác với `<input>`, thẻ `<select>` trên di động và WebView xếp chữ từ `padding-top` nên `padding: 0 ...` hoặc `min-height` lớn hơn `padding-block + line-height` sẽ khiến chữ dính sát viền trên và dư khoảng trống ở dưới; đồng thời `appearance: none` + `background-image` SVG chevron dễ tạo 2 mũi tên chồng nhau. Luôn dùng `height: auto; min-height: 0`, `padding` đối xứng (`7px 10px` cho dropdown lọc gọn với `width: auto; flex: 0 1 auto` ôm sát chữ + mũi tên, hoặc `10px 12px` / `11px 14px` cho ô form đầy chiều rộng), `line-height: 20px–22px` và `background-image: none`.
12. **TUYỆT ĐỐI KHÔNG chỉ dựa vào `@media (max-width: 768px)` hay để thiếu `width: 100%` trong Flexbox cột:**
    - Smartphone xoay ngang (`844×390`) rộng hơn `768px` còn tablet dọc (`768×1024`) nằm đúng `768px`: quy tắc cho điện thoại phải neo bằng `html[data-mobile="true"]` / `html[data-shell="mobile-landscape"]`, và quy tắc bù topnav tablet neo bằng `html[data-shell="tablet"]` (`padding-top: 58px`).
    - Mọi `.page` nằm trong `#content-scroll` dùng `flex-direction: column` phải có `width: 100%; max-width: 100%`, không dùng `margin: 0 auto` đơn độc khiến khung bị co về fit-content.
    - Không đặt rule `!important` đè lại `@media` ở phía sau trong `07_enhancements.css`.
13. **Quy chuẩn Chuyển cảnh Hai chiều (In & Out) & Danh sách gọn sạch:**
    - Mở/đóng ngăn kéo và popover thực hiện bằng bật/tắt class tại chỗ (`.sidebar-collapsed`, `.is-open`) thay vì gọi `renderPage(true)` làm mất hiệu ứng trượt.
    - Modal, Bottom Sheet, Toast và Điều hướng trang phải có pha thoát mượt (`is-closing` / `is-leaving` / `.route-exit-ghost` chụp trước khi `renderShell()` xóa `#app`) dùng `transform` + `opacity` (`190–280ms`), đồng thời tôn trọng `isReducedMotion()`.
    - Trên di động: khung nhập chat dạng pill 1 hàng (`~54px`) với placeholder ngắn gọn (`<= 14 ký tự`), và không gắn mũi tên `>` trang trí thừa ở cuối các hàng/thẻ bấm được.

---

## 3. Quy chuẩn Tỉ lệ Bố cục & Dịch chuyển Tài nguyên ở 4 Mốc Màn hình

> **Nguyên tắc đồng bộ ngưỡng:** Ngưỡng chuyển đổi giao diện Máy tính ↔ Máy tính bảng dọc / Di động được cố định thống nhất tại **`max-width: 768px`** (không để lệch giữa `760px` và `768px` gây trạng thái lỡ cỡ).

| Mốc màn hình | Thanh điều hướng & Khung trang | Bố cục Lưới & Bảng dữ liệu | Dịch chuyển Tài nguyên / Hình ảnh (`Assets`) |
| :--- | :--- | :--- | :--- |
| **`1280px`**<br>*(Desktop chuẩn / Máy tính xưởng)* | - Topbar đầy đủ Logo + chữ công ty + 6 mục menu ngang + nút Khóa + Search kèm phím tắt `Ctrl K` + Chuông + Avatar kèm họ tên/chức danh.<br>- Khung `.page` đệm `32px`, bề rộng tối đa `1550px` (Dashboard `1200px`). | - **Dashboard:** Lưới Bento 12 cột (`7:5`, `4:4:4`, `8:4`), dải KPI 4 cột ngang.<br>- **Bản tin:** Lưới **3 cột** đều.<br>- **Chi tiết phiếu:** 2 cột `65% : 35%` (Context Rail dính phải).<br>- **Crema:** Sidebar lịch sử `260px` bên trái + khung chat bên phải.<br>- **Tuyển dụng:** Bảng/Thẻ/Kanban đầy đủ cột ngang. | - **Đăng nhập:** Chia 2 cột `45% : 55%`; cột trái hiển thị ảnh `ild.png` full chiều cao (`object-fit: cover`, tâm `center 30%`) + hộp kính mờ nhận diện thương hiệu.<br>- **Bản tin:** Ảnh bìa cao `180px` (`object-fit: cover`).<br>- **Nghỉ ngơi:** Dùng `version-white.png` / `version-yellow.png` căn giữa tỉ lệ ngang. |
| **`1024px`**<br>*(Laptop gọn / Tablet xoay ngang)* | - Topbar ẩn tên/chức danh cạnh Avatar và ẩn nhãn `Ctrl K` trong nút tìm kiếm (`<= 1200px`).<br>- `fitTopnav()` tự co nhẹ cỡ chữ (`13.5px → 10.5px`) và padding để 6 liên kết ngang nằm trọn 1 dòng, không rớt dòng. | - **Dashboard:** Vẫn giữ lưới 12 cột nhưng thu gọn khoảng đệm thẻ; các bảng rộng cho phép cuộn ngang gọn trong `.table-wrap`.<br>- **Bản tin:** Giảm từ **3 cột xuống 2 cột** (`max-width: 1024px`).<br>- **Chi tiết phiếu:** Giữ 2 cột, thu hẹp cột phải còn `~320px`.<br>- **Tuyển dụng Kanban:** Cho phép cuộn ngang mượt các cột giai đoạn. | - Ảnh `ild.png` trang Đăng nhập thu hẹp theo cột `45%`, hộp thương hiệu giữ `max-width: 92%` không chạm mép.<br>- Khung thiết kế `iLD Studio` (`iframe`) co giãn `width: 100%` theo vùng chứa, giữ thanh điều khiển Ribbon tự xuống dòng gọn (`flex-wrap`). |
| **`768px`**<br>*(Tablet xoay dọc — Ngưỡng chuyển sang Mobile Shell)* | - **Topbar** chuyển sang chế độ gọn (`58px`): Ẩn 6 mục ngang, hiện nút `← Quay lại` (nếu là trang con) + `morph-context-pill` ở giữa + icon Tìm kiếm/Chuông/Avatar.<br>- **Bottom Tabbar 5 mục** xuất hiện cố định đáy màn hình (nút Crema nổi giữa). | - **Dashboard:** Toàn bộ `.g-span-*` gập về **1 cột 100%** xếp dọc; dải KPI 4 ô gập thành **2×2**.<br>- **Bản tin:** Giữ **2 cột** (chuyển 1 cột dưới `680px`).<br>- **Chi tiết phiếu, Sinh nhật, Cài đặt:** Chuyển từ 2 cột sang **1 cột xếp dọc** (Context Rail / Lịch / Menu cài đặt xếp lên trên hoặc dưới). | - **Đăng nhập:** Ảnh `ild.png` chuyển từ cột trái lên làm **header ảnh nhà máy rộng (`flex: 1 1 40dvh`, min `220px`)** đẩy khối thương hiệu gọn lên đỉnh để lộ rõ toàn cảnh tòa nhà công ty; thẻ form bo góc `22px` đặt giữa với dropdown chọn vai trò + ô mật khẩu; **footer xanh đậm dưới đáy thu gọn còn `10dvh` (`10%`)**.<br>- **Nghỉ ngơi:** Khi màn hình dọc (`width <= 768px` và `height > width`), tự chuyển sang ảnh vuông `ild.png`. |
| **`390px`**<br>*(Smartphone BYOD thao tác 1 tay)* | - Header `58px`, lề trang `.page` còn `14px` (dưới `380px` còn `10px`), đệm đáy `76px + safe-area` tránh bị Tabbar che nội dung.<br>- Ở các trang biểu mẫu dài (`ticket-new`, `news-compose`, `card-new`, `birthday-new`, `birthday-secret`), Tabbar tự ẩn để chừa không gian cho nút Gửi & bàn phím ảo. | - **1 cột tuyệt đối** ở mọi trang (Dashboard, Bản tin, Thẻ ghi nhận, Form, Dịch vụ HR).<br>- **Table-to-Card:** Bảng Phiếu HR & Bảng Hồ sơ tự rã `thead` và biến mỗi `<tr>` thành 1 **thẻ dọc** hiển thị nhãn `data-label` đối xứng hai bên.<br>- Thanh lọc giai đoạn cho phép cuộn ngang mượt bằng tay. | - **Hũ cà phê & Lịch sinh nhật:** Icon Hũ cà phê căn giữa gọn trên thẻ; ô lịch tháng giữ `min-height: 52px` đủ chạm ngón tay.<br>- **Crema:** Sidebar lịch sử gập thành ngăn kéo trượt đè lên canvas; ảnh đính kèm thu nhỏ dạng thumbnail lưới; Toast thông báo nổi phía trên Tabbar (`bottom: 80px`).<br>- Mọi hình ảnh/canvas/iframe không vượt quá `100%` chiều rộng `390px`. |

---

## 4. Quy trình Kiểm thử Trực quan Bắt buộc

Sau khi sửa mã nguồn trong `01_Modular_Prototype/src/`:
1. Biên dịch thành tệp độc lập: `python build.py` tại `ild-code/01_Modular_Prototype/`.
2. Chạy bộ kiểm thử nghiệp vụ & từ ngữ cấm:
   - `node tools/verify_prototype.js` (bắt buộc đạt `15/15 PASS`).
   - `python tools/audit_forbidden_terms.py` (bắt buộc `0` vi phạm).
3. Khởi chạy máy chủ cục bộ (`python -m http.server`) và mở trình duyệt thật kiểm tra từng phân hệ chính ở đủ **4 độ rộng chuẩn (`1280px`, `1024px`, `768px`, `390px`) cùng `360×640` và `844×390` (`mobile-landscape`) + Dark Mode**, xác nhận không tràn ngang, không đè chữ, ảnh/asset dịch chuyển đúng quy chuẩn.
