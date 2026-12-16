# -*- coding: utf-8 -*-
"""
Module defining Tables 2 through 15 for ICPC 200 Final Report.
Strict rules:
1. ZERO 'công nhân', ZERO 'worker / labor / operator'.
2. ZERO shift references ('ca', '3 ca', 'ca kíp', 'ca trực', 'đổi ca', 'trưởng ca', 'shift', 'shifts').
3. ZERO hardware kiosks (100% BYOD / factory existing devices).
4. Full integration of AI FAQ Chatbot PoC.
5. Realistic Academic-Enterprise financial modeling.
"""
import docx
from docx.shared import Inches, Pt, RGBColor
from master_helpers import format_general_table, set_cell_shading

def build_table_2(doc, lang="EN"):
    table = doc.add_table(rows=6, cols=4)
    col_w = [Inches(1.5), Inches(1.5), Inches(2.0), Inches(1.5)]
    headers_en = ["Actor", "Use Case", "Business Purpose", "Expected Outcome"]
    headers_vi = ["Tác nhân", "Use Case", "Mục đích nghiệp vụ", "Kết quả mong đợi"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Operations Engineers (Plant Production)", "UC-ENG-01: Policy & Safety Search", "Instant lookup of safety regulations and plant policies on mobile.", "Zero delay; verified handbook with active revision dates."),
        ("Operations Engineers (Plant Production)", "UC-ENG-02: Ticket Submission", "Submit operational questions or grievances with optional anonymity.", "Ticket generated with unique tracking code (#TKT-XXXX)."),
        ("Operations Engineers (Plant Production)", "UC-ENG-03: Status Tracking", "Track inquiry resolution progress without management confrontation.", "Real-time updates; prompt SLA fulfillment (7-day target)."),
        ("Operations Engineers (Plant Production)", "UC-ENG-04: Peer Recognition", "Send Thank You cards and birthday wishes to factory colleagues.", "Fosters workplace camaraderie and positive morale."),
        ("Operations Engineers (Plant Production)", "UC-ENG-05: Internal Job Application", "Browse and apply for plant advancement or refer colleagues.", "Transparent career path; reduced external hiring dependency.")
    ]
    data_vi = [
        ("Kỹ sư sản xuất (Nhà máy)", "UC-ENG-01: Tra cứu chính sách & EHS", "Tra cứu tức thì các quy định an toàn và chế độ đãi ngộ trên điện thoại.", "Truy xuất nhanh; tiếp cận văn bản chính thức còn hiệu lực."),
        ("Kỹ sư sản xuất (Nhà máy)", "UC-ENG-02: Gửi ticket khiếu nại & thắc mắc", "Gửi phản ánh hoặc thắc mắc chế độ kèm chế độ ẩn danh bảo mật.", "Hệ thống cấp mã theo dõi độc nhất (#TKT-XXXX)."),
        ("Kỹ sư sản xuất (Nhà máy)", "UC-ENG-03: Tra cứu tiến độ ticket", "Theo dõi sát sao tiến độ xử lý mà không cần đối mặt trực tiếp.", "Cập nhật trạng thái thời gian thực; đảm bảo hạn SLA 7 ngày."),
        ("Kỹ sư sản xuất (Nhà máy)", "UC-ENG-04: Gửi thiệp cảm ơn (Thank You Card)", "Gửi lời cảm ơn, chúc mừng sinh nhật đến đồng nghiệp trong nhà máy.", "Thắt chặt tình đoàn kết và gắn bó nội bộ doanh nghiệp."),
        ("Kỹ sư sản xuất (Nhà máy)", "UC-ENG-05: Ứng tuyển tuyển dụng nội bộ", "Xem danh sách việc làm trống trong nhà máy và đăng ký ứng tuyển.", "Cơ hội thăng tiến minh bạch; giảm phụ thuộc tuyển dụng ngoài.")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_3(doc, lang="EN"):
    table = doc.add_table(rows=5, cols=4)
    col_w = [Inches(1.5), Inches(1.5), Inches(2.0), Inches(1.5)]
    headers_en = ["Actor", "Use Case", "Business Purpose", "Expected Outcome"]
    headers_vi = ["Tác nhân", "Use Case", "Mục đích nghiệp vụ", "Kết quả mong đợi"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Middle Management & Production Supervisors", "UC-MGT-01: Action Item Review", "Review and address department-level inquiry tickets assigned to line.", "Direct root-cause resolution of production pain-points."),
        ("Middle Management & Production Supervisors", "UC-MGT-02: Operational Feedback", "Input operational resolution feedback before closure.", "Documented resolution history in central repository."),
        ("Middle Management & Production Supervisors", "UC-MGT-03: Kudos Moderation", "Review and approve peer appreciation messages before display.", "Ensures professional, constructive workplace communication."),
        ("Middle Management & Production Supervisors", "UC-MGT-04: SLA Monitoring", "Receive early warning alerts when inquiry approaches SLA deadline.", "Prevents tickets from lingering overdue beyond 7 days.")
    ]
    data_vi = [
        ("Quản lý cấp trung & Giám sát sản xuất", "UC-MGT-01: Tiếp nhận yêu cầu nghiệp vụ", "Xem xét và xử lý các ticket phản ánh liên quan đến phân xưởng quản lý.", "Xử lý triệt để các vướng mắc phát sinh tại dây chuyền."),
        ("Quản lý cấp trung & Giám sát sản xuất", "UC-MGT-02: Cập nhật phản hồi vận hành", "Ghi nhận giải pháp và thông báo kết quả xử lý cho nhân viên.", "Lưu vết toàn bộ lịch sử giải quyết vào hệ thống tập trung."),
        ("Quản lý cấp trung & Giám sát sản xuất", "UC-MGT-03: Kiểm duyệt thiệp vinh danh", "Duyệt nội dung thiệp cảm ơn trước khi hiển thị lên bảng vinh danh.", "Đảm bảo môi trường giao tiếp văn minh, chuẩn mực."),
        ("Quản lý cấp trung & Giám sát sản xuất", "UC-MGT-04: Giám sát cảnh báo hạn SLA", "Nhận thông báo nhắc nhở tự động khi ticket sắp chạm trần 7 ngày.", "Ngăn chặn tình trạng ticket tồn đọng kéo dài quá hạn.")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_4(doc, lang="EN"):
    table = doc.add_table(rows=6, cols=4)
    col_w = [Inches(1.5), Inches(1.5), Inches(2.0), Inches(1.5)]
    headers_en = ["Actor", "Use Case", "Business Purpose", "Expected Outcome"]
    headers_vi = ["Tác nhân", "Use Case", "Mục đích nghiệp vụ", "Kết quả mong đợi"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("HR Department (Case Handlers)", "UC-HR-01: Inquiry Triaging", "Central intake, categorization, and routing of employee requests.", "Clear prioritization and assignment within 24 hours."),
        ("HR Department (Case Handlers)", "UC-HR-02: Direct Dialogue & Log", "Communicate two-way with submitter while respecting confidential anonymity.", "Clarify complex issues without revealing submitter identity."),
        ("HR Department (Case Handlers)", "UC-HR-03: Bulletin Publishing", "Broadcast company news, operational rosters, and safety alerts.", "Plant-wide reach across all manufacturing teams simultaneously."),
        ("HR Department (Case Handlers)", "UC-HR-04: Handbook Lifecycle", "Upload updated policies and set mandatory expiration dates.", "Ensures plant personnel only view currently valid policies."),
        ("HR Department (Case Handlers)", "UC-HR-05: Internal Recruitment", "Post internal vacancies and process applicant profiles.", "Accelerated internal mobility and improved staff retention.")
    ]
    data_vi = [
        ("Bộ phận Nhân sự (Nhân sự phụ trách)", "UC-HR-01: Phân loại & Điều phối ticket", "Tiếp nhận tập trung, phân loại chủ đề và điều phối giải quyết.", "Phân luồng xử lý nhanh chóng trong vòng 24 giờ."),
        ("Bộ phận Nhân sự (Nhân sự phụ trách)", "UC-HR-02: Đối thoại hai chiều & Ghi chú", "Trao đổi chi tiết với người gửi mà vẫn bảo toàn tính bảo mật ẩn danh.", "Làm rõ khúc mắc mà không làm lộ danh tính người phản ánh."),
        ("Bộ phận Nhân sự (Nhân sự phụ trách)", "UC-HR-03: Đăng tải bản tin & Thông báo", "Truyền thông tin tức, cảnh báo an toàn và lịch vận hành toàn nhà máy.", "Thông tin tiếp cận đồng bộ đến 100% nhân sự các phòng ban."),
        ("Bộ phận Nhân sự (Nhân sự phụ trách)", "UC-HR-04: Quản lý vòng đời chính sách", "Cập nhật sổ tay chính sách và thiết lập ngày hết hiệu lực bắt buộc.", "Đảm bảo nhân sự luôn tra cứu đúng văn bản đang có hiệu lực."),
        ("Bộ phận Nhân sự (Nhân sự phụ trách)", "UC-HR-05: Quản trị tuyển dụng nội bộ", "Đăng thông báo tuyển dụng và quản lý danh sách hồ sơ ứng tuyển.", "Thúc đẩy luân chuyển nội bộ, tăng tỷ lệ gắn bó của nhân sự.")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_5(doc, lang="EN"):
    table = doc.add_table(rows=5, cols=4)
    col_w = [Inches(1.5), Inches(1.5), Inches(2.0), Inches(1.5)]
    headers_en = ["Actor", "Use Case", "Business Purpose", "Expected Outcome"]
    headers_vi = ["Tác nhân", "Use Case", "Mục đích nghiệp vụ", "Kết quả mong đợi"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Executive Leadership (HRM & GD)", "UC-EXEC-01: Whistleblowing Resolution", "Exclusive handling of sensitive workplace grievances.", "Highest confidentiality; direct executive corrective action."),
        ("Executive Leadership (HRM & GD)", "UC-EXEC-02: Workforce Analytics", "Review interactive dashboards on ticket volumes, SLAs, and sentiment.", "Data-driven decisions on plant operations and HR policies."),
        ("Executive Leadership (HRM & GD)", "UC-EXEC-03: SLA Breach Escalation", "Receive automated executive escalation for cases exceeding 15 days.", "Strict compliance and rapid managerial intervention."),
        ("Executive Leadership (HRM & GD)", "UC-EXEC-04: Engagement Oversight", "Monitor portal adoption curves across departments and factory teams.", "Accurate evaluation of workforce digital maturity.")
    ]
    data_vi = [
        ("Lãnh đạo HR / Ban Giám đốc", "UC-EXEC-01: Thụ lý khiếu nại ẩn danh nhạy cảm", "Đặc quyền tiếp nhận và giải quyết các vụ việc khiếu nại đạo đức.", "Bảo mật tuyệt đối; ban hành chỉ đạo chấn chỉnh kịp thời."),
        ("Lãnh đạo HR / Ban Giám đốc", "UC-EXEC-02: Bảng phân tích nhân sự", "Xem báo cáo trực quan về lưu lượng ticket, hạn SLA và độ hài lòng.", "Ra quyết định chính sách dựa trên dữ liệu vận hành thực tế."),
        ("Lãnh đạo HR / Ban Giám đốc", "UC-EXEC-03: Tiếp nhận cảnh báo quá hạn 15 ngày", "Hệ thống tự động kích hoạt báo động đỏ khi vụ việc vượt trần 15 ngày.", "Can thiệp quản trị trực tiếp, chấn chỉnh trách nhiệm phòng ban."),
        ("Lãnh đạo HR / Ban Giám đốc", "UC-EXEC-04: Giám sát độ gắn kết toàn diện", "Theo dõi mức độ sử dụng cổng thông tin giữa các bộ phận nhà máy.", "Đánh giá chính xác mức độ sẵn sàng chuyển đổi số của nhà máy.")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_6(doc, lang="EN"):
    table = doc.add_table(rows=6, cols=4)
    col_w = [Inches(1.5), Inches(2.2), Inches(1.5), Inches(1.3)]
    headers_en = ["Category", "Requirement Description", "Target Metric / SLA", "Verification Method"]
    headers_vi = ["Hạng mục", "Mô tả yêu cầu", "Chỉ số mục tiêu / SLA", "Phương thức kiểm tra"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Performance", "Fast page loading across factory Wi-Fi and 4G cellular networks.", "Initial paint < 1.5s; Page load < 2.5s", "Lighthouse & Network Throttling"),
        ("Security", "End-to-end data encryption and confidential anonymity protection.", "TLS 1.3 in transit; encrypted reference tracking", "Security Review & Access Audit"),
        ("Availability", "Continuous system uptime to accommodate ongoing plant manufacturing.", ">= 99.5% operational uptime", "Cloud Server Monitoring Logs"),
        ("Usability", "Intuitive mobile-first responsive layout with zero mandatory training.", "Task completion >= 90% in first trial", "User Testing & Usability Matrix"),
        ("Scalability", "Seamless capacity to scale from ~110 users to 300+ users as plant expands.", "Concurrent sessions >= 100 without latency", "Load Testing with Mock Users")
    ]
    data_vi = [
        ("Hiệu năng (Performance)", "Tốc độ phản hồi cực nhanh trên hạ tầng Wi-Fi xưởng và mạng 4G.", "Tải trang < 2,5 giây; Tương tác < 1,5 giây", "Kiểm thử Lighthouse & Giả lập mạng chậm"),
        ("Bảo mật (Security)", "Mã hóa đường truyền và cơ chế bảo mật ẩn danh danh tính.", "Mã hóa TLS 1.3; mã tra cứu độc lập", "Kiểm tra bảo mật & Phân quyền truy cập"),
        ("Độ sẵn sàng (Availability)", "Vận hành ổn định phục vụ sản xuất liên tục tại nhà máy.", "Thời gian hoạt động liên tục >= 99,5%", "Nhật ký giám sát máy chủ đám mây"),
        ("Trải nghiệm (Usability)", "Giao diện di động trực quan, thao tác dễ dàng không cần đào tạo.", "Tỷ lệ hoàn thành tác vụ >= 90% lần đầu", "Đo lường kiểm thử người dùng thực tế"),
        ("Khả năng mở rộng (Scalability)", "Khả năng mở rộng từ ~110 nhân sự hiện tại lên 300+ khi mở xưởng.", "Hỗ trợ >= 100 truy cập đồng thời ổn định", "Kiểm thử tải mô phỏng lượng truy cập lớn")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_7(doc, lang="EN"):
    table = doc.add_table(rows=5, cols=4)
    col_w = [Inches(1.5), Inches(1.5), Inches(1.5), Inches(2.0)]
    headers_en = ["Integration Domain", "External System / Entity", "Interface Type", "Data Exchange Scope"]
    headers_vi = ["Phạm vi tích hợp", "Hệ thống / Thực thể bên ngoài", "Phương thức kết nối", "Phạm vi trao đổi dữ liệu"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Employee Directory", "Plant HR Personnel Roster", "RESTful API / CSV Batch Sync", "Employee ID, Full Name, Department, Team Assignment, Status"),
        ("Notification Dispatch", "Corporate SMTP / Web Push", "SMTP / WebPush Background Service", "Ticket alerts, SLA warnings, corporate broadcast notices"),
        ("Document Storage", "Encrypted Cloud Storage", "S3-compatible Object Storage", "Policy PDF documents, ticket evidence photos/attachments"),
        ("AI Knowledge Base", "AI Assistant RAG Pipeline", "Vector Embeddings API", "Indexed policy handbook text for automated Q&A retrieval")
    ]
    data_vi = [
        ("Danh bạ nhân viên", "Dữ liệu nhân sự nhà máy", "RESTful API / Đồng bộ CSV định kỳ", "Mã nhân viên, Họ tên, Phòng ban, Tổ/Bộ phận vận hành, Trạng thái"),
        ("Cổng gửi thông báo", "Máy chủ Email nội bộ / Web Push", "Dịch vụ SMTP / WebPush ngầm", "Thông báo ticket, nhắc nhở SLA, tin tức phát sóng khẩn"),
        ("Kho lưu trữ tệp", "Đám mây lưu trữ bảo mật", "Lưu trữ hướng đối tượng chuẩn S3", "Tệp PDF chính sách, ảnh chụp bằng chứng đính kèm ticket"),
        ("Trợ lý tri thức AI", "Đường ống RAG hỗ trợ tra cứu", "API Vector Embeddings", "Lập chỉ mục nội dung sổ tay phục vụ trợ lý ảo trả lời FAQ")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_8(doc, lang="EN"):
    table = doc.add_table(rows=6, cols=4)
    col_w = [Inches(1.5), Inches(1.5), Inches(1.8), Inches(1.7)]
    headers_en = ["Architectural Layer", "Technology Component", "Technical Rationale", "Enterprise Target"]
    headers_vi = ["Tầng kiến trúc", "Công nghệ sử dụng", "Lý do lựa chọn kỹ thuật", "Mục tiêu ứng dụng doanh nghiệp"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Client Presentation", "Responsive Web Architecture (SPA)", "Responsive web architecture ensuring swift rendering across smartphones and PCs.", "Optimal experience on mobile and desktop browsers via QR access."),
        ("Application Server", "RESTful Web Services / API Framework", "Lightweight, asynchronous event-driven backend supporting RESTful endpoints.", "High-throughput API serving inquiries, notifications, and handbook."),
        ("AI Conversational PoC", "Semantic Search / RAG Pipeline", "Semantic indexing of company regulations for contextual FAQ retrieval.", "Instant 3-4s automated answers to routine policy questions."),
        ("Database & Storage", "Relational Database with Row-Level Security (RLS)", "ACID compliance, relational integrity, and field-level security.", "Strict segregation of confidential grievances and corporate data."),
        ("Identity & Security", "Token-Based Authentication (JWT / Internal ID)", "Stateless authentication supporting internal IDs without requiring corporate email.", "Secure access for non-email staff with role-based routing.")
    ]
    data_vi = [
        ("Giao diện người dùng (Client)", "Kiến trúc Web tương thích đa thiết bị (Responsive Web)", "Kiến trúc web hiện đại, kết xuất mượt mà trên điện thoại cá nhân và máy tính bàn.", "Trải nghiệm đồng bộ trên trình duyệt máy tính xưởng và di động qua quét mã QR."),
        ("Máy chủ ứng dụng (Server)", "Kiến trúc RESTful API / Xử lý bất đồng bộ", "Xử lý bất đồng bộ, kiến trúc tinh gọn, phản hồi API RESTful tức thì.", "Đảm bảo thông suốt cho ticket, bản tin và sổ tay nhân sự."),
        ("Trợ lý số AI (PoC)", "Tìm kiếm ngữ nghĩa & Kho tri thức RAG", "Lập chỉ mục ngữ nghĩa chính sách, hỗ trợ tra cứu câu hỏi thường gặp.", "Phản hồi tự động trong 3-4s cho các câu hỏi thủ tục lặp lại."),
        ("Cơ sở dữ liệu (Database)", "CSDL quan hệ với bảo mật cấp hàng (RLS)", "Đảm bảo toàn vẹn dữ liệu ACID, quan hệ chặt chẽ và bảo mật trường dữ liệu.", "Phân lập tuyệt đối dữ liệu khiếu nại ẩn danh và dữ liệu chung."),
        ("Định danh & Bảo mật", "Xác thực phiên làm việc (Token-based Auth)", "Xác thực qua mã nhân viên nội bộ, hoàn toàn không cần email công ty.", "Bảo mật tài khoản kỹ sư xưởng với phân quyền truy cập chặt chẽ.")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, header_bg="1F385C", font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_9(doc, lang="EN"):
    table = doc.add_table(rows=6, cols=4)
    col_w = [Inches(1.5), Inches(1.8), Inches(1.5), Inches(1.7)]
    headers_en = ["Metric Dimension", "Specific Indicator", "Baseline / Target", "Measurement Method"]
    headers_vi = ["Khía cạnh đo lường", "Chỉ số cụ thể", "Mức khởi điểm / Mục tiêu", "Phương pháp đo lường"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("HR Workload Reduction", "Time expended by HR specialists on routine administrative questions.", "Baseline: ~350 hrs/yr -> Target: >= 70% reduction", "Quarterly audit of logged manual inquiries and ticket processing logs"),
        ("Inquiry SLA Compliance", "Percentage of employee inquiries resolved within 7-day SLA.", "Baseline: ~45% -> Target: >= 85% by Month 6", "Automated timestamp tracking between ticket submission and resolution"),
        ("Resolution Satisfaction", "Post-resolution rating submitted by employees.", "Baseline: N/A -> Target: >= 4.0 / 5.0 stars", "In-app 1-5 star feedback rating upon ticket closure"),
        ("AI FAQ Performance", "Response time and accuracy of conversational assistant.", "Baseline: N/A -> Target: 3-4s latency; >= 80% accuracy", "Automated latency logging and weekly sample audit of answers"),
        ("Critical Notice Reach", "Plant engineers acknowledging critical safety and operational alerts.", "Baseline: < 50% -> Target: >= 90% within 24h", "Portal read-receipt logging on mandatory announcement banners")
    ]
    data_vi = [
        ("Giảm tải hành chính HR", "Thời gian chuyên viên HR xử lý các thắc mắc sự vụ lặp lại.", "Khởi điểm: ~350 giờ/năm -> Mục tiêu: Giảm ít nhất 70%", "Kiểm toán định kỳ nhật ký giải quyết ticket và khảo sát thời gian HR"),
        ("Tuân thủ hạn SLA", "Tỷ lệ thắc mắc của nhân sự được giải quyết trong 7 ngày.", "Khởi điểm: ~45% -> Mục tiêu: >= 85% sau 6 tháng", "Đo lường tự động từ lúc mở ticket đến khi đóng trạng thái"),
        ("Độ hài lòng xử lý", "Điểm đánh giá chất lượng phản hồi từ nhân viên.", "Khởi điểm: Chưa có -> Mục tiêu: >= 4,0 / 5,0 sao", "Khảo sát đánh giá sao trực tiếp khi ticket hoàn tất"),
        ("Hiệu năng trợ lý AI FAQ", "Tốc độ phản hồi và độ chính xác của trợ lý ảo.", "Khởi điểm: Chưa có -> Mục tiêu: 3-4 giây; Độ đúng >= 80%", "Nhật ký độ trễ hệ thống và kiểm thử ngẫu nhiên câu trả lời mẫu"),
        ("Tỷ lệ tiếp cận tin tức", "Tỷ lệ kỹ sư nắm bắt các cảnh báo an toàn và thông báo vận hành.", "Khởi điểm: < 50% -> Mục tiêu: >= 90% trong 24 giờ", "Lưu vết đã đọc thông báo trên giao diện người dùng")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_10(doc, lang="EN"):
    table = doc.add_table(rows=8, cols=5)
    col_w = [Inches(1.3), Inches(1.0), Inches(1.3), Inches(1.4), Inches(1.5)]
    headers_en = ["Member Name & ID", "Faculty", "Belbin Role", "Core Skills", "Project Responsibilities"]
    headers_vi = ["Thành viên & MSSV", "Khoa / Ngành", "Vai trò Belbin", "Kỹ năng chuyên môn", "Nhiệm vụ trong dự án"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Lê Trần Bảo Trân\n(IRN: 2432300229)", "BBS (Business)", "Coordinator / PM", "Project management, business case, stakeholder liaison", "PID lead, client coordination with iLD Coffee HRM, WBS tracking"),
        ("Trần Khánh Bình\n(IRN: 2231200127)", "CIT (Software)", "Specialist / Tech Lead", "Web UI Design, Interactive Prototyping, Architecture Modeling, AI FAQ PoC, Git", "Architecture design, prototype development, AI FAQ PoC pipeline"),
        ("Phan Thị Ngọc Diệu\n(IRN: 2432300028)", "BBS (Business)", "Resource Investigator", "Survey methodology, qualitative coding, interview facilitation", "Survey design, plant stakeholder interviews, User Personas"),
        ("Huỳnh Thị Cẩm Tú\n(IRN: 2432300242)", "BBS (Business)", "Teamworker", "HR communication, organizational behavior, microcopy", "Content taxonomy, Thank You card workflow, HR FAQ knowledge"),
        ("Lê Duy Nguyễn\n(IRN: 2531120106)", "CIT (Software)", "Completer Finisher", "Frontend UI, responsive styling, usability QA, debugging", "Mobile UI implementation, cross-device testing, defect logging"),
        ("Đặng Nguyễn Hòa Thuận\n(IRN: 2431400101)", "CIT (Software)", "Implementer", "UML modeling, database schemas, process flows, UAT", "Architecture flowcharts, RBAC permission matrix, test protocols"),
        ("Nguyễn Hoàng Anh\n(IRN: 2432300006)", "BBS (Business)", "Monitor Evaluator", "Financial analysis, CAPEX/OPEX modeling, risk assessment", "Financial viability models, cost-benefit analysis, risk matrices")
    ]
    data_vi = [
        ("Lê Trần Bảo Trân\n(MSSV: 2432300229)", "BBS (Quản trị)", "Coordinator / Trưởng nhóm", "Quản trị dự án, phân tích nghiệp vụ, điều phối đối tác", "Chủ trì xây dựng PID, liên lạc với HRM iLD Coffee, kiểm soát tiến độ"),
        ("Trần Khánh Bình\n(MSSV: 2231200127)", "CIT (Kỹ thuật PM)", "Specialist / Trưởng nhóm KT", "Thiết kế Web UI, Xây dựng Prototype tương tác, Kiến trúc phần mềm, AI FAQ PoC, Git", "Thiết kế kiến trúc hệ thống, lập trình nguyên mẫu, tích hợp AI FAQ PoC"),
        ("Phan Thị Ngọc Diệu\n(MSSV: 2432300028)", "BBS (Quản trị)", "Resource Investigator", "Phương pháp khảo sát, phỏng vấn sâu, xây dựng Persona", "Thiết kế bảng hỏi, phỏng vấn đại diện nhà máy, lập hồ sơ Persona"),
        ("Huỳnh Thị Cẩm Tú\n(MSSV: 2432300242)", "BBS (Quản trị)", "Teamworker", "Truyền thông nội bộ, hành vi tổ chức, cấu trúc nội dung", "Chuẩn hóa quy trình truyền thông, cơ chế thiệp cảm ơn, FAQ nhân sự"),
        ("Lê Duy Nguyễn\n(MSSV: 2531120106)", "CIT (Kỹ thuật PM)", "Completer Finisher", "Giao diện Frontend, kiểm thử đa thiết bị, bắt lỗi giao diện", "Xây dựng giao diện responsive, kiểm thử tương thích điện thoại, quản lý bug"),
        ("Đặng Nguyễn Hòa Thuận\n(MSSV: 2431400101)", "CIT (Kỹ thuật PM)", "Implementer", "Mô hình hóa UML, thiết kế CSDL, quy trình nghiệp vụ, UAT", "Vẽ sơ đồ quy trình, thiết lập ma trận phân quyền RBAC, kịch bản UAT"),
        ("Nguyễn Hoàng Anh\n(MSSV: 2432300006)", "BBS (Quản trị)", "Monitor Evaluator", "Mô hình tài chính, phân tích CAPEX/OPEX, đánh giá rủi ro", "Xây dựng mô hình tài chính, tính toán hiệu quả đầu tư, ma trận rủi ro")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_11(doc, lang="EN"):
    table = doc.add_table(rows=6, cols=5)
    col_w = [Inches(0.6), Inches(2.2), Inches(1.3), Inches(1.2), Inches(1.2)]
    headers_en = ["No.", "CAPEX Expense Category", "Cost in VND", "Cost in USD", "Percentage"]
    headers_vi = ["STT", "Hạng mục đầu tư ban đầu (CAPEX)", "Chi phí (VNĐ)", "Chi phí (USD)", "Tỷ trọng (%)"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("1", "Cloud Infrastructure Setup & Staging/Production Deployment", "6,000,000 VND", "$250", "33.3%"),
        ("2", "Change Management, Visual Infographic Guides & Onsite Onboarding", "5,000,000 VND", "$208", "27.8%"),
        ("3", "Security Audit, Penetration Testing & Data Verification", "4,500,000 VND", "$188", "25.0%"),
        ("4", "Project Implementation Contingency Reserve (15%)", "2,500,000 VND", "$104", "13.9%"),
        ("TOTAL", "Total Initial Capital Expenditure (Zero Hardware)", "18,000,000 VND", "$750", "100.0%")
    ]
    data_vi = [
        ("1", "Thiết lập môi trường máy chủ đám mây & Triển khai staging/production", "6.000.000 VNĐ", "$250", "33,3%"),
        ("2", "Quản trị thay đổi, tài liệu infographic hướng dẫn trực quan & hướng dẫn tại xưởng", "5.000.000 VNĐ", "$208", "27,8%"),
        ("3", "Kiểm toán bảo mật, thử nghiệm thâm nhập & xác thực dữ liệu", "4.500.000 VNĐ", "$188", "25,0%"),
        ("4", "Dự phòng rủi ro triển khai dự án (15%)", "2.500.000 VNĐ", "$104", "13,9%"),
        ("TỔNG", "Tổng chi phí đầu tư ban đầu (Không mua thêm phần cứng)", "18.000.000 VNĐ", "$750", "100,0%")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    # Bold total row
    for cell in table.rows[5].cells:
        set_cell_shading(cell, "EAEAEA")
        for p in cell.paragraphs:
            for r in p.runs:
                r.font.bold = True
    return table

def build_table_12(doc, lang="EN"):
    table = doc.add_table(rows=6, cols=5)
    col_w = [Inches(0.6), Inches(2.2), Inches(1.3), Inches(1.2), Inches(1.2)]
    headers_en = ["No.", "OPEX Expense Category", "Cost in VND/Yr", "Cost in USD/Yr", "Percentage"]
    headers_vi = ["STT", "Hạng mục vận hành hàng năm (OPEX)", "Chi phí (VNĐ/năm)", "Chi phí (USD/năm)", "Tỷ trọng (%)"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("1", "Cloud VPS Hosting & Managed PostgreSQL Database", "12,000,000 VND", "$500", "58.8%"),
        ("2", "AI FAQ Model Token API Allowance (~1,000 queries/yr)", "2,400,000 VND", "$100", "11.8%"),
        ("3", "Domain Name, SSL Wildcard Certificate & Automated Daily Cloud Backups", "2,400,000 VND", "$100", "11.8%"),
        ("4", "System Maintenance Retainer & Technical Buffer", "3,600,000 VND", "$150", "17.6%"),
        ("TOTAL", "Total Annual Operating Expenditure (OPEX)", "20,400,000 VND", "$850", "100.0%")
    ]
    data_vi = [
        ("1", "Máy chủ ảo Cloud VPS & Cơ sở dữ liệu PostgreSQL bảo mật", "12.000.000 VNĐ", "$500", "58,8%"),
        ("2", "Hạn mức API Token cho trợ lý AI FAQ (~1.000 lượt hỏi/năm)", "2.400.000 VNĐ", "$100", "11,8%"),
        ("3", "Tên miền, chứng chỉ bảo mật SSL & dịch vụ sao lưu đám mây tự động", "2.400.000 VNĐ", "$100", "11,8%"),
        ("4", "Chi phí bảo trì hệ thống định kỳ & dự phòng kỹ thuật", "3.600.000 VNĐ", "$150", "17,6%"),
        ("TỔNG", "Tổng chi phí vận hành hàng năm (OPEX)", "20.400.000 VNĐ", "$850", "100,0%")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    # Bold total row
    for cell in table.rows[5].cells:
        set_cell_shading(cell, "EAEAEA")
        for p in cell.paragraphs:
            for r in p.runs:
                r.font.bold = True
    return table

def build_table_13(doc, lang="EN"):
    table = doc.add_table(rows=6, cols=4)
    col_w = [Inches(1.2), Inches(1.6), Inches(2.2), Inches(1.5)]
    headers_en = ["Maturity Level", "Operational Stage", "Key Process Characteristics", "iLD Coffee Relevance"]
    headers_vi = ["Cấp độ trưởng thành", "Giai đoạn phát triển", "Đặc trưng quy trình chính", "Ý nghĩa tại iLD Coffee"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Level 1", "Manual & Paper-Based", "Bulletin boards, printed forms, verbal updates, informal grievance chats.", "Pre-project baseline for plant production floor."),
        ("Level 2", "Fragmented Digital", "Personal Zalo groups, ad-hoc Excel sheets, scattered email attachments.", "Current interim operational state creating data silos."),
        ("Level 3 (Target)", "Standardized Portal", "Central responsive portal, role-based access, tracked ticketing, validated policies, AI FAQ PoC.", "Target achieved by iLD Together deployment."),
        ("Level 4", "Data-Driven HR", "Automated SLA tracking, sentiment analytics, integrated team scheduling.", "Future roadmap (Year 2-3 post-launch)."),
        ("Level 5", "Cognitive & Predictive", "AI-driven workforce planning, proactive retention alerts, predictive skills gap.", "Long-term vision for Industry 4.0 smart factory.")
    ]
    data_vi = [
        ("Cấp độ 1", "Thủ công & Giấy tờ", "Bảng tin dán tường, biểu mẫu in, trao đổi miệng, phản ánh không lưu vết.", "Hiện trạng ban đầu tại khu vực xưởng sản xuất."),
        ("Cấp độ 2", "Số hóa phân mảnh", "Các nhóm Zalo tự phát, bảng tính Excel rời rạc, file đính kèm phân tán.", "Thực trạng hiện tại gây phân mảnh thông tin giữa các tổ."),
        ("Cấp độ 3 (Mục tiêu)", "Cổng thông tin chuẩn hóa", "Cổng thông tin tập trung, phân quyền chặt chẽ, quản lý ticket, sổ tay còn hạn, trợ lý AI FAQ.", "Mục tiêu đạt được khi đưa iLD Together vào vận hành."),
        ("Cấp độ 4", "Nhân sự định hướng dữ liệu", "Phân tích tự động hạn SLA, đo lường gắn kết, đồng bộ lịch vận hành thông minh.", "Lộ trình mở rộng trong Năm 2 - 3 sau khi ổn định."),
        ("Cấp độ 5", "Nhận thức & Dự báo", "Trợ lý AI dự báo nhu cầu nhân lực, cảnh báo nguy cơ nghỉ việc, hoạch định kỹ năng.", "Tầm nhìn dài hạn gắn liền nhà máy thông minh Industry 4.0.")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    # Highlight Level 3 row
    for cell in table.rows[3].cells:
        set_cell_shading(cell, "CFE2F3")
    return table

def build_table_14(doc, lang="EN"):
    table = doc.add_table(rows=9, cols=6)
    col_w = [Inches(0.8), Inches(1.1), Inches(2.2), Inches(0.8), Inches(0.8), Inches(0.8)]
    headers_en = ["Risk ID", "Domain", "Risk Event Description", "Prob.", "Impact", "Severity"]
    headers_vi = ["Mã rủi ro", "Phân loại", "Mô tả biến cố rủi ro", "Xác suất", "Mức độ", "Điểm rủi ro"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("RSK-01", "Strategic", "Plant personnel exhibit low adoption due to habitual reliance on verbal chats.", "Medium (3)", "High (4)", "12 (High)"),
        ("RSK-02", "Operational", "Lean HR department is overwhelmed by initial inquiry surge, causing SLA violations.", "Medium (3)", "Medium (3)", "9 (Moderate)"),
        ("RSK-03", "Technical", "Mobile responsive interface renders improperly on older Android phones.", "Low (2)", "High (4)", "8 (Moderate)"),
        ("RSK-04", "Security", "Production engineers mistrust grievance anonymity, fearing workplace reprisal.", "High (4)", "High (4)", "16 (Critical)"),
        ("RSK-05", "Operational", "Critical operational notices missed due to poor Wi-Fi coverage in storage bays.", "Medium (3)", "Medium (3)", "9 (Moderate)"),
        ("RSK-06", "Financial", "Cloud infrastructure costs exceed approved OPEX baseline.", "Low (2)", "Medium (3)", "6 (Low)"),
        ("RSK-07", "Technical", "Database corruption or unauthorized access during production rollout.", "Low (1)", "High (5)", "5 (Low)"),
        ("RSK-08", "Legal", "Grievance data handling infringes on Vietnam Employment Regulations (2019).", "Low (1)", "High (5)", "5 (Low)")
    ]
    data_vi = [
        ("RSK-01", "Chiến lược", "Kỹ sư xưởng ngại sử dụng do thói quen trao đổi miệng và bảng tin cũ.", "Vừa (3)", "Cao (4)", "12 (Cao)"),
        ("RSK-02", "Vận hành", "Bộ phận HR bị quá tải khi lượng ticket gửi về tăng nhanh trong giai đoạn đầu, gây trễ hạn SLA.", "Vừa (3)", "Vừa (3)", "9 (Vừa)"),
        ("RSK-03", "Kỹ thuật", "Giao diện web hiển thị lỗi trên các dòng điện thoại Android cấu hình cũ.", "Thấp (2)", "Cao (4)", "8 (Vừa)"),
        ("RSK-04", "Bảo mật", "Kỹ sư không tin tưởng cơ chế ẩn danh, lo sợ bị trù dập khi phản ánh.", "Cao (4)", "Cao (4)", "16 (Nghiêm trọng)"),
        ("RSK-05", "Vận hành", "Thông báo vận hành khẩn bị trễ do sóng Wi-Fi chập chờn tại khu vực kho bãi xưởng.", "Vừa (3)", "Vừa (3)", "9 (Vừa)"),
        ("RSK-06", "Tài chính", "Chi phí đám mây phát sinh vượt hạn mức dự toán ngân sách.", "Thấp (2)", "Vừa (3)", "6 (Thấp)"),
        ("RSK-07", "Kỹ thuật", "Lỗi mất mát dữ liệu hoặc tấn công mạng khi đưa vào vận hành thực tế.", "Thấp (1)", "Rất cao (5)", "5 (Thấp)"),
        ("RSK-08", "Pháp lý", "Quy trình lưu trữ khiếu nại vi phạm quy định pháp luật lao động hiện hành.", "Thấp (1)", "Rất cao (5)", "5 (Thấp)")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    # Highlight Critical RSK-04 (row 4)
    for cell in table.rows[4].cells:
        set_cell_shading(cell, "FCE4D6")
    return table

def build_table_15(doc, lang="EN"):
    table = doc.add_table(rows=9, cols=5)
    col_w = [Inches(0.8), Inches(1.8), Inches(2.2), Inches(1.0), Inches(0.7)]
    headers_en = ["Risk ID", "Mitigation Strategy", "Contingency Action Plan", "Responsible", "Status"]
    headers_vi = ["Mã rủi ro", "Chiến lược giảm thiểu rủi ro", "Kế hoạch hành động dự phòng", "Phụ trách", "Trạng thái"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("RSK-01", "Conduct live floor onboarding; place prominent QR stands at plant entrances.", "Designate production champion engineers to assist peers with initial logins.", "BBS / HR Team", "Active"),
        ("RSK-02", "Deploy categorized routing rules and AI FAQ assistant to resolve repetitive questions.", "Enable bulk status dispatch; temporarily escalate high-priority items to HRM.", "HR Specialist Lead", "Active"),
        ("RSK-03", "Adopt mobile-first lightweight CSS; test rigorously on legacy Android devices.", "Maintain static fallback web view accessible via standard browser.", "CIT Tech Lead", "Verified"),
        ("RSK-04", "Enforce confidential submission workflows with independent ticket reference tracking; strip metadata and demonstrate anonymity in plant town halls.", "Publish executive charter guaranteeing zero retaliation for anonymous feedback.", "CIT / HRM", "Verified"),
        ("RSK-05", "Optimize portal payload to < 500KB; enable local offline caching via Browser Storage / PWA Cache.", "Coordinate with plant IT to install additional Wi-Fi access points in break rooms.", "CIT / Plant IT", "Active"),
        ("RSK-06", "Select fixed-tier cloud hosting; monitor token usage budgets monthly.", "Utilize 15% CAPEX contingency reserve (2.5M VND) to absorb cost variances.", "BBS Financial Lead", "Controlled"),
        ("RSK-07", "Configure automated daily offsite database backups and SSL/TLS encryption.", "Execute instant rollback protocol to snapshot backup within 30 minutes.", "CIT Tech Lead", "Verified"),
        ("RSK-08", "Align grievance intake workflows strictly with Vietnam Employment Regulations (2019).", "Engage legal counsel to validate employee privacy terms and retention rules.", "BBS / Legal Lead", "Verified")
    ]
    data_vi = [
        ("RSK-01", "Tổ chức hướng dẫn trực tiếp tại các phân xưởng; đặt bảng quét mã QR tại các cửa xưởng.", "Phân công kỹ sư nòng cốt hỗ trợ đồng nghiệp làm quen trong tuần đầu.", "BBS / Ban HR", "Đang thực hiện"),
        ("RSK-02", "Thiết lập phân luồng tự động và trợ lý AI FAQ để giải đáp nhanh câu hỏi lặp lại.", "Hỗ trợ trả lời hàng loạt; chuyển các vụ việc nóng lên Trưởng phòng giải quyết.", "Trưởng nhóm HR", "Đang thực hiện"),
        ("RSK-03", "Tối ưu giao diện siêu nhẹ (CSS tinh gọn); kiểm thử trên nhiều dòng máy Android cũ.", "Duy trì chế độ xem cơ bản tương thích mọi trình duyệt web.", "CIT / Trưởng nhóm KT", "Đã kiểm chứng"),
        ("RSK-04", "Áp dụng quy trình gửi bảo mật ẩn danh với mã tra cứu độc lập; xóa siêu dữ liệu; chứng minh minh bạch tại xưởng.", "Ban Giám đốc ký cam kết bảo vệ nhân viên và nghiêm cấm mọi hành vi trù dập.", "CIT / Trưởng phòng HR", "Đã kiểm chứng"),
        ("RSK-05", "Nén gói dữ liệu < 500KB; kích hoạt bộ nhớ đệm ngoại tuyến (PWA Offline Cache).", "Đề xuất IT nhà máy bổ sung thiết bị phát Wi-Fi tại khu vực nghỉ giữa giờ.", "CIT / Quản trị IT", "Đang thực hiện"),
        ("RSK-06", "Chọn gói máy chủ cố định; kiểm soát hạn mức token AI hàng tháng.", "Sử dụng nguồn dự phòng 15% (2,5 triệu VNĐ) để bù đắp chênh lệch nếu phát sinh.", "BBS / Phụ trách TC", "Đã kiểm soát"),
        ("RSK-07", "Kích hoạt sao lưu tự động hàng ngày lên đám mây và mã hóa dữ liệu toàn diện.", "Xây dựng kịch bản khôi phục dữ liệu từ bản snapshot trong vòng 30 phút.", "CIT / Trưởng nhóm KT", "Đã kiểm chứng"),
        ("RSK-08", "Rà soát quy trình khiếu nại đảm bảo tuân thủ nghiêm ngặt quy định pháp luật lao động hiện hành.", "Tham vấn ý kiến chuyên gia pháp lý để chuẩn hóa điều khoản bảo mật nhân viên.", "BBS / Phụ trách PL", "Đã kiểm chứng")
    ]
    data = data_en if lang == "EN" else data_vi
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
    format_general_table(table, col_widths=col_w, font_size=Pt(10), header_font_size=Pt(11))
    return table

def build_table_abbreviations(doc, lang="EN"):
    headers = ["Abbreviation", "Meaning"]
    
    data = [
        ("API", "Application Programming Interface"),
        ("BBS", "Becamex Business School"),
        ("BYOD", "Bring Your Own Device"),
        ("CAPEX", "Capital Expenditure"),
        ("CI/CD", "Continuous Integration / Continuous Deployment"),
        ("CIT", "School of Computing and Information Technology"),
        ("EHS", "Environmental Health and Safety"),
        ("FAQ", "Frequently Asked Questions"),
        ("FDI", "Foreign Direct Investment"),
        ("NPV", "Net Present Value"),
        ("OPEX", "Operational Expenditure"),
        ("PID", "Project Initiation Document"),
        ("PoC", "Proof of Concept"),
        ("RBAC", "Role-Based Access Control"),
        ("ROI", "Return on Investment"),
        ("SLA", "Service Level Agreement"),
        ("UAT", "User Acceptance Testing"),
        ("UC", "Use Case"),
        ("UCD", "Use Case Diagram"),
        ("UC-ENG", "Use Case - Operations Engineers"),
        ("UC-EXEC", "Use Case - Executive Leadership"),
        ("UC-HR", "Use Case - Human Resources Department"),
        ("UC-MGT", "Use Case - Management & Production Supervisors"),
        ("UI/UX", "User Interface / User Experience"),
        ("WBS", "Work Breakdown Structure")
    ]
    
    table = doc.add_table(rows=len(data) + 1, cols=2)
    col_w = [Inches(1.8), Inches(4.7)]
    for c_idx, h in enumerate(headers):
        table.rows[0].cells[c_idx].text = h
    for r_idx, r_data in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(r_data):
            row.cells[c_idx].text = val
            
    format_general_table(table, col_widths=col_w, font_size=Pt(12), header_font_size=Pt(12))
    for r in table.rows[1:]:
        for p in r.cells[0].paragraphs:
            for run in p.runs:
                run.font.bold = True
                run.font.size = Pt(12)
                run.font.color.rgb = RGBColor(31, 56, 92)
    return table

print("Data tables module ready (Lean & realistic).")
