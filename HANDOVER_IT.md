# Tài liệu bàn giao kỹ thuật cho bộ phận IT (iLD Together Portal & Crema RAG)

Tài liệu này tóm tắt cấu trúc triển khai, cấu hình biến môi trường, lưu ý lưu trữ bền vững, chuyển đổi nhà cung cấp AI, các ràng buộc pháp lý Việt Nam và EU, cùng mô hình mối đe dọa thực tế ở tầng ứng dụng cho nguyên mẫu iLD Together Portal.

## 1. Tổng quan triển khai (Local, Docker, Railway)

Hệ thống gồm hai dịch vụ tách biệt:

1. Cổng thông tin nội bộ (`apps/portal`): chạy bằng Node.js >= 20 (`apps/portal/server.mjs`), phục vụ tệp tĩnh biên dịch từ `apps/portal/src/` cùng API trạng thái `/api/portal/*`, xác thực `/api/portal-auth/*` và proxy sang Crema AI `/api/crema/*`.
2. Dịch vụ hỏi đáp quy chế Crema RAG (`apps/crema-rag`): chạy bằng Python 3.12 và FastAPI (`uvicorn src.server:app`), cung cấp truy xuất quy định HR và HSE có trích dẫn kèm FAQ Backlog đạt k-anonymity.

### Chạy cục bộ (Local)

```powershell
# 1. Biên dịch gói giao diện đơn tệp cho Portal
python apps/portal/build.py

# 2. Bản demo với dữ liệu mẫu trên loopback
$env:PORTAL_DEMO_AUTH = '1'
node apps/portal/server.mjs

# 3. Chạy máy chủ Crema RAG trong cửa sổ khác, từ thư mục gốc
Set-Location apps/crema-rag
pip install -r requirements.txt
uvicorn src.server:app --host 127.0.0.1 --port 7860
```

Khi chạy cục bộ, đặt `CREMA_BACKEND_URL=http://127.0.0.1:7860` và khớp giá trị `CREMA_HR_API_KEY` (phía Portal) với `HR_API_KEY` (phía Crema RAG).

Máy chủ demo mở tại `http://127.0.0.1:3000` và lưu dữ liệu mẫu dưới `.demo-auth` trong `PORTAL_DATA_DIR`. Để thử đăng nhập cá nhân, dừng máy chủ demo rồi chạy các lệnh dưới đây từ thư mục gốc. Dùng mã nhân viên hoặc tên đăng nhập của tài khoản cần cấp mật khẩu.

```powershell
$env:PORTAL_DEMO_AUTH = '0'
node apps/portal/server/provision-credential.server.mjs ILD-001
node apps/portal/server.mjs
```

Lệnh cấp mật khẩu ghi vào `PORTAL_DATA_DIR` của phiên làm việc. Dùng một cửa sổ terminal tương tác để nhập mật khẩu riêng cho từng người. Khi cần cấp lại, IT đặt lại mật khẩu trong IT Console, hoàn tất Dual-Control cho vai trò nhạy cảm, rồi dừng máy chủ và chạy lại lệnh cấp mật khẩu. Thao tác đặt lại thu hồi các phiên hiện tại.

Khi bật chế độ thiết bị dùng chung, Portal kết thúc phiên hiện tại và yêu cầu đăng nhập lại. Phiên dùng chung không được khôi phục sau khi tải lại trang.

Bản tĩnh Netlify phục vụ tài nguyên giao diện. Luồng đăng nhập cá nhân, tra cứu phiếu và chức năng Crema dành riêng cho HR cần máy chủ Portal Node có kho trạng thái.

### Chạy bằng Docker (`apps/crema-rag/Dockerfile`)

`apps/crema-rag/Dockerfile` dựng trên `python:3.12-slim`, mở cổng `7860` và khởi chạy `uvicorn src.server:app --host 0.0.0.0 --port ${PORT:-7860}`. Cần gắn volume bền vững vào `/app/data` để giữ lại tệp tài liệu đã nạp (`data/ingested`), bộ nhớ vector (`data/cache`) và tệp SQLite (`data/crema_backlog.db`).

```bash
docker build -t ild-crema-rag ./apps/crema-rag
docker run -d --name ild-crema-rag -p 7860:7860 \
  --env-file ./crema.prod.env \
  -v ild_crema_data:/app/data \
  ild-crema-rag
```

### Triển khai trên Railway (`apps/portal`)

Cấu hình `apps/portal/railway.json` dùng lệnh `node server.mjs` và kiểm tra sức khỏe tại `/healthz`. Khi thiết lập dịch vụ Railway với Root Directory `/apps/portal`:

1. Đặt `NODE_ENV=production` và cấu hình `PORTAL_DATA_DIR`, `CREMA_BACKEND_URL` cùng `CREMA_HR_API_KEY`. Cấp mật khẩu cá nhân vào đúng volume trước khi mở quyền truy cập.
2. Kiểm tra `targetPort` trên domain Railway khớp với cổng `PORT` mà Railway cấp (thường là `8080`) để tránh lỗi `502 Bad Gateway`.

## 2. Cảnh báo bắt buộc về Railway Persistent Volume (`PORTAL_DATA_DIR`)

Mặc định, `apps/portal/server.mjs` lưu toàn bộ trạng thái máy chủ (`portal-state.json`: tài khoản, phiếu HR, phiên chat HR, yêu cầu duyệt Dual-Control, cấu hình và nhật ký kiểm toán) vào thư mục `apps/portal/.portal-data` nằm ngay trong container.

Trên Railway (hoặc Docker không gắn volume), hệ thống tệp của container là lưu trữ tạm thời (ephemeral). Mỗi lần redeploy hoặc khởi động lại container, toàn bộ tệp JSON cục bộ sẽ bị đặt lại về dữ liệu khởi tạo ban đầu.

Trước khi dùng với dữ liệu thật, bộ phận IT bắt buộc thực hiện một trong hai phương án sau:

1. Gắn Railway Persistent Volume (ví dụ gắn tại `/data`) và đặt biến môi trường `PORTAL_DATA_DIR=/data`, đồng thời thiết lập lịch sao lưu định kỳ ra kho lưu trữ ngoài.
2. Thay lớp lưu trữ trong `apps/portal/server/portal-store.server.mjs` bằng cơ sở dữ liệu PostgreSQL quản trị (có TLS và sao lưu hằng ngày) để hỗ trợ vận hành dài hạn.

## 3. Chuyển `.env` từ Google Gemini sang Azure OpenAI (`gpt-6-luna`)

Bản nguyên mẫu mặc định dùng Google Gemini (`gemini-3.5-flash-lite` và `gemini-embedding-001` 768 chiều). Khi chuyển sang vận hành chính thức trong tenant Microsoft của iLD Coffee, bộ phận IT chỉ cần cập nhật tệp `.env` của `apps/crema-rag` theo đúng biến trong `apps/crema-rag/.env.example`:

```env
CREMA_LLM_PROVIDER=azure_openai
AZURE_OPENAI_ENDPOINT=https://<ten-resource-foundry>.openai.azure.com
AZURE_OPENAI_API_KEY=<khoa-api-doanh-nghiep>
AZURE_OPENAI_API_VERSION=2024-10-21
AZURE_OPENAI_CHAT_DEPLOYMENT=gpt-6-luna
AZURE_OPENAI_EMBED_DEPLOYMENT=text-embedding-3-small
AZURE_OPENAI_EMBED_DIM=1536
AZURE_OPENAI_DATA_ZONE=EU Data Zone
```

Các lưu ý kỹ thuật khi chuyển đổi:

1. Deployment mục tiêu là `gpt-6-luna` trong vùng `EU Data Zone`, có mốc ngừng hỗ trợ dự kiến (retirement date) vào ngày `2028-03-11`. Bộ phận IT cần theo dõi lộ trình vòng đời model trên Microsoft Foundry trước mốc này để chuẩn bị bản kế nhiệm.
2. Không sử dụng lại các thế hệ model đã cũ hoặc sắp ngừng hỗ trợ gồm `gpt-4o-mini`, `gpt-4.1-mini`, `gpt-5-nano`, và `gpt-5-mini`.
3. Khi chuyển từ `gemini-embedding-001` (768 chiều) sang `text-embedding-3-small` (1536 chiều), xóa bộ nhớ đệm vector cũ trong `apps/crema-rag/data/cache/` rồi khởi động lại dịch vụ để hệ thống lập lại chỉ mục đồng nhất 1536 chiều.

## 4. Giới hạn pháp lý đối với gói Gemini miễn phí

Gói Google Gemini miễn phí (`gemini-3.5-flash-lite`) chỉ được phép dùng với dữ liệu giả lập hoặc văn bản quy định công khai phục vụ thử nghiệm. Không đưa dữ liệu nhân sự thật, thông tin sức khỏe, khiếu nại hay nội dung định danh cá nhân qua gói miễn phí.

Khi vận hành chính thức với dữ liệu thật của ~110 kỹ sư và nhân sự nhà máy, doanh nghiệp bắt buộc dùng gói trả phí có Thỏa thuận Xử lý Dữ liệu (DPA), cụ thể là Azure OpenAI trong tenant Microsoft của iLD Coffee (`EU Data Zone`) hoặc Google Vertex AI trả phí.

## 5. Lưu ý tuân thủ Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP

Khi xử lý dữ liệu cá nhân của nhân sự tại Việt Nam và kết nối tới hạ tầng đám mây hoặc API AI đặt ở nước ngoài (bao gồm `EU Data Zone`), bộ phận IT và pháp chế cần lưu ý:

1. Doanh nghiệp phải lập và nộp Hồ sơ đánh giá tác động chuyển dữ liệu cá nhân ra nước ngoài trong vòng 60 ngày kể từ ngày tiến hành chuyển hoặc xử lý dữ liệu xuyên biên giới theo Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và Nghị định 356/2025/NĐ-CP.
2. Dù pháp luật có thảo luận phạm vi ngoại lệ hẹp cho việc lưu trữ dữ liệu nhân sự nội bộ trên nền tảng đám mây doanh nghiệp, việc gửi câu hỏi (prompt) hoặc dữ liệu mô tả tình huống nhân sự ra API mô hình ngôn ngữ ở nước ngoài vẫn cần bộ phận pháp chế của iLD Coffee thẩm định bằng văn bản trước khi triển khai thực tế.

## 6. Mô hình mối đe dọa thực tế ở tầng ứng dụng

Các biện pháp bảo mật hiện có trong nguyên mẫu giúp kiểm soát chặt luồng nghiệp vụ ở tầng ứng dụng (HTTP API và giao diện trình duyệt), không thay thế bảo mật hạ tầng và tổ chức:

1. Portal lưu mật khẩu dưới dạng scrypt và lưu bản băm của mã phiên ngẫu nhiên. Cookie phiên dùng `HttpOnly`, `SameSite=Lax` và thêm `Secure` qua HTTPS. Máy chủ kiểm tra tài khoản và vai trò khi nhận yêu cầu. Người quản trị ổ đĩa vẫn có thể đọc nội dung phiếu và dữ liệu thô trong `portal-state.json` hoặc SQLite, vì vậy cần kiểm soát quyền vào máy chủ và volume.
2. Bộ lọc khử dữ liệu định danh (PII scrubbing) bằng biểu thức chính quy trước khi gửi sang LLM hoạt động theo quy tắc heuristic. Công cụ này giúp giảm rủi ro rò rỉ số điện thoại, email hoặc mã nhân viên, nhưng không đảm bảo che kín 100% dữ liệu cá nhân viết dưới dạng văn bản tự do.
3. Bảng đối chiếu ISO/IEC 27001, GDPR, OWASP ASVS và EU AI Act trong màn hình Quản trị IT chỉ mang tính tham chiếu kiểm soát kỹ thuật, không phải chứng nhận tuân thủ chính thức.
4. Tra cứu phiếu ẩn danh qua Portal cần phiên đăng nhập, mã phiếu và khóa tra cứu riêng. Máy chủ chỉ lưu bản băm của khóa. Người gửi có thể cấp lại khóa nếu hệ thống xác nhận được tài khoản sở hữu phiếu. Khóa cũ hết hiệu lực ngay khi cấp lại. Phiếu cũ thiếu thông tin xác nhận chủ sở hữu vẫn do HR có thẩm quyền xử lý.

## 7. Danh sách kiểm tra trước khi bàn giao (không bàn giao khóa cá nhân)

Trước khi đóng gói mã nguồn hoặc triển khai vào môi trường doanh nghiệp, xác nhận đủ các mục sau:

- [ ] Không bàn giao tệp `.env` cá nhân trong `apps/crema-rag/`, `apps/portal/` hoặc thư mục gốc.
- [ ] Không chứa khóa cá nhân `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, `GEMINI_API_KEY_3` trong mã nguồn, lịch sử cấu hình hay tài liệu.
- [ ] Dùng khóa riêng của môi trường cho `CREMA_HR_API_KEY`, `HR_API_KEY` và `ADMIN_API_KEY`. Cấp mật khẩu cá nhân cho các tài khoản cần truy cập.
- [ ] Không chuyển giao thư mục dữ liệu thử nghiệm cục bộ (`apps/portal/.portal-data/`, `apps/crema-rag/data/crema_backlog.db`).
- [ ] Đã kiểm tra cổng kiểm định `python scripts/audit/run_all_gates.py --wave all --browser` ở chế độ sạch không có `.env` và khóa thật.
- [ ] Đã gắn Persistent Volume cho `PORTAL_DATA_DIR` (hoặc chuyển sang PostgreSQL) và xác nhận giữ được trạng thái sau khi khởi động lại dịch vụ.
