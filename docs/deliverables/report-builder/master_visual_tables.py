# -*- coding: utf-8 -*-
"""
Visual tables module for ICPC 200 Final Report.
Figures 1-5 and Table 1 (SWOT).
Zero shifts, zero hardware kiosks (100% existing devices + QR code).
Realistic Academic-Enterprise financial model.
"""
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls

from master_helpers import (
    set_cell_shading, set_table_borders, set_cell_margins,
    format_general_table
)

def create_hierarchy_table(doc, lang="EN"):
    table = doc.add_table(rows=5, cols=4)
    col_w = [Inches(1.4), Inches(1.8), Inches(1.8), Inches(1.5)]
    
    headers_en = ["Organizational Structure", "Key Stakeholders", "Operational Scope", "Primary Interaction"]
    headers_vi = ["Cơ cấu tổ chức", "Đại diện bên liên quan", "Phạm vi vận hành", "Hình thức tương tác"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Executive Management", "General Director & Executive Board", "Plant governance & strategic steering", "Executive Dashboard, escalation reports"),
        ("Functional Heads", "Human Resource Manager & Operations Manager", "Workforce strategy & manufacturing operations", "Policy approvals, grievance triaging, SLA oversight"),
        ("Supervisory & HR Management", "HR Department & Production Supervisors", "Daily administrative workflows & line supervision", "Ticket resolution, communication dispatch, workforce schedules"),
        ("Operations Engineers", "Operations Engineers (Plant Manufacturing, ~110 Total Personnel)", "Continuous industrial coffee processing", "Mobile web browser via QR points, anonymous submissions")
    ]
    
    data_vi = [
        ("Ban Giám đốc", "Tổng Giám đốc & Hội đồng Quản trị", "Định hướng chiến lược & chỉ đạo toàn diện", "Dashboard lãnh đạo, báo cáo khiếu nại định kỳ"),
        ("Quản lý chức năng", "Trưởng phòng HR & Trưởng phòng Vận hành", "Chiến lược nhân sự & điều hành xưởng sản xuất", "Duyệt chính sách, chỉ đạo xử lý vụ việc, giám sát SLA"),
        ("Giám sát & Bộ phận Nhân sự", "Bộ phận Nhân sự & Quản lý/Giám sát sản xuất", "Quản trị tác nghiệp hàng ngày & điều phối dây chuyền", "Xử lý ticket thắc mắc, đăng tin tức, điều phối công việc"),
        ("Kỹ sư vận hành sản xuất", "Kỹ sư Vận hành Sản xuất (thuộc quy mô ~110 nhân sự toàn công ty)", "Vận hành dây chuyền sản xuất cà phê liên tục", "Trình duyệt di động qua quét mã QR, gửi ý kiến")
    ]
    data = data_en if lang == "EN" else data_vi
    
    for c_idx, h_text in enumerate(headers):
        table.rows[0].cells[c_idx].text = h_text
        
    for r_idx, row_tuple in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(row_tuple):
            row.cells[c_idx].text = val
            
    format_general_table(table, col_widths=col_w, header_bg="1F385C", font_size=Pt(10), header_font_size=Pt(11), is_dark_header=True)
    return table

def create_use_case_table(doc, lang="EN"):
    table = doc.add_table(rows=6, cols=4)
    col_w = [Inches(1.5), Inches(1.5), Inches(2.2), Inches(1.3)]
    
    headers_en = ["Actor / Role", "System Touchpoint", "Primary Use Cases", "Security & RBAC Boundary"]
    headers_vi = ["Tác nhân / Vai trò", "Điểm chạm hệ thống", "Use Case nghiệp vụ chính", "Ranh giới bảo mật RBAC"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Operations Engineers\n(Plant Production Teams)",
         "Mobile Web Browser / On-floor QR Code Points",
         "• View corporate news, safety alerts, and factory notices\n• Query HR FAQ Chatbot for instant policy answers (3-4s)\n• Browse policy handbook with active expiration dates\n• Submit HR inquiry or workplace grievance with optional anonymity\n• Track ticket status (#TKT-XXXX) and rate resolution (1-5 stars)\n• Send peer Thank You cards & birthday wishes\n• Self-nominate or refer for internal job openings",
         "Confidential identity protection when anonymous. Zero access to management internal notes."),
        ("Production Supervisors &\nLine Managers",
         "Mobile Web / Tablet / Office Desktop",
         "• Review assigned department inquiry action items\n• Provide operational resolution feedback\n• Moderate and approve public Thank You cards\n• Receive SLA countdown notifications (7-day target)",
         "Strictly restricted from viewing anonymous grievance submissions filed against management."),
        ("HR Department\n(Case Handlers)",
         "Desktop Admin Portal / Mobile Dashboard",
         "• Triage, prioritize, and assign incoming inquiries\n• Maintain two-way communication and resolution logs\n• Publish corporate announcements & safety bulletins\n• Manage policy expiration dates and document archives\n• Post internal recruitment listings & track applicants",
         "Department-level access. Full visibility of standard inquiries; anonymous grievances routed to HRM."),
        ("Executive Leadership\n(HRM & General Director)",
         "Executive Analytics Dashboard / Secure Portal",
         "• Exclusive access to confidential code-of-conduct grievances\n• Real-time analytics on ticket volumes, SLAs, and ratings\n• Direct high-level escalation and policy interventions\n• Monitor overall workforce sentiment and engagement",
         "Highest clearance tier. Exclusive authorization to decrypt and manage confidential whistleblowing cases."),
        ("IT Administrator\n(System Owner)",
         "System Management Console",
         "• Manage user accounts and issue initial credentials\n• Enforce 8-tier RBAC matrix and session state controls\n• Maintain cloud backups, SSL certificates, and audit logs\n• Supervise mock API connectors and data synchronization",
         "System-level administrative clearance. Audit logging enabled on all privilege changes.")
    ]
    
    data_vi = [
        ("Kỹ sư Vận hành Sản xuất\n(Đội ngũ Sản xuất Nhà máy)",
         "Trình duyệt Web di động / Điểm quét QR xưởng",
         "• Xem bản tin công ty, cảnh báo an toàn EHS và thông báo xưởng\n• Hỏi trợ lý AI Chatbot giải đáp nhanh quy chế, chính sách (3-4s)\n• Tra cứu sổ tay chính sách và quy định còn hạn\n• Gửi thắc mắc hoặc khiếu nại nhân sự kèm tệp bằng chứng\n• Bật chế độ bảo mật ẩn danh chống trù dập\n• Tra cứu tiến độ ticket qua mã số và đánh giá 1-5 sao\n• Gửi thiệp cảm ơn và chúc mừng sinh nhật đồng nghiệp\n• Tự ứng tuyển hoặc giới thiệu ứng viên tuyển dụng",
         "Bảo mật danh tính khi bật tùy chọn ẩn danh. Hoàn toàn không xem được ghi chú nội bộ quản lý."),
        ("Quản lý & Giám sát Sản xuất\n(Giám sát Chuyền Trực tiếp)",
         "Điện thoại / Tablet / Máy tính văn phòng",
         "• Tiếp nhận các yêu cầu nghiệp vụ chuyên môn được phân công\n• Phản hồi tiến độ xử lý và cập nhật giải pháp vận hành\n• Kiểm duyệt thiệp cảm ơn trước khi hiển thị vinh danh\n• Nhận thông báo tự động khi ticket chạm hạn SLA (7 ngày)",
         "Bị chặn tuyệt đối khỏi việc xem các khiếu nại ẩn danh gửi lên cấp lãnh đạo."),
        ("Bộ phận Nhân sự\n(Nhân sự phụ trách)",
         "Cổng quản trị HR trên máy tính / Di động",
         "• Phân loại, gán mức ưu tiên và điều phối xử lý ticket\n• Trao đổi hai chiều và ghi chú tiến độ xác minh\n• Đăng tải thông báo, lịch vận hành và tin tức nội bộ\n• Cấu hình ngày hiệu lực và lưu trữ văn bản chính sách\n• Đăng tin tuyển dụng nội bộ và quản trị hồ sơ ứng viên",
         "Phân quyền cấp phòng ban. Xem toàn bộ thắc mắc thông thường; các khiếu nại nhạy cảm chuyển lên HRM."),
        ("Ban Lãnh đạo Doanh nghiệp\n(Trưởng phòng HR & Tổng GĐ)",
         "Bảng điều khiển Giám đốc / Cổng bảo mật",
         "• Đặc quyền thụ lý các vụ việc khiếu nại vi phạm đạo đức ẩn danh\n• Xem dashboard phân tích thời gian xử lý, SLA và độ hài lòng\n• Chỉ đạo xử lý các tình huống lao động phức tạp\n• Theo dõi chỉ số gắn kết và tần suất sử dụng của kỹ sư",
         "Cấp thẩm quyền cao nhất. Duy nhất được phép mở và giải quyết các vụ việc khiếu nại ẩn danh."),
        ("Quản trị viên IT\n(Chủ quản Hệ thống)",
         "Bảng điều khiển Quản trị Kỹ thuật",
         "• Quản lý tài khoản nội bộ và cấp mật khẩu lần đầu\n• Giám sát ma trận phân quyền 8 cấp RBAC\n• Vận hành sao lưu đám mây, bảo mật SSL và nhật ký kiểm toán\n• Điều phối kết nối API và đồng bộ danh bạ nhân sự",
         "Quyền quản trị hạ tầng. Mọi thao tác cấu hình đều được ghi nhận vào nhật ký hệ thống (Audit log).")
    ]
    data = data_en if lang == "EN" else data_vi
    
    for c_idx, h_text in enumerate(headers):
        table.rows[0].cells[c_idx].text = h_text
        
    for r_idx, row_tuple in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(row_tuple):
            row.cells[c_idx].text = val
            
    format_general_table(table, col_widths=col_w, header_bg="1F385C", font_size=Pt(10), header_font_size=Pt(11), is_dark_header=True)
    return table

def create_gantt_table(doc, lang="EN"):
    table = doc.add_table(rows=11, cols=11)
    col_w = [Inches(2.45)] + [Inches(0.36)]*9 + [Inches(0.81)]
    
    table.autofit = False
    tblPr = table._tbl.tblPr
    tblPr.append(parse_xml(f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>'))
    
    existing_grid = table._tbl.find(docx.oxml.ns.qn('w:tblGrid'))
    if existing_grid is not None:
        table._tbl.remove(existing_grid)
        
    tblGrid = parse_xml(f'<w:tblGrid {nsdecls("w")}/>')
    for w in col_w:
        dxa = int(w / 914400 * 1440)
        tblGrid.append(parse_xml(f'<w:gridCol {nsdecls("w")} w:w="{dxa}"/>'))
    tblPr_idx = list(table._tbl).index(tblPr)
    table._tbl.insert(tblPr_idx + 1, tblGrid)
    
    headers_en = ["Project Phase", "W1-2", "W3-4", "W5-6", "W7-8", "W9-10", "W11", "M4", "M5", "M6", "Scope"]
    headers_vi = ["Giai đoạn dự án", "T1-2", "T3-4", "T5-6", "T7-8", "T9-10", "T11", "Th4", "Th5", "Th6", "Phạm vi"]
    headers = headers_en if lang == "EN" else headers_vi
    
    for c_idx, h_text in enumerate(headers):
        table.rows[0].cells[c_idx].text = h_text
        
    phases_en = [
        ("Phase 1: Ideation & Initiation", [1, 2], "Academic"),
        ("Phase 2: Requirements Analysis", [2, 3, 4], "Academic"),
        ("Phase 3: System Design & Prototype", [3, 4, 5, 6], "Academic"),
        ("Phase 4: Full Engineering Build", [7, 8], "Enterprise"),
        ("Phase 5: Testing & QA", [8, 9], "Enterprise"),
        ("Phase 6: Pre-Launch Readiness", [9], "Enterprise"),
        ("Phase 7: Soft Launch & Rollout", [9, 10], "Enterprise"),
        ("Phase 8: Continuous Improvement", [8, 9], "Ongoing →"),
        ("Phase 9: Evaluation & Handover", [1, 2, 3, 4, 5, 6], "Handover"),
        ("Academic-Enterprise Boundary", [], "Milestone")
    ]
    
    phases_vi = [
        ("Giai đoạn 1: Khởi tạo & Nghiên cứu", [1, 2], "Đồ án EIU"),
        ("Giai đoạn 2: Phân tích yêu cầu", [2, 3, 4], "Đồ án EIU"),
        ("Giai đoạn 3: Thiết kế & Tạo mẫu", [3, 4, 5, 6], "Đồ án EIU"),
        ("Giai đoạn 4: Lập trình chi tiết", [7, 8], "Doanh nghiệp"),
        ("Giai đoạn 5: Kiểm thử & QA", [8, 9], "Doanh nghiệp"),
        ("Giai đoạn 6: Chuẩn bị Go-live", [9], "Doanh nghiệp"),
        ("Giai đoạn 7: Ra mắt & Vận hành", [9, 10], "Doanh nghiệp"),
        ("Giai đoạn 8: Cải tiến liên tục", [8, 9], "Dài hạn →"),
        ("Giai đoạn 9: Đánh giá & Chuyển giao", [1, 2, 3, 4, 5, 6], "Bàn giao"),
        ("Ranh giới bàn giao học thuật", [], "Cột mốc")
    ]
    phases = phases_en if lang == "EN" else phases_vi
    
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(table)
    header_tr = table.rows[0]._tr.get_or_add_trPr()
    header_tr.append(parse_xml(f'<w:tblHeader {nsdecls("w")}/>'))
    header_tr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
    
    for j, cell in enumerate(table.rows[0].cells):
        cell.width = col_w[j]
        set_cell_margins(cell, top=30, bottom=30, left=35, right=35)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        set_cell_shading(cell, "2E5B82" if j > 0 and j < 7 else ("4A708B" if j >= 7 and j < 10 else "1F385C"))
        for p in cell.paragraphs:
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            for r in p.runs:
                r.font.bold = True
                if j == 0:
                    r.font.size = Pt(9)
                elif j == 10:
                    r.font.size = Pt(8.5)
                else:
                    r.font.size = Pt(8)
                r.font.color.rgb = RGBColor(255, 255, 255)
                r.font.name = "Times New Roman"

    for r_idx, (p_name, active_cols, scope_tag) in enumerate(phases):
        row = table.rows[r_idx + 1]
        trPr = row._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
        
        row.cells[0].text = p_name
        row.cells[10].text = scope_tag
        
        for c_idx in range(11):
            cell = row.cells[c_idx]
            cell.width = col_w[c_idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_margins(cell, top=30, bottom=30, left=35, right=35)
            
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.line_spacing = 1.0
            
            if c_idx == 0:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                for r in p.runs:
                    r.font.size = Pt(8.5)
                    r.font.name = "Times New Roman"
                    if "Boundary" in p_name or "Ranh giới" in p_name:
                        r.font.bold = True
                        r.font.italic = True
            elif c_idx == 10:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for r in p.runs:
                    r.font.size = Pt(8)
                    r.font.name = "Times New Roman"
                    r.font.italic = True
            else:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                if c_idx in active_cols:
                    if r_idx < 3 or r_idx == 8:
                        set_cell_shading(cell, "2E75B6")
                    else:
                        set_cell_shading(cell, "8FAADC")
                    p.text = "●"
                    p.runs[0].font.size = Pt(8.5)
                    p.runs[0].font.color.rgb = RGBColor(255, 255, 255)
                else:
                    set_cell_shading(cell, "FFFFFF")
                    p.text = ""
                    
        if "Boundary" in p_name or "Ranh giới" in p_name:
            for cell in row.cells:
                set_cell_shading(cell, "FFF2CC")

    return table

def create_cashflow_table(doc, lang="EN"):
    table = doc.add_table(rows=7, cols=5)
    col_w = [Inches(1.35), Inches(1.3), Inches(1.3), Inches(1.2), Inches(1.35)]
    
    headers_en = ["Implementation Period", "Monthly Outflow", "Operational Savings", "Net Cash Flow", "Cumulative Balance"]
    headers_vi = ["Giai đoạn triển khai", "Chi phí chi trả / tháng", "Tiết kiệm nhân sự / tháng", "Dòng tiền thuần", "Số dư lũy kế"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Month 1 (Launch & Training)", "$750 (CAPEX setup)", "$0 (Initial rollout)", "-$750", "-$750 (Initial Outlay)"),
        ("Months 2-3 (Adoption Ramp)", "$71 / mo (Cloud hosting)", "$171 / mo (Initial adoption)", "+$100 / mo", "-$550 (End of Month 3)"),
        ("Months 4-5 (Stabilization)", "$71 / mo (Cloud hosting)", "$271 / mo (Routine queries)", "+$200 / mo", "-$150 (End of Month 5)"),
        ("Month 6 (Payback Milestone)", "$71 (Cloud hosting)", "$311 (Full plant adoption)", "+$240 / mo", "+$90 (Break-Even Achieved at Month 6.2!)"),
        ("Months 7-12 (Year 1 Surplus)", "$71 / mo (Cloud hosting)", "$172 / mo (Steady operations)", "+$101 / mo", "+$698 (End of Year 1)"),
        ("Year 2 Steady State", "$850 / yr (Annual OPEX)", "$2,298 / yr (Productivity gain)", "+$1,448 / yr", "+$2,146 (Cumulative Net Balance)")
    ]
    
    data_vi = [
        ("Tháng 1 (Triển khai & Đào tạo)", "18.000.000 VNĐ (CAPEX)", "0 VNĐ (Mới vận hành)", "-18.000.000 VNĐ", "-18.000.000 VNĐ (Vốn ban đầu)"),
        ("Tháng 2-3 (Tăng trưởng người dùng)", "1.700.000 VNĐ/tháng (Hạ tầng)", "4.100.000 VNĐ/tháng (Làm quen)", "+2.400.000 VNĐ/tháng", "-13.200.000 VNĐ (Hết Tháng 3)"),
        ("Tháng 4-5 (Ổn định vận hành)", "1.700.000 VNĐ/tháng (Hạ tầng)", "6.500.000 VNĐ/tháng (Tự phục vụ)", "+4.800.000 VNĐ/tháng", "-3.600.000 VNĐ (Hết Tháng 5)"),
        ("Tháng 6 (MỐC HOÀN VỐN THỰC TẾ)", "1.700.000 VNĐ (Hạ tầng)", "7.460.000 VNĐ (Toàn bộ xưởng)", "+5.760.000 VNĐ/tháng", "+2.160.000 VNĐ (Hoàn vốn tại Tháng 6,2!)"),
        ("Tháng 7-12 (Thặng dư Năm 1)", "1.700.000 VNĐ/tháng (Hạ tầng)", "4.130.000 VNĐ/tháng (Duy trì)", "+2.430.000 VNĐ/tháng", "+16.750.000 VNĐ (Kết thúc Năm 1)"),
        ("Năm 2 (Vận hành ổn định)", "20.400.000 VNĐ/năm (OPEX)", "55.150.000 VNĐ/năm (Lợi ích)", "+34.750.000 VNĐ/năm", "+51.500.000 VNĐ (Số dư lũy kế)")
    ]
    data = data_en if lang == "EN" else data_vi
    
    for c_idx, h_text in enumerate(headers):
        table.rows[0].cells[c_idx].text = h_text
        
    for r_idx, row_tuple in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(row_tuple):
            row.cells[c_idx].text = val
            
    format_general_table(table, col_widths=col_w, header_bg="1F385C", font_size=Pt(10), header_font_size=Pt(11), is_dark_header=True)
    # Highlight Payback row (index 4 - Month 6)
    for cell in table.rows[4].cells:
        set_cell_shading(cell, "D9EAD3")
    return table

def create_breakeven_table(doc, lang="EN"):
    table = doc.add_table(rows=7, cols=5)
    col_w = [Inches(1.1), Inches(1.3), Inches(1.4), Inches(1.4), Inches(1.3)]
    
    headers_en = ["Project Year", "Total Cash Outflow", "Total Cash Savings", "Net Cash Flow", "Cumulative Balance (NPV)"]
    headers_vi = ["Năm dự án", "Tổng chi phí chi ra", "Tổng lợi ích tiết kiệm", "Dòng tiền thuần", "Số dư lũy kế (NPV)"]
    headers = headers_en if lang == "EN" else headers_vi
    
    data_en = [
        ("Year 0 (CAPEX)", "$750 (18,000,000 VND)", "$0", "-$750", "-$750 (Lean Setup)"),
        ("Year 1", "$850 (OPEX)", "$2,298 (55,150,000 VND)", "+$1,448", "+$698 (Break-even Month 6.2 | ROI: 93.1%)"),
        ("Year 2", "$850 (OPEX)", "$2,298 (55,150,000 VND)", "+$1,448", "+$2,146 (NPV: +$1,763)"),
        ("Year 3", "$850 (OPEX)", "$2,298 (55,150,000 VND)", "+$1,448", "+$3,594 (3-Yr ROI: 479.2%)"),
        ("Year 4", "$850 (OPEX)", "$2,298 (55,150,000 VND)", "+$1,448", "+$5,042"),
        ("Year 5", "$850 (OPEX)", "$2,298 (55,150,000 VND)", "+$1,448", "+$6,490 (5-Yr ROI: 865.3%)")
    ]
    
    data_vi = [
        ("Năm 0 (Khởi tạo)", "18.000.000 VNĐ (CAPEX)", "0 VNĐ", "-18.000.000 VNĐ", "-18.000.000 VNĐ (Chi phí ban đầu)"),
        ("Năm 1", "20.400.000 VNĐ (OPEX)", "55.150.000 VNĐ", "+34.750.000 VNĐ", "+16.750.000 VNĐ (Hoàn vốn Tháng 6,2 | ROI: 93,1%)"),
        ("Năm 2", "20.400.000 VNĐ (OPEX)", "55.150.000 VNĐ", "+34.750.000 VNĐ", "+51.500.000 VNĐ (NPV: +42.312.000 VNĐ)"),
        ("Năm 3", "20.400.000 VNĐ (OPEX)", "55.150.000 VNĐ", "+34.750.000 VNĐ", "+86.250.000 VNĐ (ROI 3 năm: 479,2%)"),
        ("Năm 4", "20.400.000 VNĐ (OPEX)", "55.150.000 VNĐ", "+34.750.000 VNĐ", "+121.000.000 VNĐ"),
        ("Năm 5", "20.400.000 VNĐ (OPEX)", "55.150.000 VNĐ", "+34.750.000 VNĐ", "+155.750.000 VNĐ (ROI 5 năm: 865,3%)")
    ]
    data = data_en if lang == "EN" else data_vi
    
    for c_idx, h_text in enumerate(headers):
        table.rows[0].cells[c_idx].text = h_text
        
    for r_idx, row_tuple in enumerate(data):
        row = table.rows[r_idx + 1]
        for c_idx, val in enumerate(row_tuple):
            row.cells[c_idx].text = val
            
    format_general_table(table, col_widths=col_w, header_bg="1F385C", font_size=Pt(10), header_font_size=Pt(11), is_dark_header=True)
    return table

def create_swot_table(doc, lang="EN"):
    table = doc.add_table(rows=4, cols=2)
    col_w = [Inches(3.25), Inches(3.25)]
    
    headers_en = [
        ("STRENGTHS (S)", "WEAKNESSES (W)"),
        ("OPPORTUNITIES (O)", "THREATS (T)")
    ]
    headers_vi = [
        ("ĐIỂM MẠNH (STRENGTHS - S)", "ĐIỂM YẾU (WEAKNESSES - W)"),
        ("CƠ HỘI (OPPORTUNITIES - O)", "THÁCH THỨC (THREATS - T)")
    ]
    headers = headers_en if lang == "EN" else headers_vi
    
    content_en = [
        ("• Dedicated Plant Leadership: Direct sponsorship and practical support from HR and Plant Operations managers during field research.\n"
         "• Interdisciplinary Student Team: Effective collaboration combining BBS (business process analysis, workflow design) with CIT (software modeling, UI prototyping).\n"
         "• Modern Web Architecture: Lightweight, mobile-friendly web portal designed for ease of use across smartphones and factory computers.\n"
         "• Zero Hardware Purchases: Uses 100% existing plant workstations and employee BYOD smartphones via on-floor QR code points.",
         "• Academic Time & Resource Constraints: 11-week academic capstone timeline restricts student scope to business analysis and interactive prototyping, rather than commercial production backend development.\n"
         "• Continuous Manufacturing Focus: Factory operations require high concentration, demanding simple, fast, and minimal-step portal interactions.\n"
         "• Reliance on Active Engagement: Without push emails, information dissemination relies on employee self-service habits and visible QR touchpoints."),
        ("• High Smartphone Ownership: Most factory engineers own smartphones, enabling quick portal access via QR codes on the shop floor.\n"
         "• Smart Factory Context: iLD Coffee's automated processing facility provides a practical environment for internal communication improvements.\n"
         "• Centralized Feedback Triaging: Standardized online inquiry intake with reference tracking codes eliminates message loss compared to paper boards and verbal requests.\n"
         "• Modular Component Architecture: Flexible system structure facilitates future enterprise feature additions (advanced team scheduling, ERP integrations).",
         "• Entrenched Informal Communication Habits: Long-standing reliance on ad-hoc Zalo chat groups and verbal handoffs creates behavioral inertia against adopting formal portals.\n"
         "• Wireless Connectivity in Heavy Manufacturing: Industrial processing zones with large drying towers and steel structures can experience localized Wi-Fi signal attenuation.\n"
         "• SLA Resolution Turnaround Friction: Failure by responsible departments to resolve inquiries within promised timeframes could diminish workforce adoption momentum.\n"
         "• Inter-Department Information Silos: Difficulty synchronizing operational and policy updates across functional teams without standardized cross-department workflows.")
    ]
    
    content_vi = [
        ("• Ban Lãnh đạo ủng hộ & đồng hành: Nhận được sự quan tâm, chỉ đạo trực tiếp và hỗ trợ khảo sát thực tế từ Ban Nhân sự và Ban Vận hành nhà máy.\n"
         "• Đội ngũ liên ngành năng động: Kết hợp tối ưu giữa tư duy quản trị kinh doanh, quy trình nghiệp vụ (BBS) và kỹ năng mô hình hóa công nghệ phần mềm (CIT).\n"
         "• Kiến trúc web hiện đại & tinh gọn: Cổng thông tin web tương thích đa thiết bị, loại bỏ hoàn toàn rào cản kỹ thuật của các hệ thống phức tạp cũ.\n"
         "• Tận dụng tối đa thiết bị sẵn có: Khai thác 100% máy tính văn phòng, máy tính điều khiển xưởng và thiết bị di động cá nhân (BYOD) quét mã QR, không phát sinh chi phí phần cứng.",
         "• Ranh giới thời gian & nguồn lực đồ án: Tiến độ 11 tuần học kỳ giới hạn phạm vi sinh viên ở mức phân tích nghiệp vụ và xây dựng nguyên mẫu tương tác, chưa lập trình backend thương mại.\n"
         "• Môi trường sản xuất vận hành liên tục: Dây chuyền chế biến cà phê hoạt động liên tục với mức độ tập trung cao, đòi hỏi giao diện tra cứu phải cực kỳ nhanh gọn.\n"
         "• Phụ thuộc vào thói quen tự chủ truy cập: Do không sử dụng email push truyền thống, việc cập nhật thông tin phụ thuộc vào thói quen chủ động quét mã QR của kỹ sư."),
        ("• Tỷ lệ sở hữu smartphone cá nhân cao: Hầu hết nhân sự đều sở hữu điện thoại thông minh, tạo điều kiện thuận lợi để tiếp cận cổng thông tin nhanh chóng qua mã QR tại xưởng.\n"
         "• Xu thế chuyển đổi số nhà máy (Industry 4.0): iLD Coffee sở hữu cơ sở sản xuất công nghệ cao, là nền tảng thuận lợi để triển khai các sáng kiến số hóa truyền thông nội bộ.\n"
         "• Chuẩn hóa kênh tiếp nhận phản hồi tập trung: Cổng gửi thắc mắc trực tuyến với mã tra cứu độc lập giúp thông tin được phân luồng minh bạch, giảm thất lạc so với bảng giấy.\n"
         "• Cấu trúc module linh hoạt dễ mở rộng: Kiến trúc hệ thống dạng module cho phép dễ dàng tích hợp thêm các tính năng nâng cao trong các giai đoạn phát triển tiếp theo của doanh nghiệp.",
         "• Thói quen giao tiếp phi chính thức đã ăn sâu: Sự phụ thuộc lâu năm vào các nhóm Zalo tự phát và trao đổi miệng tại xưởng tạo lực cản quán tính khi chuyển dịch sang cổng thông tin chính thức.\n"
         "• Tính ổn định của hạ tầng mạng không dây tại xưởng: Khu vực sản xuất công nghiệp nặng có buồng sấy và kết cấu kim loại lớn có thể gây suy hao sóng Wi-Fi cục bộ tại một số vị trí kho/chuyền.\n"
         "• Độ trễ trong cam kết thời gian phản hồi (SLA): Nếu các bộ phận phụ trách không duy trì quy trình giải quyết thắc mắc đúng thời hạn cam kết, người dùng có thể giảm dần động lực sử dụng hệ thống.\n"
         "• Nguy cơ phân mảnh dữ liệu giữa các bộ phận: Khó khăn trong việc đồng bộ thông tin quy chuẩn giữa khối sản xuất và khối văn phòng nếu thiếu quy trình phối hợp liên phòng ban chặt chẽ.")
    ]
    
    h_data = headers_en if lang == "EN" else headers_vi
    c_data = content_en if lang == "EN" else content_vi
    
    # Row 0: Headers S & W
    table.rows[0].cells[0].text = h_data[0][0]
    table.rows[0].cells[1].text = h_data[0][1]
    # Row 1: Content S & W
    table.rows[1].cells[0].text = c_data[0][0]
    table.rows[1].cells[1].text = c_data[0][1]
    # Row 2: Headers O & T
    table.rows[2].cells[0].text = h_data[1][0]
    table.rows[2].cells[1].text = h_data[1][1]
    # Row 3: Content O & T
    table.rows[3].cells[0].text = c_data[1][0]
    table.rows[3].cells[1].text = c_data[1][1]
    
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(table, color="888888", sz="6")
    
    set_cell_shading(table.rows[0].cells[0], "D9EAD3") # Green
    set_cell_shading(table.rows[0].cells[1], "FFF2CC") # Yellow
    set_cell_shading(table.rows[2].cells[0], "CFE2F3") # Blue
    set_cell_shading(table.rows[2].cells[1], "FCE4D6") # Peach

    set_cell_shading(table.rows[1].cells[0], "F3F8F2")
    set_cell_shading(table.rows[1].cells[1], "FFFDF5")
    set_cell_shading(table.rows[3].cells[0], "F2F6FA")
    set_cell_shading(table.rows[3].cells[1], "FDF6F2")

    for i, row in enumerate(table.rows):
        trPr = row._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
        for j, cell in enumerate(row.cells):
            cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
            set_cell_margins(cell, top=70, bottom=70, left=100, right=100)
            if j < len(col_w):
                cell.width = col_w[j]
            for p in cell.paragraphs:
                p.paragraph_format.line_spacing = 1.1
                p.paragraph_format.space_before = Pt(2)
                p.paragraph_format.space_after = Pt(2)
                if i in [0, 2]:
                    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    for r in p.runs:
                        r.font.bold = True
                        r.font.size = Pt(11)
                        r.font.name = "Times New Roman"
                        if i == 0 and j == 0:
                            r.font.color.rgb = RGBColor(39, 78, 19)
                        elif i == 0 and j == 1:
                            r.font.color.rgb = RGBColor(127, 96, 0)
                        elif i == 2 and j == 0:
                            r.font.color.rgb = RGBColor(28, 69, 135)
                        elif i == 2 and j == 1:
                            r.font.color.rgb = RGBColor(153, 0, 0)
                else:
                    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                    for r in p.runs:
                        r.font.size = Pt(10)
                        r.font.name = "Times New Roman"

    return table

print("Visual tables module ready (Lean & realistic).")
