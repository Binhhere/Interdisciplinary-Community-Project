# NEEDS & INSIGHTS STATEMENTS
## PHÂN TÍCH NHU CẦU & THẤU CẢM NGƯỜI DÙNG (WEEK 4 DELIVERABLE)
**Môn học:** ICPC 200 — Interdisciplinary Capstone Project (EIU)  
**Nguồn dữ liệu:** Dữ liệu phỏng vấn thực địa ngày 28/10/2026 với Chị Yến (HRM) và Anh Hoàng (iLD Coffee)  
**Mục tiêu:** Chuyển hóa dữ liệu thô (Raw Data Points) thành các nhận định sâu sắc (Insights) và phát biểu nhu cầu chuẩn (Needs Statements) phục vụ bước Ideation & Solution Prototype.

---

## I. MA TRẬN CHUYỂN HÓA DỮ LIỆU THÀNH INSIGHTS & NEEDS

```
[ Dữ liệu thực địa (Data Points) ] ──> [ Thấu hiểu gốc rễ (User Insights) ] ──> [ Phát biểu nhu cầu (Needs Statements) ]
```

### 1. Phân hệ Khiếu nại & Thắc mắc Nhân sự (HR Case Management)
- **Data Point:**
  - Nhân viên hiện hỏi qua Zalo, gọi điện, chặn đường hỏi miệng tại xưởng làm HR quá tải và dễ quên việc.
  - Chị Yến yêu cầu: Mọi thắc mắc phải có mã theo dõi, có hạn xử lý (SLA 7–15 ngày), ticket đã đóng không được mở lại, và bắt buộc có đánh giá sao mức độ hài lòng.
  - Vấn đề vi phạm quy tắc ứng xử hoặc nhạy cảm chỉ có Chị Yến (HRM) và Tổng Giám đốc (GD) được nhìn thấy.
- **User Insight:**
  - *Đối với người lao động:* Họ không ngại khiếu nại về tiền lương hay quyền lợi, nhưng họ **sợ bị lộ danh tính** dẫn đến định kiến trong công việc, và họ cảm thấy bất an khi không biết ai đang xử lý đơn của mình.
  - *Đối với phòng Nhân sự:* HR không sợ khối lượng công việc, nhưng họ **cần một ranh giới bảo vệ (Audit Trail)** bằng chứng minh bạch (Lead time, lịch sử trao đổi) để tránh việc nhân viên khiếu nại vượt cấp hoặc đổ lỗi cho HR.
- **Needs Statement (Phát biểu nhu cầu):**
  > *"Người lao động cần một kênh tiếp nhận thắc mắc khép kín qua mã QR với chế độ ẩn danh bảo mật cao, trong khi đội ngũ HR cần một công cụ theo dõi thời gian thực với cam kết SLA rõ ràng và đánh giá nghiệm thu sau khi hoàn thành để chuẩn hóa dịch vụ hỗ trợ nội bộ."*

---

### 2. Phân hệ Cập nhật Tin tức & Thư viện Chính sách (News & Policies)
- **Data Point:**
  - Công ty có 8 phòng ban. Chị Yến và Anh Hoàng yêu cầu quy trình đăng tin 2 bước: Digital Admin soạn thảo ➔ Trưởng phòng duyệt mới được xuất bản.
  - Tài liệu chính sách hiện bị phân tán. Chị Yến đề xuất học theo mô hình **Thư viện Pháp luật**: Mỗi văn bản có `Valid Date` (Ngày hiệu lực) và `Expired Date` (Ngày hết hạn), không xóa văn bản cũ mà lưu vết đối chiếu.
- **User Insight:**
  - Nhân viên thường xuyên sử dụng nhầm các quy chế cũ vì các bản cập nhật trên Zalo/Email bị trôi mất. Điều này gây ra sự thiếu tin tưởng (Erosion of Trust) vào các thông báo của công ty.
  - Trưởng các bộ phận không muốn tốn thời gian soạn bài nhưng muốn **toàn quyền kiểm soát chất lượng thông tin** phát ngôn ra bên ngoài từ phòng ban của mình.
- **Needs Statement (Phát biểu nhu cầu):**
  > *"Tổ chức cần một cơ chế phân quyền đăng tin 2 bước phi tập trung cho 8 phòng ban, đi kèm hệ thống quản trị vòng đời văn bản tự động nhận diện ngày hiệu lực/hết hạn để đảm bảo nhân viên luôn tiếp cận đúng phiên bản chính sách chuẩn xác nhất."*

---

### 3. Phân hệ Trợ lý ảo AI & An toàn lao động (AI Chatbot)
- **Data Point:**
  - iLD Coffee không chia sẻ tài liệu chính sách nội bộ ra bên ngoài vì lý do bảo mật dữ liệu.
  - Anh Hoàng đồng ý chia sẻ bộ tài liệu quy định an toàn & nội quy nhà thầu công khai để nhóm thử nghiệm RAG Chatbot.
  - Kỳ vọng tốc độ phản hồi 3–4 giây, quy mô 500–1.000 câu hỏi/năm.
- **User Insight:**
  - Doanh nghiệp sản xuất chế biến có độ nhạy cảm cao về bảo mật thông tin nội bộ (tiền lương, bí quyết công nghệ). Tuy nhiên, họ rất cởi mở với việc ứng dụng AI cho các mảng vận hành tiêu chuẩn hóa như An toàn lao động, Ra vào nhà máy và PCCC.
  - Công nhân xưởng cần câu trả lời ngắn gọn, có dẫn chứng điều khoản cụ thể, thay vì các câu trả lời chung chung mang tính suy đoán.
- **Needs Statement (Phát biểu nhu cầu):**
  > *"Doanh nghiệp cần một kiến trúc AI Chatbot RAG chạy trên server an toàn với khả năng trích dẫn chính xác nguồn tài liệu an toàn lao động, đồng thời có cơ chế chuyển tiếp (Fallback) mượt mà sang Ticket HR khi gặp câu hỏi vượt ngoài dữ liệu."*

---

### 4. Phân hệ Tuyển dụng & Văn hóa Gắn kết (Recruitment & Peer Recognition)
- **Data Point:**
  - Tuyển dụng nội bộ do Recruiter đăng và quản lý, mở cơ hội tự ứng tuyển hoặc giới thiệu người quen.
  - Thiệp sinh nhật và thiệp cảm ơn đồng nghiệp cần tách biệt: Thẻ Public (cho tập thể cùng chúc mừng) và Thẻ Private (gửi riêng tư 1-1).
- **User Insight:**
  - Sự ghi nhận công khai giữa các đồng nghiệp (Peer Recognition) tạo động lực tinh thần rất lớn, nhưng nếu không có tùy chọn riêng tư, nhiều nhân viên hướng nội hoặc các lời chúc mang tính cá nhân sẽ bị rào cản tâm lý ngăn chặn.
- **Needs Statement (Phát biểu nhu cầu):**
  > *"Hệ thống cần cung cấp trải nghiệm linh hoạt giữa vinh danh tập thể (Recognition Wall) và chia sẻ riêng tư (Private Cards) để thúc đẩy văn hóa cảm ơn lành mạnh trong toàn thể 110 cán bộ công nhân viên."*

---

## II. DANH SÁCH 30 Ý TƯỞNG GIẢI PHÁP (IDEATION BANK — WEEK 4 PRACTICE)

Phục vụ bài tập Week 4 trên Moodle ("The team ideates at least 30 ideas which can potentially address the needs"):

```
NHÓM A: Ý TƯỞNG CHO MODULE 1 (HR CASE & TICKETING)
1. Quét mã QR dán tại xưởng mở trực tiếp form không cần gõ URL.
2. Tự động sinh mã Ref Code ngẫu nhiên dễ nhớ (ví dụ: #TKT-1024).
3. Đếm ngược SLA bằng đồng hồ thời gian thực đổi màu (Xanh -> Vàng -> Đỏ).
4. Phân luồng riêng cho "Quy tắc ứng xử" ẩn danh hoàn toàn với HR thông thường.
5. Cho phép đính kèm ảnh chụp màn hình chấm công hoặc phiếu lương bị lỗi.
6. Popup đánh giá 1-5 sao bắt buộc sau khi ticket chuyển sang Closed.
7. Khóa không cho phép mở lại ticket đã đóng để tránh kéo dài vô tận.
8. Gửi thông báo chuông (Notification) khi HR có tin nhắn phản hồi mới.

NHÓM B: Ý TƯỞNG CHO MODULE 3 (AI CHATBOT)
9. Nạp tài liệu quy định an toàn nhà thầu vào mô hình RAG nhúng vector.
10. Tối ưu thời gian sinh phản hồi của Chatbot trong vòng 3-4 giây.
11. Hiển thị nguồn văn bản và số trang tham chiếu dưới mỗi câu trả lời.
12. Cung cấp các nút bấm câu hỏi gợi ý nhanh (Quick Prompts) cho công nhân.
13. Nút bấm "Tạo Ticket HR từ câu hỏi này" khi bot không tìm thấy đáp án.
14. Bộ lọc kiểm tra ngày hết hạn của văn bản để không trích dẫn quy chế cũ.

NHÓM C: Ý TƯỞNG CHO MODULE 4 (TIN TỨC & CHÍNH SÁCH)
15. Quy trình duyệt 2 bước: Digital Admin soạn -> Trưởng phòng duyệt.
16. Gắn tag ngày hiệu lực (Valid Date) và ngày hết hạn (Expired Date).
17. Tự động di chuyển văn bản hết hạn vào mục "Lưu trữ tra cứu".
18. Banner thông báo khẩn cấp từ Ban Giám đốc ghim cố định đầu trang.
19. Nút "Đã đọc thông báo" để HR đo lường tỷ lệ tiếp cận của công nhân.
20. Bộ lọc tin tức theo phòng ban (An toàn, Nhân sự, Kỹ thuật).

NHÓM D: Ý TƯỞNG CHO MODULE 2 (TUYỂN DỤNG NỘI BỘ)
21. Bảng tin các vị trí tuyển dụng nội bộ kèm hạn chót nộp hồ sơ.
22. Nút "Nộp đơn chuyển phòng ban" một chạm trực tiếp đến Recruiter.
23. Form giới thiệu ứng viên bên ngoài đơn giản (Tên, SĐT, đính kèm file CV).
24. Thanh trạng thái hồ sơ tuyển dụng (Đã nhận -> Phỏng vấn -> Hoàn tất).

NHÓM E: Ý TƯỞNG CHO MODULE 5 & 6 (SINH NHẬT & TRI ÂN)
25. Widget hiển thị danh sách sinh nhật nhân viên trong tuần/tháng.
26. Phân tách rõ ràng giữa Thẻ chúc mừng Public và Thẻ riêng tư Private.
27. Bộ mẫu thiệp cảm ơn theo chủ đề (Hỗ trợ kỹ thuật, Tinh thần đồng đội).
28. Bảng vinh danh (Recognition Wall) hiển thị các thiệp cảm ơn xuất sắc.
29. Nút thả cảm xúc (Like, Heart, Clap) trên bảng vinh danh để tạo tương tác.
30. Digital Admin kiểm duyệt ngôn từ trước khi thiệp được xuất hiện trên Wall.
```
