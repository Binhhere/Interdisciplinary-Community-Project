# AGENTS.MD - INSTRUCTION MANUAL FOR AI AGENTS
*(Tài liệu chỉ dẫn bắt buộc dành cho AI Agent tham gia dự án ICPC 200 - iLD Coffee)*

Tài liệu này xác lập toàn bộ nguyên tắc hành vi, ranh giới học thuật, sự thật thực tế và quy chuẩn kỹ thuật mà mọi AI Agent **bắt buộc phải tuân thủ nghiêm ngặt** khi làm việc trong workspace này.

---

## 1. BỐI CẢNH DỰ ÁN & VAI TRÒ HỌC THUẬT
- **Môn học:** ICPC 200 – Dự án liên ngành (Interdisciplinary Capstone Project) | Đại học Quốc tế Miền Đông (EIU).
- **Đối tác phối hợp:** Công ty TNHH Cà phê iLD Việt Nam (iLD Coffee Vietnam Limited) – KCN Quốc tế Protrade, Bến Cát, Bình Dương.
- **Quy mô doanh nghiệp:** ~110 nhân sự, nhà máy sản xuất cà phê sấy lạnh/sấy phun tự động hóa cao.
- **Hai sản phẩm báo cáo cuối kỳ chính thức duy nhất:**
  1. `docs/deliverables/report_vn.docx` (Bản Tiếng Việt)
  2. `docs/deliverables/report_english.docx` (Bản Tiếng Anh)

---

## 2. BẢNG NGUYÊN TẮC "CHỐNG HOANG TƯỞNG & BỊA ĐẶT" (GROUNDED FACTS)

Mọi Agent phải đối chiếu với các sự thật thực tế đã được kiểm chứng qua ghi âm phỏng vấn và Project Brief:

| Khía cạnh | Điều TUYỆT ĐỐI KHÔNG làm (Bịa đặt / Nhét chữ) | Sự thật thực tế & Cách viết CHUẨN MỰC |
| :--- | :--- | :--- |
| **Dây chuyền & Máy tính** | Viết cực đoan: *"kỹ sư hoàn toàn không có máy tính bàn"*, *"không thường trực bên máy tính"*. | Dây chuyền đã tự động hóa cao, kỹ sư làm việc thường xuyên tại máy tính xưởng/phòng kỹ thuật. Điểm bất cập là: **không có email công ty riêng cấp cho từng người**, và thông tin bị phân tán trên nhiều nhóm Zalo, bảng dán giấy, trao đổi miệng. |
| **Quy mô phòng HR** | Khẳng định chắc nịch: *"Đội ngũ nhân sự chỉ có 4 chuyên viên phải quản lý..."*. | Chị Yến chỉ nói *"ví dụ Nhân sự chị có 4 user"* để minh họa phân quyền. **Phòng HR có cơ cấu tinh gọn** quản lý ~110 nhân sự; không khẳng định con số 4 cứng nhắc. |
| **Mã tra cứu Ticket** | Dùng thuật ngữ sáo rỗng: *"mã băm tra cứu độc nhất (#TKT-XXXX)"*. | Project Brief ghi rõ là **"reference number / mã tra cứu"**. Viết đúng là: **"Mã tra cứu yêu cầu (Ticket ID / Reference Code, ví dụ #TKT-001)"** để theo dõi tiến độ ẩn danh. |
| **Khai báo công nghệ** | Bịa vẽ: *"Hệ thống xây dựng hoàn chỉnh trên React/Tailwind/Node.js / HTML/CSS/JS"*. | **KHÔNG** khai báo ngôn ngữ cụ thể. Đồ án chỉ xây dựng **"Nguyên mẫu web tương tác (Interactive Web Prototype)"** để demo trực quan và lập hồ sơ đặc tả kiến trúc. |
| **Ranh giới bàn giao** | Viết như nhà thầu: *"Chuyển giao mã nguồn Git, tài liệu kỹ thuật cho doanh nghiệp..."*. | **iLD Coffee KHÔNG nhận mã nguồn hay tài liệu bàn giao sản phẩm** trong môn học. Sinh viên chỉ thuyết trình bảo vệ, demo trực quan giải pháp trước Hội đồng trường. Mọi chuyển giao là hợp đồng thương lượng riêng sau này. |
| **Nghịch lý 70% & SMART** | Viết lẫn lộn: *"Mục tiêu đồ án sinh viên 11 tuần là giảm 70% thời gian của HR"*. | **Mục tiêu SMART phải 2 tầng:**<br>1. *Mục tiêu đồ án học thuật:* Khảo sát, đặc tả yêu cầu, làm Interactive Prototype và thử nghiệm PoC AI FAQ (3–4s).<br>2. *Mục tiêu kỳ vọng doanh nghiệp:* Hướng tới giảm 70% thời gian tác vụ HR khi doanh nghiệp triển khai thực tế. |

---

## 3. BẢNG TỪ NGỮ CẤM & QUY CHUẨN THUẬT NGỮ

1. **Tuyệt đối KHÔNG dùng "Công nhân / Worker / Operator / Labour":**
   - Tiếng Việt: 100% dùng **"Kỹ sư / Kỹ sư sản xuất / Kỹ sư vận hành / Kỹ sư nhà máy"**.
   - Tiếng Anh: 100% dùng **"Engineer / Plant Engineer / Operations Engineer"**.
2. **Tuyệt đối KHÔNG nhắc đến "Ca làm / Shifts":**
   - Xóa bỏ mọi từ: `ca`, `3 ca`, `ca làm`, `ca kíp`, `ca trực`, `đổi ca`, `trưởng ca`, `giao ca`, `shift`, `shifts`, `rotating shift`.
   - Thay thế bằng: *các phân xưởng sản xuất, các tổ chuyền công nghệ, quản lý/giám sát sản xuất*.
3. **Tuyệt đối KHÔNG nhắc đến "Kiosk":**
   - Loại bỏ chi phí và thuật ngữ kiosk. Hệ thống tận dụng **100% thiết bị sẵn có của nhà máy và điện thoại cá nhân (BYOD)** quét mã QR dán tại xưởng.

---

## 4. QUY TRÌNH LÀM VIỆC & KIỂM TRA ĐỊNH DẠNG (FORMAT VERIFICATION PROTOCOL)

Khi được yêu cầu sửa đổi hoặc tái tạo 2 file báo cáo `.docx`:
1. **Đọc kỹ file `docs/deliverables/report-builder/format.md`:** Đảm bảo nắm vững mọi thông số:
   - Thụt đầu dòng: `first_line_indent = Inches(0.5)` cho mọi đoạn nội dung văn bản.
   - Dãn dòng: `line_spacing = 1.5` cho toàn bộ chữ nội dung văn bản.
   - Căn lề hai bên: `alignment = WD_ALIGN_PARAGRAPH.JUSTIFY`.
   - Tiêu đề Mục lục/Danh mục: Căn giữa, cỡ 16pt, Bold Navy `#1F385C`.
   - Tab stop chấm bi: Cố định tại lề phải 6.5 in (`w:pos="9360" w:leader="dot" w:val="right"`).
   - Bảng biểu/Hình vẽ: Giữ nguyên dãn dòng compact (1.05 - 1.1), có `cantSplit` và `tblHeader`.
2. **Chạy script tạo file:**
   - Chạy `python build_report_en.py`
   - Chạy `python build_report_vn.py`
3. **Chạy script kiểm tra (Audit Script):**
   - Bắt buộc kiểm tra: Zero forbidden terms (không công nhân, không ca kíp, không kiosk, không mã băm, không HTML/CSS/JS).
   - Kiểm tra định dạng: Đúng 1.5 line spacing, đúng thụt đầu dòng 0.5 in, đúng 20 bảng.
4. **Không tạo file rác:** Chỉ duy trì duy nhất 2 file `report_vn.docx` và `report_english.docx`. Xóa ngay các file `_updated.docx` hoặc file tạm nếu phát sinh.

---

## 5. QUY CHUẨN GIAO DIỆN & TRẢI NGHIỆM (UI/UX POPUP POLICY)

- **Nội dung UI làm việc hằng ngày:** Chỉ hiển thị thông tin nghiệp vụ, nhãn, trạng thái và hành động cần thiết. Không tự sinh lời chào, văn tự sự, mô tả trang, chú thích giải thích cách dùng hoặc hướng dẫn thao tác thừa; không thêm khối onboarding, mẹo hay hướng dẫn nếu người dùng chưa yêu cầu. Giữ nhãn truy cập, lỗi, cảnh báo an toàn/bảo mật và hướng dẫn ngắn thật sự cần thiết để hoàn thành tác vụ. Khi rà soát giao diện, kiểm tra và loại bỏ văn bản thừa trong phạm vi đang sửa.
- **KHÔNG lạm dụng Popup / Modal:** Hộp thoại nổi (`setModal` / popup) **CHỈ được dùng cho xác nhận Yes/No** (ví dụ: xác nhận xóa cuộc trò chuyện, xác nhận kích hoạt chế độ thiết bị dùng chung) hoặc thông báo ngắn một dòng không nhập liệu.
- **Mọi luồng nghiệp vụ chính phải hiển thị inline hoặc điều hướng trang riêng:** Gửi phiếu, tra cứu mã, điều phối phòng ban, ghi chú nội bộ, báo cáo SLA, thiết kế/gửi thiệp và menu lựa chọn hành động phải đặt trực tiếp trên trang hoặc dùng dropdown gọn tại nút kích hoạt — tuyệt đối không bật popup chứa form dài hay luồng đa bước.

---

## 6. QUY ĐỊNH TRIỂN KHAI & DEPLOY (DEPLOYMENT POLICY)

- **TUYỆT ĐỐI KHÔNG tự ý deploy lên Netlify:** 1 production deploy tiêu tốn tới 15 credits.
- Sau khi code và build xong, **chỉ kiểm tra và chạy cục bộ trên máy local** (`python -m http.server` hoặc mở trực tiếp trên trình duyệt local).
- **CHỈ deploy lên Netlify khi người dùng yêu cầu trực tiếp** bằng lời nhắc rõ ràng.
- **Quy trình chuẩn khi deploy lên Netlify:**
  1. Luôn chạy `python apps/portal/build.py` để tự động tổng hợp mã nguồn và đồng bộ toàn bộ tài nguyên sang thư mục `dist_netlify`.
  2. Kiểm tra bộ audit 16 tài nguyên thiết yếu: `index.html`, `index.demo.html`, `editor/index.html`, toàn bộ 7 file template PNG (`HP_1.png`, `HP_3_1.png`, `HP_3_2.png`, `TY_1.png`, `TY_2.png`, `TY_3_1.png`, `TY_3_2.png`), 4 file thiệp HTML tương tác (`kudos_fast.html`, `zodiac_birthday.html`, `cartoon_birthday.html`, `cartoon_thankyou.html`), và các ảnh wallpaper.
  3. Deploy gói `dist_netlify` lên Netlify Site ID `b14e3d8c-b9f4-493b-b616-85ba6256df09` (`ildtodaycofffe.netlify.app`) qua Netlify MCP (`netlify-deploy-services-updater`) hoặc Netlify CLI (`--skip-functions-cache` nếu gặp lỗi cache 422).
  4. Kiểm tra HTTP 200 trên URL live thực tế cho cả trang chính và các asset để xác nhận 100% thành công.
- **Khi triển khai lên Railway (môi trường live không bị logo Netlify che Tabbar mobile):**
  1. Build và commit/push `apps/portal` lên `Binhhere/Interdisciplinary-Community-Project@main` (Railway Root Directory: `/apps/portal`, chạy `server.mjs` + `railway.json`).
  2. Kiểm tra `update-domain` để `targetPort` khớp với cổng container `PORT` Railway cấp (`8080`), tránh lỗi `502 Bad Gateway`.
  3. Kiểm tra HTTP `200` trên `https://ild-portal-production.up.railway.app` (tĩnh + `/api/portal-auth/session` + `/api/crema/health`).

---

## 7. QUY CHUẨN THIẾT KẾ ĐA MÀN HÌNH & KIỂM THỬ TRỰC QUAN (`1280px · 1024px · 768px · 390px`)

- Mọi quy chuẩn thiết kế UI/UX, danh sách 10 điều cấm khi thiết kế và hành vi co giãn – dịch chuyển tài nguyên được quy định chi tiết tại `docs/architecture/design-system.md`.
- **Đồng bộ ngưỡng Responsive:** Ngưỡng chuyển đổi từ giao diện máy tính sang giao diện máy tính bảng dọc / di động (`Bottom Tabbar`, `Table-to-Card`, cột gập dọc) phải thống nhất tại `max-width: 768px`, không để xung đột với ngưỡng `760px`.
- **Kiểm tra trực quan bắt buộc:** Sau khi chỉnh sửa mã nguồn giao diện và chạy `build.py`, phải khởi chạy server cục bộ và mở trình duyệt kiểm tra thực tế sự sắp xếp bố cục, nút bấm và hình ảnh ở đủ **4 độ rộng chuẩn: `1280px`, `1024px`, `768px`, và `390px`** (đảm bảo không tràn ngang, không che khuất bởi Tabbar/Header, vùng chạm tối thiểu `44px`).
- **Quy chuẩn bắt buộc cho mọi ô `<select>` (Chống dính chữ lên mép trên, chống dư khoảng trống ngang & chống lặp 2 mũi tên):** Tuyệt đối **KHÔNG** viết `padding: 0 ...` (`padding-top: 0`) kết hợp `height` cố định, **KHÔNG** để `min-height` lớn hơn `padding-block + line-height`, **KHÔNG** ép `width: 100%` / `flex: 1` cho các dropdown lọc nhỏ trên di động, và **KHÔNG** thêm `appearance: none` + `background-image` SVG chevron trên thẻ `<select>`. Mọi `<select>` bắt buộc dùng **`height: auto; min-height: 0` + `padding-block` đối xứng (`7px 10px` với `width: auto; flex: 0 1 auto` cho dropdown lọc gọn ôm sát chữ + mũi tên, hoặc `10px 12px` / `11px 14px` cho ô form đầy chiều rộng) + `line-height: 20px–22px` + `background-image: none`**.


---

## 8. BIÊN TẬP NỘI DUNG VỚI HUMANIZER

- Khi viết hoặc biên tập văn xuôi trong dự án, dùng skill `humanizer` tại `C:\Users\PC\.codex\skills\humanizer\SKILL.md` để câu chữ tự nhiên, rõ ràng và phù hợp người đọc.
- Giữ nguyên sự thật có nguồn, số liệu, phạm vi, mức độ chắc chắn và tài liệu tham khảo. Không áp dụng máy móc cho mã, định danh, trích dẫn, tên riêng hoặc dữ liệu; tôn trọng yêu cầu mới nhất của người dùng và các quy tắc chuyên môn khác trong tệp này.
- Khi sửa báo cáo iLD Portal, tuân thủ thêm `docs/deliverables/ICPC_FINAL_REPORT_RULES.md` và kiểm tra bản dựng trực quan sau chỉnh sửa.

---

## 9. QUY CHUẨN HARNESS & RANH GIỚI SWARM

- **Mốc an toàn (`pre-final-v1`):** Nhãn Git `pre-final-v1` đánh dấu trạng thái ổn định trước khi triển khai các đợt mở rộng tính năng để phục hồi nhanh khi cần.
- **Cổng kiểm định theo đợt (`run_all_gates.py --wave`):** Mọi thay đổi phải vượt qua đầy đủ cổng kiểm định tương ứng trước khi báo hoàn tất:
  - `python scripts/audit/run_all_gates.py --wave 0` (lint bất biến, build nguyên tử, kiểm thử RBAC/Dual-Control máy chủ, kiểm thử logic nguyên mẫu & bản tin dùng chung).
  - `python scripts/audit/run_all_gates.py --wave 1` (bổ sung `pytest apps/crema-rag/tests -q` bằng mock xác định, không gọi LLM trực tiếp).
  - `python scripts/audit/run_all_gates.py --wave 2 --browser` hoặc `--wave all --browser` (bổ sung toàn bộ bộ kiểm thử trình duyệt đa màn hình).
- **Cấm làm yếu bộ kiểm thử:** Agent không được sửa, xóa, bỏ qua hoặc nới lỏng các bài kiểm thử và quy tắc lint hiện có trong `scripts/audit/` để ép vượt cổng; khi cổng báo lỗi phải xử lý nguyên nhân gốc trong đúng phạm vi tệp được giao.
- **Giới hạn vòng sửa lỗi:** Mỗi worker thực hiện tối đa **2 vòng sửa lỗi** liên tiếp cho cùng một lỗi cổng kiểm định. Nếu sau 2 vòng vẫn chưa đạt, dừng sửa và báo thẳng nguyên nhân lên `@coordinator`.
- **Quy ước ranh giới tên tệp:**
  - `*.server.mjs`: mã máy chủ Node.js thuần nằm trong `apps/portal/server/`, tuyệt đối không đưa vào `apps/portal/src/` hoặc `apps/portal/src/load-order.json`.
  - `*.ui.js`: mô-đun giao diện trình duyệt mới trong `apps/portal/src/scripts/`, không dùng `setTimeout`/`setInterval`/`requestAnimationFrame`, không đặt `<form>` trong `setModal`, không lưu dữ liệu bảo mật (`auditLogs`, `pendingApprovals`, `hrLiveSessions`) vào `localStorage`, và không dùng từ `kiosk` trong chuỗi hiển thị người dùng.
  - `*_provider.py`: lớp tích hợp nhà cung cấp AI phía backend trong `apps/crema-rag/`, bắt buộc có đường dẫn giả lập xác định (deterministic mock) để kiểm thử ngoại tuyến.
