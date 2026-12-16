# FORMAT SPECIFICATIONS FOR ICPC 200 DOCX REPORTS
*(Bảng quy chuẩn định dạng bắt buộc cho Báo cáo ICPC 200 - report_vn.docx & report_english.docx)*

Tài liệu này ghi lại toàn bộ các quy tắc định dạng văn bản chuẩn mực do người dùng yêu cầu. Mỗi khi chỉnh sửa, cập nhật hoặc tạo mới file báo cáo `.docx`, AI Agent **bắt buộc phải kiểm tra đối chiếu** danh sách dưới đây để đảm bảo không phá vỡ format.

---

## 1. CẤU HÌNH TRANG VÀ LỀ (PAGE SETUP & MARGINS)
- **Khổ giấy:** Letter (8.5" x 11.0") hoặc A4.
- **Căn lề (Margins):**
  - Top: `1.0 inch` (1440 dxa)
  - Bottom: `1.0 inch` (1440 dxa)
  - Left: `1.0 inch` (1440 dxa)
  - Right: `1.0 inch` (1440 dxa)
- **Độ rộng nội dung văn bản:** Chính xác `6.5 inches` (9360 dxa).

---

## 2. ĐỊNH DẠNG ĐOẠN VĂN NỘI DUNG (BODY PARAGRAPHS)
- **Thụt đầu dòng (First-Line Indent / Tab thục vô):**
  - **BẮT BUỘC:** Mọi đoạn văn nội dung (`add_body_p`, `add_subitem`) phải có `first_line_indent = Inches(0.5)` (720 dxa / 1 Tab chuẩn).
  - Dòng đầu tiên thụt vào 0.5 inch, các dòng sau thẳng hàng sát mép lề trái (`left_indent = Inches(0)`).
- **Dãn dòng (Line Spacing):**
  - **BẮT BUỘC:** `line_spacing = 1.5` cho toàn bộ chữ nội dung văn bản.
- **Dãn đoạn (Paragraph Spacing):**
  - `space_before = Pt(0)` (hoặc `Pt(2)` cho subitems)
  - `space_after = Pt(6)`
- **Căn lề khối chữ (Alignment):**
  - Căn đều hai bên: `alignment = WD_ALIGN_PARAGRAPH.JUSTIFY`.
- **Phông chữ & Cỡ chữ:**
  - Font: `Times New Roman`.
  - Size: `12pt` (toàn bộ chữ nội dung văn bản thường).
  - Màu chữ: Màu than đậm `#1E1E1E` hoặc `#222222` (không dùng xám nhạt).
  - Tiêu đề phụ/nhãn tiểu mục (`r_lbl`): In đậm (`bold = True`), cỡ `12pt`, màu xanh Navy `#1F385C`.

---

## 3. ĐỊNH DẠNG MỤC LỤC & DANH MỤC (TOC, LIST OF FIGURES, LIST OF TABLES, LIST OF ABBREVIATIONS)
- **Tiêu đề danh mục:**
  - Các tiêu đề: *"Mục lục / Table of Contents"*, *"Danh mục hình vẽ / List of Figures"*, *"Danh mục bảng biểu / List of Tables"*, *"Danh mục từ viết tắt / List of Abbreviations"* **BẮT BUỘC CĂN GIỮA (CENTERED)**.
  - Cỡ chữ: `16pt`, In đậm (`Bold`), Màu xanh Navy `#1F385C`.
  - Spacing: `space_before = Pt(12)`, `space_after = Pt(16)`.
- **Dòng mục lục (TOC Items):**
  - Cỡ chữ: `12pt` cho toàn bộ các dòng mục lục và danh mục.
  - Thiết lập Tab Stop cố định tại đúng mép lề phải: `<w:tab w:val="right" w:leader="dot" w:pos="9360"/>`.
  - Ngăn cách giữa tên mục và số trang bằng ký tự `\t` (Tab). Dấu chấm bi (`......`) phải **kéo căng đều đặn từ tên mục sang sát mép lề phải 6.5 inches**. Số trang được căn phải thẳng hàng tuyệt đối.
  - Phân cấp mục lục:
    - Chương lớn (1, 2, 3...): In đậm, màu Navy `#1F385C`, cỡ `12pt`, sát lề trái (`left_indent = 0`).
    - Tiểu mục (1.1, 1.2...): Thụt vào nhẹ (`left_indent = Inches(0.2)`), chữ thường `12pt`.
  - Line spacing trong mục lục: Giữ `1.15` để mục lục gọn gàng, không bị tràn trang lãng phí.
- **Bảng danh mục từ viết tắt (nằm trước Chương 1):**
  - Cả hàng tiêu đề cột và nội dung dữ liệu các ô đều là `12pt`. Từ viết tắt in đậm Navy `#1F385C`.

---

## 4. TIÊU ĐỀ CHƯƠNG VÀ ĐỀ MỤC (HEADINGS)
- **Heading 1 (cùng cấp với '1. Tổng quan vấn đề'):** Cỡ chữ `14pt`, In đậm (`Bold`), Màu Navy `#1F385C`, `space_before = Pt(14)`, `space_after = Pt(6)`, `keep_with_next = True`, căn trái (`left_indent = 0`, không thụt đầu dòng).
- **Heading 2 (cùng cấp với '1.1. Bối cảnh doanh nghiệp'):** Cỡ chữ `13pt`, In đậm (`Bold`), Màu Slate `#2E5B82`, `space_before = Pt(10)`, `space_after = Pt(4)`, `keep_with_next = True`, căn trái (`left_indent = 0`).
- **Heading 3:** Cỡ chữ `13pt`, In đậm (`Bold`), `keep_with_next = True`, căn trái.
- **Phase Title (Tiêu đề giai đoạn - ví dụ: GIAI ĐOẠN 3: THIẾT KẾ HỆ THỐNG & TẠO NGUYÊN MẪU):** Cỡ chữ `13pt`, In đậm (`Bold`), Màu Navy `#1F385C`, `space_before = Pt(8)`, `space_after = Pt(3)`, `keep_with_next = True`.

---

## 5. BẢNG BIỂU VÀ HÌNH VẼ (TABLES & FIGURES)
- **Phân cấp cỡ chữ trong Bảng (từ Chương 1 trở đi):**
  - **Hàng tiêu đề cột / Tiêu mục (Header Row, ví dụ: 'Tác nhân', 'Use Case', 'Mục đích nghiệp vụ', 'Kết quả mong đợi', 'Phạm vi tích hợp'):** Giảm xuống cỡ `11pt`, In đậm (`Bold`).
  - **Hàng dữ liệu nội dung (Data Rows):** Cỡ chữ `10pt`.
- **Bảo toàn dãn dòng compact trong Bảng:**
  - **TUYỆT ĐỐI KHÔNG** ép `line_spacing = 1.5` vào ô bảng. Các ô trong bảng giữ nguyên dãn dòng cô đọng (`1.05 - 1.1`), `space_before = Pt(1.5)`, `space_after = Pt(1.5)`.
- **Chống vỡ trang (Page-Split Prevention):**
  - Mọi hàng trong bảng (`tr`) phải có thuộc tính `<w:cantSplit/>`.
  - Hàng tiêu đề đầu tiên (`Header Row`) phải có thuộc tính `<w:tblHeader/>` để tự động lặp lại khi bảng bị ngắt qua trang mới.
- **Căn giữa bảng & Tiêu đề:**
  - Bảng được căn giữa: `table.alignment = WD_TABLE_ALIGNMENT.CENTER`.
  - Chú thích Bảng/Hình (`add_caption`): Căn giữa (`WD_ALIGN_PARAGRAPH.CENTER`), `10pt`, In đậm, màu Slate `#2E5B82`, `space_before = Pt(4)`, `space_after = Pt(8)`.
- **Bảng SWOT (Bảng 1):** Hàng tiêu đề S, W, O, T cỡ `11pt` Bold; Hàng nội dung cỡ `10pt`; Màu nền pastel (Green `#D9EAD3`, Yellow `#FFF2CC`, Blue `#CFE2F3`, Peach `#FCE4D6`).
- **Bảng số liệu (Bảng 2–15):** Tiêu đề `11pt` Bold nền Navy `#1F385C`, chữ trắng; ô dữ liệu `10pt`.
- **Bảng sơ đồ tổ chức (Hình 1):** Loại bỏ hoàn toàn số cấp "Cấp 1-2-3-4" hay "Tier/Level", chỉ ghi tên cơ cấu tổ chức ("Ban Giám đốc", "Quản lý chức năng", "Giám sát & Bộ phận Nhân sự", "Kỹ sư vận hành sản xuất"). Header `11pt`, data `10pt`.

---

## 6. QUY TẮC NỘI DUNG VÀ THUẬT NGỮ BẮT BUỘC (CONTENT & TERMINOLOGY)
- **Tuyệt đối KHÔNG dùng từ "Công nhân / Worker / Operator":** Thay thế 100% bằng **"Kỹ sư / Kỹ sư sản xuất / Kỹ sư vận hành / Kỹ sư nhà máy"** (EN: *Engineer / Plant Engineer / Operations Engineer*).
- **Tuyệt đối KHÔNG nhắc đến "Ca làm / Shifts":** Không dùng "3 ca", "ca kíp", "ca trực", "đổi ca", "trưởng ca", "shift/shifts". Dùng thuật ngữ nhà máy: *kỹ sư các phân xưởng, quản lý/giám sát sản xuất, các tổ chuyền*.
- **Tuyệt đối KHÔNG bịa đặt "Kiosk":** Không có thiết bị kiosk mua sắm. Tận dụng 100% thiết bị sẵn có của nhà máy và điện thoại cá nhân (BYOD) qua mã QR.
- **Tuyệt đối KHÔNG dùng từ "Mã băm" cho ticket:** Đổi thành **"Mã tra cứu yêu cầu (Reference Number / Ticket ID, ví dụ #TKT-001)"**.
- **Không nhét chữ "4 nhân sự HR":** Phòng HR có cơ cấu tinh gọn (~110 nhân sự toàn nhà máy); không khẳng định con số 4 cứng nhắc vì chị Yến chỉ lấy "ví dụ 4 user".
- **Không khai báo ngôn ngữ/stack cụ thể:** Không viết "HTML/CSS/JS", "React/Tailwind/Node.js" trong mục tiêu đồ án. Chỉ dùng **"Nguyên mẫu web tương tác (Interactive Web Prototype)"**.
- **Ranh giới bàn giao:** iLD Coffee **KHÔNG** nhận mã nguồn hay tài liệu bàn giao sản phẩm trong khuôn khổ đồ án môn học. Bàn giao học thuật chỉ gồm bảo vệ đồ án, trình diễn trực quan nguyên mẫu (visual demo) và hồ sơ đặc tả trước Hội đồng trường. Mọi chuyển giao thực tế là thương lượng riêng sau này.
- **Mục tiêu SMART 2 tầng:**
  - *Tầng 1 (Đồ án môn học 11 tuần):* Khảo sát, đặc tả yêu cầu, xây dựng nguyên mẫu web tương tác mô phỏng 4 phân hệ và thử nghiệm PoC AI FAQ Chatbot (phản hồi 3–4s).
  - *Tầng 2 (Kỳ vọng cho doanh nghiệp):* Hướng tới giảm 70% thời gian xử lý yêu cầu HR và chuẩn hóa SLA 7–15 ngày khi đưa vào vận hành thực tế.
