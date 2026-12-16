================================================================================
VẤN ĐỀ RELOAD DỮ LIỆU, XUNG ĐỘT KHI NHIỀU NGƯỜI CÙNG CLICK (RACE CONDITION)
VÀ GIẢI PHÁP ĐỒNG BỘ THỜI GIAN THỰC (REAL-TIME ARCHITECTURE)
================================================================================

1. BỐI CẢNH VẤN ĐỀ (PROBLEM STATEMENT)
--------------------------------------------------------------------------------
Trong môi trường văn phòng nhân sự (HR) của iLD Coffee:
- Có nhiều chuyên viên HR cùng đăng nhập vào hệ thống cổng thông tin cùng một thời điểm.
- Khi một công nhân/kỹ sư nhà máy gửi một phiếu thắc mắc (ticket) mới lên hệ thống (ví dụ: thắc mắc về tiền lương, phụ cấp ca đêm), phiếu này mang trạng thái ban đầu là "Mới tạo" (new) và chưa có người tiếp nhận (assignee = null).
- Phiếu này xuất hiện đồng thời trên danh sách vé của tất cả các chuyên viên HR.
- Tình huống phát sinh: Cả 2 chuyên viên HR (A và B) cùng mở danh sách vé, cùng thấy ticket này lúc 09:00:00.
  + Chuyên viên A bấm nút "Nhận xử lý" vào lúc 09:00:02.
  + Chuyên viên B cũng bấm nút "Nhận xử lý" vào lúc 09:00:03 (hoặc gần như đồng thời).

2. BẢN CHẤT KỸ THUẬT & CÂU HỎI VỀ RELOAD
--------------------------------------------------------------------------------
Câu hỏi đặt ra:
"Nếu người A đã nhận vé và đẩy dữ liệu lên version 2, nhưng người B vẫn đang để màn hình ở version 1, thì người B vẫn bấm được sao? Hệ thống có phải reload liên tục mỗi vài giây không?"

Câu trả lời chuyên môn:
Nếu chỉ dựa vào việc reload trang (F5 hoặc polling định kỳ), hệ thống sẽ luôn có một khoảng trễ (lag window). Nếu người B bấm đúng vào khoảng trễ đó, lỗi sẽ xảy ra nếu không có cơ chế bảo vệ.
Do đó, kiến trúc phần mềm chuẩn doanh nghiệp phải kết hợp 2 LỚP BẢO VỆ song hành:

LỚP 1: BẢO VỆ TẠI TẦNG DATABASE - KHÓA LẠC QUAN (OPTIMISTIC LOCKING)
- Mỗi bản ghi ticket trong Cơ sở dữ liệu (PostgreSQL/MySQL) có một trường số hiệu phiên bản `version` (bắt đầu bằng 1) hoặc trường thời gian `updated_at`.
- Khi chuyên viên A mở vé, máy của A đọc được: { id: 101, version: 1, status: 'new' }.
- Khi chuyên viên B mở vé, máy của B cũng đọc được: { id: 101, version: 1, status: 'new' }.
- Chuyên viên A bấm "Nhận xử lý" trước:
  Backend gửi câu lệnh SQL:
  `UPDATE tickets SET assignee = 'HR_A', status = 'assigned', version = 2 WHERE id = 101 AND version = 1;`
  => Câu lệnh thành công (1 row affected). Dữ liệu trong DB cập nhật: version = 2.
- Chuyên viên B bấm "Nhận xử lý" sau:
  Backend gửi câu lệnh SQL:
  `UPDATE tickets SET assignee = 'HR_B', status = 'assigned', version = 2 WHERE id = 101 AND version = 1;`
  => Database kiểm tra điều kiện `WHERE version = 1`, nhưng trong DB hiện tại version đã là 2!
  => Không có dòng nào được cập nhật (0 rows affected).
  => Backend lập tức CHẶN ĐỨNG yêu cầu của B, hoàn toàn không có chuyện người B ghi đè dữ liệu của người A.
  => Backend trả về thông báo lỗi logic: "Phiếu này vừa được [Chuyên viên A] tiếp nhận."

LỚP 2: ĐỒNG BỘ GIAO DIỆN THEO THỜI GIAN THỰC (REAL-TIME SYNC QUA WEBSOCKET / SSE)
- Để người B không phải bấm một nút vô ích rồi mới nhận thông báo lỗi, giao diện cần được cập nhật ngay lập tức mà không cần người dùng tự bấm F5:
  + Khi Chuyên viên A bấm nhận vé thành công, Server phát ngay một sự kiện (Event) qua kênh WebSocket hoặc Server-Sent Events (SSE):
    `event: 'ticket_assigned', payload: { id: 101, assignee: 'Mai Phương', status: 'assigned' }`
  + Mọi trình duyệt của các HR khác (trong đó có máy của B) đang mở trang đó lập tức nhận được tín hiệu này trong vòng 50–100 mili-giây:
    - Màu trạng thái của ticket tự động đổi từ Xanh dương (Mới tạo) sang Tím (Đã giao cho Mai Phương).
    - Nút "Nhận xử lý" trên màn hình của B tự động mờ đi (disabled) hoặc chuyển thành nhãn "Đang xử lý bởi Mai Phương".
  + Nhờ đó, người B nhìn thấy thay đổi ngay lập tức trên màn hình và không bấm trùng nữa.

3. TỔNG KẾT ĐỂ TRẢ LỜI PHỎNG VẤN
--------------------------------------------------------------------------------
"Hệ thống kết hợp cả 2 giải pháp:
- Ở tầng giao diện (Frontend): Sử dụng kết nối thời gian thực WebSocket để đồng bộ trạng thái ngay trong 0.1 giây, giúp nhân sự thấy ngay vé đã có người nhận mà không cần chờ reload trang.
- Ở tầng cơ sở dữ liệu (Backend/DB): Áp dụng Khóa lạc quan (Optimistic Locking) dựa trên trường version để chặn đứng việc ghi đè dữ liệu nếu có trường hợp 2 người click trùng một tích tắc."
