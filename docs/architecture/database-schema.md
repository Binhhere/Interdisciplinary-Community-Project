# TÀI LIỆU ĐẶC TẢ CƠ SỞ DỮ LIỆU & QUY CHUẨN RIÊNG TƯ (DATABASE SPECIFICATION)
*Cổng thông tin nội bộ Công ty TNHH Cà phê iLD Việt Nam (iLD Coffee Vietnam Limited)*
*Môn học: ICPC 200 - Dự án liên ngành (EIU)*

---

## 1. TỔNG QUAN HỆ THỐNG DỮ LIỆU & MODULE CREMA

Hệ thống cơ sở dữ liệu iLD Together được thiết kế theo chuẩn quan hệ (Relational DB / PostgreSQL compatible) phục vụ 4 nhóm chức năng cốt lõi:
1. Quản lý Nhân sự & Phân quyền tổ chức (`people`, `departments`).
2. Tiếp nhận & Xử lý Yêu cầu Nhân sự (`tickets`, `ticket_history`, `ticket_messages`).
3. Truyền thông Nội bộ & Văn bản Quy định (`news`, `documents`, `clauses`).
4. **Trợ lý Tra cứu Quy định An toàn HSE Crema (`crema_conversations`, `crema_messages`).**

Tài liệu này đặc tả chi tiết 2 bảng mới phục vụ tính năng **Lịch sử hội thoại & Lưu trữ tương tác Crema**, đảm bảo quy chuẩn bảo mật học thuật và nguyên tắc quyền riêng tư tuyệt đối (Zero Cross-Access).

---

## 2. SƠ ĐỒ THỰC THỂ QUAN HỆ (ERD - MERMAID DIAGRAM)

```mermaid
erDiagram
    PEOPLE ||--o{ CREMA_CONVERSATIONS : "owns (strictly private)"
    CREMA_CONVERSATIONS ||--|{ CREMA_MESSAGES : "contains (cascade delete)"
    DOCUMENTS ||--o{ CLAUSES : "contains"
    DOCUMENTS ||--o{ CREMA_MESSAGES : "referenced in citations"

    PEOPLE {
        uuid id PK
        string code "Mã nhân viên (ILD-001...)"
        string name "Họ và tên kỹ sư"
        string role "Vai trò hệ thống"
        string department "Phân xưởng / Phòng ban"
    }

    CREMA_CONVERSATIONS {
        uuid id PK
        uuid user_id FK "Chủ sở hữu cuộc trò chuyện"
        varchar_80 title "Tiêu đề hội thoại (5 từ đầu)"
        boolean is_renamed "Cờ đã đổi tên thủ công"
        boolean is_pinned "Cờ ghim lên đầu danh sách"
        timestamptz pinned_at "Thời điểm ghim"
        timestamptz created_at "Thời điểm tạo"
        timestamptz updated_at "Thời điểm cập nhật gần nhất"
    }

    CREMA_MESSAGES {
        uuid id PK
        uuid conversation_id FK "Thuộc cuộc trò chuyện"
        varchar_20 role "'user' hoặc 'assistant'"
        text content "Nội dung tin nhắn"
        integer image_count "Số lượng ảnh đính kèm (không lưu ảnh gốc)"
        varchar_20 kind "Phân loại: answer, unknown, refusal, sensitive"
        jsonb citations "Trích dẫn điều khoản quy chế (JSON)"
        timestamptz created_at "Thời điểm gửi tin"
    }

    DOCUMENTS {
        string id PK "Mã văn bản (ATLD-QD-01...)"
        string title "Tên quy chế / quy định"
        string status "'active' hoặc 'expired'"
        date effective "Ngày bắt đầu hiệu lực"
        date expires "Ngày hết hạn hiệu lực"
    }

    CLAUSES {
        string id PK "Mã điều khoản (4.2, 6.1...)"
        string document_id FK "Thuộc văn bản"
        string code "Số hiệu điều khoản"
        string title "Tiêu đề điều khoản"
        integer page "Số trang trong tệp PDF"
    }
```

---

## 3. CHI TIẾT CÁC BẢNG DỮ LIỆU MỚI (DATA DICTIONARY)

### 3.1. Bảng `crema_conversations` (Lưu trữ Cuộc trò chuyện)

Bảng quản lý siêu dữ liệu của từng phiên trò chuyện giữa kỹ sư và Trợ lý AI Crema.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | Diễn giải |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | `gen_random_uuid()` | Định danh duy nhất của cuộc trò chuyện. |
| `user_id` | `UUID` / `VARCHAR(32)` | `NOT NULL, REFERENCES people(id)` | None | Định danh kỹ sư sở hữu cuộc trò chuyện. |
| `title` | `VARCHAR(80)` | `NOT NULL` | `'Hội thoại mới'` | Tiêu đề hiển thị (mặc định lấy 5 từ đầu của tin nhắn đầu tiên, tối đa 40 ký tự; khi đổi tên tối đa 80 ký tự). |
| `is_renamed` | `BOOLEAN` | `NOT NULL` | `FALSE` | Cờ đánh dấu người dùng đã chủ động đổi tên; nếu `TRUE`, hệ thống không tự động ghi đè tên. |
| `is_pinned` | `BOOLEAN` | `NOT NULL` | `FALSE` | Đánh dấu hội thoại được ghim cố định lên đầu danh sách. |
| `pinned_at` | `TIMESTAMPTZ` | `NULLABLE` | `NULL` | Thời điểm thực hiện ghim (dùng để sắp xếp các mục ghim). |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | Thời điểm tạo cuộc hội thoại (khi gửi tin nhắn đầu tiên). |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | Thời điểm có tin nhắn mới hoặc chỉnh sửa gần nhất. |

### 3.2. Bảng `crema_messages` (Lưu trữ Chi tiết Tin nhắn)

Bảng lưu trữ từng lượt hỏi - đáp trong cuộc trò chuyện, kèm theo siêu dữ liệu trích dẫn quy chế an toàn HSE.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Giá trị mặc định | Diễn giải |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | `gen_random_uuid()` | Định danh duy nhất của tin nhắn. |
| `conversation_id` | `UUID` | `NOT NULL, REFERENCES crema_conversations(id) ON DELETE CASCADE` | None | Khóa ngoại trỏ về cuộc trò chuyện cha. Xóa hội thoại tự động xóa toàn bộ tin nhắn. |
| `role` | `VARCHAR(20)` | `NOT NULL, CHECK (role IN ('user', 'assistant'))` | None | Vai trò phát ngôn: người dùng (`user`) hoặc trợ lý (`assistant`). |
| `content` | `TEXT` | `NOT NULL` | None | Nội dung văn bản câu hỏi hoặc câu trả lời. |
| `image_count` | `INTEGER` | `NOT NULL` | `0` | Số lượng hình ảnh đính kèm trong lượt hỏi của kỹ sư. Hệ thống **tuyệt đối không lưu trữ dữ liệu ảnh nhị phân/base64** nhằm bảo mật sơ đồ dây chuyền sản xuất nhà máy và bảo vệ quyền riêng tư. Chỉ lưu số lượng ảnh phục vụ hiển thị nhãn trạng thái lịch sử `Đã đính kèm N ảnh (không lưu)`. |
| `kind` | `VARCHAR(20)` | `CHECK (kind IN ('answer', 'unknown', 'refusal', 'sensitive'))` | `'answer'` | Phân loại ngữ cảnh phản hồi của Crema: chuẩn quy chế, chưa có dữ liệu, ngoài phạm vi HSE, nhạy cảm. |
| `citations` | `JSONB` | `NULLABLE` | `NULL` | Cấu trúc JSON chứa trích dẫn điều khoản: `{"docId": "ATLD-QD-01", "docName": "...", "clauseId": "4.2", "code": "Điều 4.2", "title": "...", "page": 7}`. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | Thời điểm tạo tin nhắn. |

---

## 4. NGUYÊN TẮC BẢO MẬT & CHÍNH SÁCH QUYỀN RIÊNG TƯ (ROW-LEVEL SECURITY - RLS)

### 4.1. Nguyên tắc Quyền riêng tư Tuyệt đối (Zero Cross-Access)
1. **Quyền sở hữu cá nhân độc quyền:** 
   - Mọi cuộc trò chuyện Crema là không gian nghiên cứu và hỏi đáp an toàn cá nhân của từng kỹ sư.
   - **Chỉ duy nhất người tạo (`auth.uid() == user_id`) có quyền `SELECT`, `INSERT`, `UPDATE`, `DELETE`.**
2. **Quy tắc cách ly cấp quản lý:**
   - **Trưởng phòng Nhân sự (HR Manager) và Tổng Giám đốc (General Director) TUYỆT ĐỐI KHÔNG CÓ QUYỀN xem, đọc, hay tra cứu lịch sử hội thoại Crema của kỹ sư.**
   - Bộ phận HR chỉ nhận thông tin tổng hợp gián tiếp dưới dạng câu hỏi không định danh trong FAQ Backlog (`kind === 'unknown'`) nhằm mục đích bổ sung văn bản quy định.
3. **Xóa triệt để (Hard Delete):**
   - Hành động xóa cuộc trò chuyện thực hiện xóa vĩnh viễn (Hard Delete) bản ghi trong cơ sở dữ liệu và kích hoạt `CASCADE DELETE` toàn bộ tin nhắn liên quan, không giữ lại bản sao trên hệ thống.

### 4.2. Khai báo Chính sách PostgreSQL RLS mẫu

```sql
-- Kích hoạt RLS cho 2 bảng Crema
ALTER TABLE crema_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE crema_messages ENABLE ROW LEVEL SECURITY;

-- 1. Chính sách cho bảng crema_conversations: Chỉ chủ sở hữu được truy cập
CREATE POLICY crema_conversations_owner_policy ON crema_conversations
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 2. Chính sách cho bảng crema_messages: Dựa trên quyền sở hữu hội thoại cha
CREATE POLICY crema_messages_owner_policy ON crema_messages
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM crema_conversations c
            WHERE c.id = crema_messages.conversation_id
            AND c.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM crema_conversations c
            WHERE c.id = crema_messages.conversation_id
            AND c.user_id = auth.uid()
        )
    );
```

### 4.3. Nguyên tắc Xử lý & Không lưu trữ Hình ảnh (Zero Image Retention Policy)
1. **Không lưu trữ ảnh gốc trong cơ sở dữ liệu (Database) hay bộ nhớ dài hạn (LocalStorage):** Dữ liệu ảnh nhị phân chỉ tồn tại tạm thời trong bộ nhớ RAM của phiên duyệt web hiện tại để phục vụ việc trích xuất mô tả ngữ cảnh an toàn. Khi tải lại trang hoặc xem lại hội thoại cũ, hệ thống chỉ hiển thị nhãn `Đã đính kèm N ảnh (không lưu)`.
2. **Tự động loại bỏ metadata EXIF và GPS:** Trước khi xử lý, hình ảnh được vẽ lại qua Canvas API của trình duyệt và xuất sang định dạng JPEG, triệt tiêu 100% tọa độ địa lý, thiết bị chụp và siêu dữ liệu nhạy cảm.
3. **Không ghi dữ liệu ảnh vào Log:** Hệ thống nghiêm cấm ghi chuỗi nhị phân, Base64 hay URL tệp ảnh vào log ứng dụng nhằm tuân thủ bảo mật thông tin nhà máy.

---

## 5. CƠ CHẾ LƯU TRỮ VÀ KHÔI PHỤC Ở CHẾ ĐỘ MOCK PROTOTYPE

Ở phiên bản Interactive Web Prototype (`index.demo.html`), dữ liệu được quản lý đồng bộ với `localStorage` qua khóa `ild-together-data`:
- `db.cremaConversations`: Danh sách các cuộc hội thoại, lọc chặt chẽ theo `state.userId`. Khi đổi vai (An, Mai Phương, Chị Yến, Anh Dũng), hệ thống chỉ tải hội thoại thuộc quyền sở hữu của vai đó.
- `db.cremaMessages`: Danh sách tin nhắn thuộc các hội thoại, bảo đảm tính toàn vẹn khi tải lại trang (reload) hoặc truy cập trực tiếp qua đường dẫn con `#chatbot/[conversation-id]`.
- Khi một văn bản nguồn đã hết hiệu lực theo thời gian (`expires < ENV.businessDate`), trích dẫn trong hội thoại cũ tự động được gắn huy hiệu cảnh báo *"Văn bản này đã hết hiệu lực"* mà không làm thay đổi nội dung văn bản lịch sử.
