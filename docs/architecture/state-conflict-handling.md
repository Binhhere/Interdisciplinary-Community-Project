================================================================================
TRANH CHẤP TRẠNG THÁI (STATE INCONSISTENCY / CONFLICT)
VÀ ĐỀ XUẤT XỬ LÝ CHUẨN TỪ GÓC NHÌN DEVELOPER
================================================================================

1. BẢN CHẤT TRANH CHẤP TRẠNG THÁI LÀ GÌ?
--------------------------------------------------------------------------------
Tranh chấp trạng thái xảy ra khi một đối tượng dữ liệu (ở đây là Ticket) bị thay đổi trạng thái bởi một bên, trong khi bên còn lại vẫn đang thao tác trên giao diện dựa vào trạng thái cũ chưa được làm mới.

Ví dụ thực tế trong quy trình iLD Coffee:
- Tình huống 1 (Người gửi rút/hủy phiếu):
  Kỹ sư xưởng gửi phiếu thắc mắc về chấm công. 5 phút sau phát hiện mình nhìn nhầm bảng công nên bấm nút "Hủy phiếu / Rút yêu cầu".
  Đúng lúc đó, chuyên viên HR đang mở sẵn phiếu đó từ trước (trên màn hình HR vẫn hiện chữ "Đang mở"). HR cặm cụi gõ trả lời rồi bấm nút "Gửi phản hồi và Giao việc".
  => Nếu không kiểm tra, hành động của HR sẽ làm "sống lại" một cái vé đã bị người dùng hủy bỏ!
- Tình huống 2 (Thay đổi mức độ bảo mật/chuyển quyền):
  Trưởng phòng HR (Chị Yến) phát hiện vé này có dấu hiệu tố giác nhạy cảm nên chuyển vé sang chế độ "Ẩn danh / Bảo mật cấp cao" (chỉ Chị Yến và Tổng Giám đốc xem).
  Trong lúc đó, một chuyên viên HR bình thường đang mở vé đó từ trước và cố gắng gán cho một người khác.

2. ĐỀ XUẤT GIẢI PHÁP CHUẨN MỰC TỪ GÓC NHÌN DEV (ĐỂ TRAO ĐỔI VỚI GIÁO VIÊN / TRẢ LỜI PHỎNG VẤN)
--------------------------------------------------------------------------------

Giải pháp 1: Kiểm tra trạng thái trước khi biến đổi (Pre-mutation State Validation)
- Mọi API xử lý ở Backend (assign, reply, close, change_status) đều KHÔNG ĐƯỢC tin tưởng trạng thái mà client gửi lên.
- Trước khi thực thi bất kỳ thao tác nào, Backend phải đọc trạng thái mới nhất từ Database:
  Ví dụ:
  if (current_ticket.status === 'cancelled' || current_ticket.status === 'done') {
      return reject({
          code: 'STATE_CONFLICT',
          message: 'Phiếu này đã được người gửi hủy bỏ hoặc đã khóa.'
      });
  }

Giải pháp 2: Xử lý giao diện thông minh, không gây ức chế (User-Friendly Toast & Auto-Sync)
- Khi Backend trả về lỗi `STATE_CONFLICT`, Frontend không hiện popup lỗi khô khan hay văng lỗi 500.
- Frontend hiển thị một Toast thông báo rõ ràng:
  "Phiếu này vừa được cập nhật trạng thái mới. Hệ thống đang tự động tải lại thông tin mới nhất."
- Giao diện tự động fetch lại dữ liệu mới của ticket và cập nhật lại màn hình (các nút thao tác cũ sẽ tự ẩn đi).

Giải pháp 3: Bảo toàn nội dung đang gõ dở (Draft Preservation)
- Trường hợp HR đã gõ một đoạn văn bản dài trong ô phản hồi:
  Hệ thống tuyệt đối không xóa sạch đoạn chữ đó khi reload lại vé.
  Nội dung đang gõ được lưu tạm vào localStorage/State nháp để HR có thể sao chép lại hoặc lưu trữ vào ghi chú nội bộ, tránh lãng phí công sức làm việc.
