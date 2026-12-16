# -*- coding: utf-8 -*-
"""
Builder for report_vn.docx (Vietnamese Final Report)
Strict requirements:
- ZERO 'công nhân' -> strictly 'kỹ sư' / 'kỹ sư vận hành' / 'kỹ sư sản xuất' / 'kỹ sư nhà máy'.
- ZERO shift references ('ca', '3 ca', 'ca kíp', 'ca trực', 'đổi ca', 'trưởng ca', 'giao ca', 'ca sáng/chiều/đêm').
- All 5 Figures formatted as native Word tables (no ASCII art).
- Real Word tab stops with dot leader at 9360 dxa (6.5 inches) for TOC, List of Figures, List of Tables.
- Centered 16pt Bold titles for TOC and lists.
- Clean hanging indent for Phase sub-items (7.1, 7.2, 8.1...).
- SWOT Table with pastel colored cells.
- All 15 Tables styled with cell padding, cantSplit, tblHeader.
- Page breaks before major chapters and lists.
"""

import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls

from master_helpers import (
    add_heading_1, add_heading_2, add_heading_3,
    add_phase_title, add_subitem, add_body_p,
    add_caption, add_toc_line, add_list_title
)
from master_visual_tables import (
    create_hierarchy_table, create_use_case_table,
    create_gantt_table, create_cashflow_table,
    create_breakeven_table, create_swot_table
)
from master_data_tables import (
    build_table_2, build_table_3, build_table_4, build_table_5,
    build_table_6, build_table_7, build_table_8, build_table_9,
    build_table_10, build_table_11, build_table_12, build_table_13,
    build_table_14, build_table_15, build_table_abbreviations
)

def build_vietnamese_report(output_path):
    doc = docx.Document()
    
    # Page setup
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11.0)
    section.top_margin = Inches(1.0)
    section.bottom_margin = Inches(1.0)
    section.left_margin = Inches(1.0)
    section.right_margin = Inches(1.0)
    
    # Running header
    header = section.header
    header_p = header.paragraphs[0]
    header_p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r_hdr = header_p.add_run("Báo cáo cuối kỳ ICPC 200")
    r_hdr.font.name = "Times New Roman"
    r_hdr.font.size = Pt(9)
    r_hdr.font.italic = True
    r_hdr.font.color.rgb = RGBColor(120, 120, 120)

    # ----------------------------------------------------
    # COVER / TITLE BLOCK
    # ----------------------------------------------------
    p_meta = doc.add_paragraph()
    p_meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_meta.paragraph_format.space_before = Pt(36)
    p_meta.paragraph_format.space_after = Pt(12)
    r_m = p_meta.add_run("ĐẠI HỌC QUỐC TẾ MIỀN ĐÔNG (EIU)\nKHOA QUẢN TRỊ KINH DOANH (BBS) & KHOA CÔNG NGHỆ THÔNG TIN (CIT)\n───***───")
    r_m.font.name = "Times New Roman"
    r_m.font.size = Pt(12)
    r_m.font.bold = True
    r_m.font.color.rgb = RGBColor(46, 91, 130)

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(24)
    p_title.paragraph_format.space_after = Pt(14)
    r_t = p_title.add_run("TÀI LIỆU KHỞI TẠO DỰ ÁN (PID) &\nBÁO CÁO TỔNG KẾT CUỐI KỲ")
    r_t.font.name = "Times New Roman"
    r_t.font.size = Pt(20)
    r_t.font.bold = True
    r_t.font.color.rgb = RGBColor(31, 56, 92)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_before = Pt(8)
    p_sub.paragraph_format.space_after = Pt(24)
    r_s = p_sub.add_run("Dự án: Cổng thông tin nội bộ đa nền tảng iLD Together\nĐơn vị phối hợp: Công ty TNHH Cà phê iLD Việt Nam\nMôn học: ICPC 200 – Dự án cộng đồng liên ngành | Học kỳ Fall 2026")
    r_s.font.name = "Times New Roman"
    r_s.font.size = Pt(12)
    r_s.font.italic = True
    r_s.font.color.rgb = RGBColor(70, 70, 70)

    p_team = doc.add_paragraph()
    p_team.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_team.paragraph_format.space_before = Pt(28)
    p_team.paragraph_format.space_after = Pt(40)
    r_tm = p_team.add_run("Nhóm sinh viên thực hiện: Nhóm liên ngành BBS - CIT (Nhóm 1)\nGiảng viên hướng dẫn: Bộ môn Dự án Liên ngành EIU\nTháng 11 Năm 2026")
    r_tm.font.name = "Times New Roman"
    r_tm.font.size = Pt(12)
    r_tm.font.bold = True
    r_tm.font.color.rgb = RGBColor(31, 56, 92)

    doc.add_page_break()

    # ----------------------------------------------------
    # TABLE OF CONTENTS
    # ----------------------------------------------------
    add_list_title(doc, "Mục lục")
    
    toc_data = [
        ("Danh mục hình vẽ", "2"),
        ("Danh mục bảng biểu", "3"),
        ("Danh mục từ viết tắt", "4"),
        ("1. Tổng quan vấn đề", "5"),
        ("  1.1. Bối cảnh doanh nghiệp", "5"),
        ("  1.2. Thực trạng & Vấn đề hiện tại", "5"),
        ("2. Mục đích & Mục tiêu dự án", "6"),
        ("  2.1. Mục đích tổng quát", "6"),
        ("  2.2. Mục tiêu cụ thể (SMART)", "6"),
        ("3. Phân tích dự án (Ma trận SWOT)", "7"),
        ("4. Phương pháp luận & Tiếp cận", "8"),
        ("5. Kế hoạch triển khai theo dòng thời gian", "8"),
        ("  5.1. Các giai đoạn dự án (Phase 1 – Phase 9)", "8"),
        ("6. Tổng hợp liên ngành", "18"),
        ("  6.1. Hồ sơ thành viên nhóm (Ma trận Belbin)", "18"),
        ("  6.2. Phối hợp liên ngành BBS – CIT", "19"),
        ("7. Chi phí dự án & Mô hình tài chính", "19"),
        ("  7.1. Dự toán chi phí (CAPEX & OPEX)", "19"),
        ("  7.2. Lợi ích tài chính & Hiệu quả kinh tế", "21"),
        ("8. Chiến lược quản trị rủi ro", "23"),
        ("  8.1. Nhận diện rủi ro", "23"),
        ("  8.2. Chiến lược giảm thiểu rủi ro", "24"),
        ("Tài liệu tham khảo", "26")
    ]
    for item_title, item_page in toc_data:
        add_toc_line(doc, item_title, item_page)

    doc.add_page_break()

    # ----------------------------------------------------
    # LIST OF FIGURES
    # ----------------------------------------------------
    add_list_title(doc, "Danh mục hình vẽ")
    
    figures_data = [
        ("Hình 1 Sơ đồ tổ chức nhân sự iLD Coffee (xây dựng từ nhân sự HR & Vận hành)", "5"),
        ("Hình 2 Sơ đồ Use Case toàn hệ thống", "13"),
        ("Hình 3 Kế hoạch triển khai tổng thể iLD Coffee", "16"),
        ("Hình 4 Chi tiết dòng tiền hoàn vốn từng tháng (Năm 1)", "22"),
        ("Hình 5 Dòng tiền dự án & Thời gian hoàn vốn", "22")
    ]
    for fig_title, fig_page in figures_data:
        add_toc_line(doc, fig_title, fig_page)

    doc.add_page_break()

    # ----------------------------------------------------
    # LIST OF TABLES
    # ----------------------------------------------------
    add_list_title(doc, "Danh mục bảng biểu")
    
    tables_data = [
        ("Bảng 1 Ma trận phân tích dự án SWOT", "7"),
        ("Bảng 2 Use Case cho Kỹ sư sản xuất", "10"),
        ("Bảng 3 Use Case cho Quản lý cấp trung & Giám sát sản xuất", "11"),
        ("Bảng 4 Use Case cho Chuyên viên Nhân sự", "11"),
        ("Bảng 5 Use Case cho Lãnh đạo HR / Ban Giám đốc", "11"),
        ("Bảng 6 Bảng yêu cầu phi chức năng", "12"),
        ("Bảng 7 Bảng yêu cầu tích hợp hệ thống", "12"),
        ("Bảng 8 Thiết kế hệ thống & Kiến trúc kỹ thuật", "13"),
        ("Bảng 9 Chỉ số thành công (KPIs)", "17"),
        ("Bảng 10 Danh sách thành viên nhóm", "18"),
        ("Bảng 11 Chi phí đầu tư ban đầu (CAPEX)", "20"),
        ("Bảng 12 Chi phí vận hành hàng năm (OPEX)", "21"),
        ("Bảng 13 Mức độ trưởng thành số HR trong bối cảnh iLD Coffee", "21"),
        ("Bảng 14 Bảng nhận diện rủi ro dự án", "24"),
        ("Bảng 15 Chiến lược và kế hoạch giảm thiểu rủi ro", "25")
    ]
    for tbl_title, tbl_page in tables_data:
        add_toc_line(doc, tbl_title, tbl_page)

    doc.add_page_break()

    # ----------------------------------------------------
    # DANH MỤC TỪ VIẾT TẮT
    # ----------------------------------------------------
    add_list_title(doc, "Danh mục từ viết tắt")
    build_table_abbreviations(doc, lang="VI")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 1: TỔNG QUAN VẤN ĐỀ
    # ----------------------------------------------------
    add_heading_1(doc, "1. Tổng quan vấn đề")
    
    add_heading_2(doc, "1.1. Bối cảnh doanh nghiệp")
    add_body_p(doc, "Công ty TNHH Cà phê iLD Việt Nam (iLD Coffee Vietnam Limited) là doanh nghiệp có vốn đầu tư nước ngoài (FDI) quy mô lớn, sở hữu nhà máy sản xuất cà phê sấy lạnh và sấy phun công nghệ cao đặt tại Khu công nghiệp Quốc tế Protrade, xã An Tây, thị xã Bến Cát, tỉnh Bình Dương. Nhà máy được trang bị dây chuyền chế biến tự động hóa hiện đại hàng đầu khu vực, với tổng quy mô nhân sự toàn công ty xấp xỉ 110 người.")
    add_body_p(doc, "Cơ cấu nhân sự của doanh nghiệp được phân bổ chuyên môn hóa giữa khối văn phòng quản lý và khối vận hành nhà máy. Khối vận hành trực tiếp bao gồm các kỹ sư sản xuất, kỹ sư cơ điện, kỹ sư điều khiển buồng sấy và tổ trưởng sản xuất. Đặc thù vận hành dây chuyền công nghiệp đòi hỏi sự liền mạch tuyệt đối trong việc luân chuyển thông tin tác nghiệp, các hướng dẫn quy chuẩn an toàn lao động (EHS), lịch vận hành nhà máy và các chính sách phúc lợi nhân sự.")
    
    # Figure 1 Table
    create_hierarchy_table(doc, lang="VI")
    add_caption(doc, "Hình 1: Sơ đồ tổ chức nhân sự iLD Coffee (xây dựng từ nhân sự HR & Vận hành)", is_figure=True)

    add_heading_2(doc, "1.2. Thực trạng & Vấn đề hiện tại")
    add_body_p(doc, "Dựa trên các buổi khảo sát và phỏng vấn trực tiếp với đại diện Ban Nhân sự (Chị Yến - HRM) và Bộ phận Vận hành Nhà máy (Anh Hoàng), nhóm nghiên cứu nhận diện các bất cập cốt lõi trong giao tiếp nội bộ như sau:")
    add_body_p(doc, "Thứ nhất, sự phân mảnh các kênh truyền thông nội bộ giữa các bộ phận. Mặc dù dây chuyền sản xuất của iLD Coffee đã được tự động hóa cao độ và đội ngũ kỹ sư vận hành thường xuyên làm việc tại các máy tính điều khiển cũng như phòng kỹ thuật xưởng kế bên, công ty hiện không cấp hộp thư điện tử (email doanh nghiệp) riêng cho từng cá nhân. Các thông báo từ ban lãnh đạo hiện phải luân chuyển qua nhiều kênh riêng rẽ như nhóm chat Zalo tự phát, bảng dán giấy tại cửa phân xưởng và trao đổi miệng, dẫn đến tình trạng thông tin dễ bị trôi, khó tra cứu văn bản quy định mới nhất và dữ liệu nội bộ bị phân tán.")
    add_body_p(doc, "Thứ hai, hiện trạng phân mảnh kênh giao tiếp không chính thống. Để kịp thời cập nhật lịch làm việc và thông báo nội bộ, các kỹ sư phải dựa vào các nhóm trò chuyện trên nền tảng mạng xã hội cá nhân (Zalo). Cách làm này tiềm ẩn nguy cơ mất an toàn thông tin sản xuất, dữ liệu nhân sự bị phân tán và không có sự kiểm soát tập trung từ phòng HR.")
    add_body_p(doc, "Thứ ba, sự thiếu hụt kênh tiếp nhận thắc mắc và khiếu nại bảo mật. Bộ phận Nhân sự vận hành với quy mô tinh gọn nhưng phải xử lý nhiều tác vụ hành chính và giải đáp sự vụ cho quy mô khoảng 110 nhân sự toàn nhà máy. Khi kỹ sư có khúc mắc về tiền lương, phụ cấp hay các vấn đề môi trường làm việc, việc phản ánh trực tiếp hoặc qua tin nhắn cá nhân đôi khi tạo tâm lý e ngại. Việc thiếu một kênh tiếp nhận có mã tra cứu theo dõi và cơ chế bảo mật danh tính khiến ban giám đốc khó nắm bắt kịp thời các bất cập phát sinh từ thực tế sản xuất.")
    add_body_p(doc, "Thứ tư, bất cập trong tra cứu chính sách và quy chế nội bộ. Các tài liệu quy định về an toàn EHS, chế độ đãi ngộ, bảo hiểm được lưu trữ ở dạng tệp giấy hoặc file nén phân tán. Kỹ sư xưởng không nắm rõ các văn bản quy định nào đang còn hiệu lực và văn bản nào đã hết hạn, gây khó khăn cho việc tự tra cứu quyền lợi chính đáng.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 2: MỤC ĐÍCH & MỤC TIÊU DỰ ÁN
    # ----------------------------------------------------
    add_heading_1(doc, "2. Mục đích & Mục tiêu dự án")
    
    add_heading_2(doc, "2.1. Mục đích tổng quát")
    add_body_p(doc, "Mục đích bao trùm của đồ án liên ngành ICPC 200 là tiến hành nghiên cứu thực chứng, phân tích yêu cầu nghiệp vụ và xây dựng bản nguyên mẫu Cổng thông tin nội bộ doanh nghiệp trên nền tảng Web tương thích đa thiết bị (Internal Company Portal, giải pháp được nhóm đặt tên đại diện là iLD Together). Đồ án thiết lập cầu nối thông tin số hóa tập trung, an toàn và trực quan giữa Ban Lãnh đạo, Phòng Nhân sự và toàn thể đội ngũ kỹ sư sản xuất tại nhà máy, khắc phục tình trạng phân mảnh thông tin và hỗ trợ chuẩn hóa văn hóa doanh nghiệp minh bạch.")

    add_heading_2(doc, "2.2. Mục tiêu cụ thể (SMART)")
    add_body_p(doc, "Hệ thống mục tiêu của dự án được cấu trúc mạch lạc thành hai nhóm chỉ tiêu: Nhóm mục tiêu thực thi đồ án học thuật (Deliverables) và Nhóm mục tiêu kỳ vọng cho doanh nghiệp khi đưa vào vận hành thực tế (Target Business Outcomes):")
    add_subitem(doc, "Mục tiêu 1 (Specific - Sản phẩm cam kết đồ án):", "Xây dựng hoàn chỉnh hồ sơ đặc tả yêu cầu nghiệp vụ và thiết kế bản nguyên mẫu web tương tác (Interactive Web Prototype) mô phỏng 4 phân hệ chức năng cốt lõi đáp ứng các yêu cầu cơ sở của đề cương môn học:")
    add_subitem(doc, "(1)", "Bảng tin tức & Thông báo toàn nhà máy;")
    add_subitem(doc, "(2)", "Kho tra cứu sổ tay chính sách và quy chuẩn an toàn EHS có trạng thái hiệu lực;")
    add_subitem(doc, "(3)", "Cổng gửi thắc mắc nhân sự và phản ánh khiếu nại bảo mật có cấp Mã tra cứu yêu cầu (#TKT-XXX);")
    add_subitem(doc, "(4)", "Phân hệ thiệp cảm ơn đồng nghiệp (Thank You Card) và thông tin tuyển dụng nội bộ.")
    add_body_p(doc, "Các tính năng mở rộng nâng cao (bao gồm Trợ lý ảo AI FAQ tra cứu chính sách tức thì và các phân hệ vinh danh nâng cao) được nhóm thiết kế chi tiết tại Giai đoạn 4.")
    add_subitem(doc, "Mục tiêu 2 (Measurable - Đo lường được):", "Thiết kế đầy đủ 100% các màn hình kịch bản nghiệp vụ theo các Use Case chính của 4 phân hệ cốt lõi; hoàn thiện bộ tài liệu đặc tả kiến trúc hệ thống; và thực hiện các phiên đánh giá trải nghiệm nguyên mẫu (Usability Testing) với đại diện người dùng nhằm bảo đảm tính tiện dụng và độ hài lòng trên môi trường trình duyệt.")
    add_subitem(doc, "Mục tiêu 3 (Achievable - Tính khả thi học thuật):", "Phạm vi thực hiện của đồ án tập trung vào nghiên cứu nghiệp vụ, mô hình hóa giải pháp và xây dựng nguyên mẫu web tương tác (Interactive Web Prototype) có thể trình diễn trực quan trên trình duyệt máy tính và điện thoại. Nhóm sinh viên không triển khai hạ tầng máy chủ thương mại hay can thiệp vào hệ thống sản xuất của nhà máy, bảo đảm tính khả thi hoàn hảo trong năng lực và nguồn lực của đồ án môn học.")
    add_subitem(doc, "Mục tiêu 4 (Relevant - Kỳ vọng nghiệp vụ doanh nghiệp):", "Đề xuất giải pháp bám sát các tiêu chí thành công (Success Criteria) mà đề cương dự án iLD Coffee đặt ra khi đưa vào vận hành thực tế: hướng tới cắt giảm ít nhất 70% thời gian xử lý các tác vụ quản lý yêu cầu thuộc phòng ban HR (nhờ cơ chế phân luồng ticket và kho tra cứu tự phục vụ); chuẩn hóa quy trình xử lý thắc mắc với hạn cam kết SLA 7–15 ngày; và kết nối toàn diện ~110 nhân sự trên các thiết bị sẵn có.")
    add_subitem(doc, "Mục tiêu 5 (Time-bound - Thời hạn cam kết):", "Toàn bộ các nội dung nghiên cứu thực địa, khảo sát người dùng, lập hồ sơ đặc tả kiến trúc và thiết kế nguyên mẫu tương tác được cam kết hoàn thành chính xác trong tiến độ 11 tuần học tập chính khóa của môn học ICPC 200 (Tháng 10 – Tháng 12/2026).")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 3: PHÂN TÍCH DỰ ÁN (SWOT)
    # ----------------------------------------------------
    add_heading_1(doc, "3. Phân tích dự án (Ma trận SWOT)")
    add_body_p(doc, "Để bảo đảm tính khả thi chiến lược và định vị chính xác các yếu tố nội tại cũng như tác động môi trường bên ngoài của dự án iLD Together, nhóm nghiên cứu đã xây dựng ma trận phân tích SWOT toàn diện, phản ánh đúng đặc thù sản xuất công nghiệp của nhà máy cà phê:")
    
    # Table 1: SWOT Table
    create_swot_table(doc, lang="VI")
    add_caption(doc, "Bảng 1: Ma trận phân tích dự án SWOT")
    
    add_body_p(doc, "Từ ma trận SWOT, nhóm nghiên cứu xây dựng các định hướng hành động chiến lược như sau:")
    add_subitem(doc, "(1) Chiến lược S-O:", "Tận dụng sự bảo trợ của Ban Lãnh đạo và tỷ lệ sở hữu điện thoại thông minh cao của đội ngũ kỹ sư để đẩy nhanh tốc độ tiếp cận cổng thông tin qua các điểm quét mã QR dán tại cửa phân xưởng.")
    add_subitem(doc, "(2) Chiến lược W-O:", "Chuẩn hóa luồng tiếp nhận thắc mắc có mã tra cứu và tổ chức kho tài liệu số hóa tự phục vụ, giúp kỹ sư tra cứu nhanh chóng ngay trên thiết bị sẵn có mà không phát sinh thủ tục trung gian.")
    add_subitem(doc, "(3) Chiến lược S-T:", "Xây dựng quy trình xử lý minh bạch có cam kết thời gian phản hồi (SLA) rõ ràng và bảng tin chính thống để từng bước thay thế thói quen phụ thuộc vào các nhóm chat mạng xã hội tự phát.")
    add_subitem(doc, "(4) Chiến lược W-T:", "Thiết kế giao diện siêu tinh gọn, tối ưu hóa tải trang nhẹ dưới 500KB và tương thích cao trên thiết bị di động để kỹ sư dễ dàng thao tác nhanh, không gây gián đoạn công việc sản xuất.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 4: PHƯƠNG PHÁP LUẬN & TIẾP CẬN
    # ----------------------------------------------------
    add_heading_1(doc, "4. Phương pháp luận & Tiếp cận")
    add_body_p(doc, "Đồ án được triển khai dựa trên sự tích hợp chặt chẽ của ba khung phương pháp luận học thuật và quản trị dự án chuẩn mực quốc tế:")
    add_subitem(doc, "1. Khung quản trị linh hoạt Agile Scrum:", "Toàn bộ tiến độ 11 tuần của đồ án được chia thành các chu kỳ chạy nước rút (Sprint) kéo dài 2 tuần. Nhóm duy trì các buổi họp đồng bộ tiến độ hàng tuần, rà soát danh mục công việc tồn đọng (Product Backlog) và liên tục tiếp nhận phản hồi hiệu chỉnh từ giảng viên hướng dẫn cũng như đại diện phòng HR iLD Coffee.")
    add_subitem(doc, "2. Quy trình Tư duy thiết kế (Stanford Design Thinking 5 bước):", "Quy trình phát triển giải pháp lấy người dùng làm trung tâm được triển khai bài bản qua 5 giai đoạn liên hoàn:")
    add_subitem(doc, "(1) Thấu cảm (Empathize):", "Phỏng vấn sâu đại diện HR và Vận hành nhà máy, kết hợp quan sát thực địa tại các phân xưởng;")
    add_subitem(doc, "(2) Xác định (Define):", "Xây dựng hồ sơ chân dung người dùng (User Personas) và ma trận Nhu cầu - Thấu cảm;")
    add_subitem(doc, "(3) Lên ý tưởng (Ideate):", "Phác thảo luồng nghiệp vụ tương tác và hệ thống khung giao diện (Wireframes);")
    add_subitem(doc, "(4) Tạo mẫu (Prototype):", "Xây dựng bản nguyên mẫu web tương tác (Interactive Web Prototype) trực quan;")
    add_subitem(doc, "(5) Kiểm thử (Test):", "Thực hiện các phiên đánh giá trải nghiệm thực tế với kỹ sư nhà máy và ghi nhận phản hồi cải tiến.")
    add_subitem(doc, "3. Phương pháp nghiên cứu hỗn hợp (Mixed Methods Research):", "Kết hợp nhuần nhuyễn giữa nghiên cứu định lượng (thiết kế bộ công cụ khảo sát 20 câu hỏi bao quát 5 khía cạnh trải nghiệm) và nghiên cứu định tính (phỏng vấn bán cấu trúc với 8 đại diện từ các phòng ban HR, Vận hành, Kỹ thuật và Giám sát sản xuất) nhằm bảo đảm mọi quyết định thiết kế đều dựa trên dữ liệu thực chứng vững chắc.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 5: KẾ HOẠCH TRIỂN KHAI THEO DÒNG THỜI GIAN
    # ----------------------------------------------------
    add_heading_1(doc, "5. Kế hoạch triển khai theo dòng thời gian")
    add_heading_2(doc, "5.1. Các giai đoạn dự án")
    add_body_p(doc, "Vòng đời dự án tổng thể được hoạch định qua 9 giai đoạn logic. Trong đó, Giai đoạn 1 đến Giai đoạn 3 và Giai đoạn 9 là phạm vi thực hiện đồ án học thuật bắt buộc theo đề cương ICPC 200 tại trường Đại học Quốc tế Miền Đông; Giai đoạn 4 là phần mở rộng nâng cao; và Giai đoạn 5 đến Giai đoạn 8 đóng vai trò là khung quy chuẩn và kế hoạch đề xuất dành cho doanh nghiệp tham khảo khi đưa vào vận hành thực tế:")

    # Phase 1
    add_phase_title(doc, "GIAI ĐOẠN 1: HÌNH THÀNH Ý TƯỞNG & KHỞI ĐỘNG DỰ ÁN (PHASE 1: IDEATION & INITIATION)")
    add_subitem(doc, "1.1 Nhận diện vấn đề & Phân tích cơ hội:", "Xác định các nút thắt giao tiếp giữa các phân xưởng sản xuất và khối văn phòng; phân tích độ trễ phản hồi thắc mắc; đánh giá tính cấp thiết của việc số hóa kênh thông tin nội bộ tại iLD Coffee.")
    add_subitem(doc, "1.2 Xác định các bên liên quan:", "Các nhóm đối tượng chính bao gồm: Kỹ sư vận hành sản xuất, Quản lý/Giám sát sản xuất, Bộ phận Nhân sự, Trưởng phòng HR (chị Yến), Trưởng phòng Vận hành (anh Hoàng) và Ban Giám đốc.")
    add_subitem(doc, "1.3 Xác định phạm vi dự án (In-scope vs. Out-of-scope):", "Trong phạm vi: Nghiên cứu hiện trạng, hồ sơ đặc tả yêu cầu, bản nguyên mẫu web tương tác (Interactive Web Prototype) mô phỏng 4 module chức năng, mã tra cứu ticket (#TKT-XXX) có tùy chọn ẩn danh, kho sổ tay chính sách; Ngoài phạm vi: Lập trình production backend thương mại, mua sắm phần cứng máy chấm công/thiết bị chuyên biệt, tính lương tự động, quy trình duyệt nghỉ phép.")
    add_subitem(doc, "1.4 Nghiên cứu tính khả thi:", "Khảo sát và khẳng định tính khả thi kỹ thuật của giải pháp web tương thích đa thiết bị, khả năng vận hành tinh gọn không làm phát sinh nhân sự quản trị, tính khả thi tài chính và tuân thủ quy định pháp luật lao động hiện hành.")
    add_subitem(doc, "1.5 Ban hành Điều lệ dự án (Project Charter):", "Xác lập tuyên ngôn mục tiêu dự án, phân công trách nhiệm nhóm theo vai trò Belbin và thiết lập các mốc kiểm soát tiến độ tuần.")

    # Phase 2
    add_phase_title(doc, "GIAI ĐOẠN 2: PHÂN TÍCH YÊU CẦU HỆ THỐNG (PHASE 2: REQUIREMENTS ANALYSIS)")
    add_subitem(doc, "2.1 Bảng yêu cầu chức năng (Functional Requirements):", "Hệ thống hóa toàn bộ các Use Case nghiệp vụ cho 4 nhóm tác nhân vận hành chính:")
    
    # Table 2
    build_table_2(doc, lang="VI")
    add_caption(doc, "Bảng 2: Use Case cho Kỹ sư sản xuất")
    
    # Table 3
    build_table_3(doc, lang="VI")
    add_caption(doc, "Bảng 3: Use Case cho Quản lý cấp trung & Giám sát sản xuất")
    
    # Table 4
    build_table_4(doc, lang="VI")
    add_caption(doc, "Bảng 4: Use Case cho Chuyên viên Nhân sự")
    
    # Table 5
    build_table_5(doc, lang="VI")
    add_caption(doc, "Bảng 5: Use Case cho Lãnh đạo HR / Ban Giám đốc")

    add_subitem(doc, "2.2 Bảng yêu cầu phi chức năng (Non-Functional Requirements):", "Xác lập tiêu chuẩn hiệu năng cao, bảo mật chặt chẽ và tính tương thích thiết bị:")
    
    # Table 6
    build_table_6(doc, lang="VI")
    add_caption(doc, "Bảng 6: Bảng yêu cầu phi chức năng")

    add_subitem(doc, "2.3 Bảng yêu cầu tích hợp hệ thống (Integration Requirements):", "Quy định cơ chế kết nối danh bạ và lưu trữ dữ liệu an toàn:")
    
    # Table 7
    build_table_7(doc, lang="VI")
    add_caption(doc, "Bảng 7: Bảng yêu cầu tích hợp hệ thống")

    add_subitem(doc, "2.4 Xác thực yêu cầu nghiệp vụ:", "Tổ chức phiên phản biện và ký biên bản xác thực yêu cầu nghiệp vụ với đại diện quản lý nhân sự nhà máy iLD Coffee.")

    # Phase 3
    add_phase_title(doc, "GIAI ĐOẠN 3: THIẾT KẾ HỆ THỐNG & TẠO NGUYÊN MẪU (PHASE 3: SYSTEM DESIGN & PROTOTYPE)")
    add_subitem(doc, "3.1 Đặc tả thiết kế hệ thống & Kiến trúc kỹ thuật:", "Lựa chọn ngăn xếp công nghệ hiện đại, ổn định và có khả năng mở rộng cao:")
    
    # Table 8
    build_table_8(doc, lang="VI")
    add_caption(doc, "Bảng 8: Thiết kế hệ thống & Kiến trúc kỹ thuật")

    add_subitem(doc, "3.2 Sơ đồ Use Case và Kiến trúc tương tác toàn hệ thống:", "Mô hình hóa trực quan luồng tương tác giữa các tác nhân và ranh giới bảo mật RBAC:")
    
    # Figure 2 Table
    create_use_case_table(doc, lang="VI")
    add_caption(doc, "Hình 2: Sơ đồ Use Case toàn hệ thống", is_figure=True)

    add_subitem(doc, "3.3 Xây dựng bản mẫu tương tác (Interactive Web Prototype):", "Hoàn thiện bản nguyên mẫu giao diện người dùng có khả năng tương tác trực quan 4 phân hệ cốt lõi: gửi ticket thắc mắc có mã tra cứu, đọc bảng tin nhà máy, tra cứu sổ tay chính sách và xem tin tức tuyển dụng nội bộ. Bản nguyên mẫu được tối ưu hóa hiển thị mượt mà trên cả trình duyệt máy tính và điện thoại di động mà không đòi hỏi cài đặt ứng dụng phức tạp.")
    
    # Scope Boundary Note
    p_bound = doc.add_paragraph()
    p_bound.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_bound.paragraph_format.space_before = Pt(8)
    p_bound.paragraph_format.space_after = Pt(8)
    p_bound.paragraph_format.line_spacing = 1.5
    r_b1 = p_bound.add_run("─── (RANH GIỚI HỌC THUẬT: PHẠM VI BẮT BUỘC CỦA ĐỒ ÁN MÔN HỌC ĐẾN ĐÂY LÀ HOÀN TẤT) ───\n")
    r_b1.font.bold = True
    r_b1.font.color.rgb = RGBColor(180, 50, 50)
    r_b2 = p_bound.add_run("Ghi chú học thuật: Theo đề cương môn học ICPC 200, phạm vi bắt buộc của sinh viên kết thúc tại Giai đoạn 3 (sau khi hoàn tất khảo sát, đặc tả yêu cầu và xây dựng nguyên mẫu tương tác cho 4 phân hệ cơ sở). Từ Giai đoạn 4 trở đi là phần phát triển mở rộng ngoài yêu cầu tối thiểu, được nhóm phân định rõ thành: (1) Các tính năng mở rộng nhóm đã chủ động hoàn thành thiết kế nguyên mẫu; và (2) Khung kiến trúc lý thuyết trên giấy cùng lộ trình triển khai đề xuất cho doanh nghiệp tham khảo khi đưa vào thực tế.")
    r_b2.font.italic = True
    r_b2.font.size = Pt(9.5)

    # Phase 4
    add_phase_title(doc, "GIAI ĐOẠN 4: PHÁT TRIỂN NÂNG CAO & MÔ HÌNH HÓA KIẾN TRÚC MỞ RỘNG (PHASE 4: EXTENDED ENGINEERING & ADVANCED MODELING)")
    add_body_p(doc, "Trong giai đoạn phát triển nâng cao (nằm ngoài phạm vi bắt buộc của môn học), nhóm nghiên cứu phân định rõ ràng giữa hai nhóm nội dung: Nhóm tính năng mở rộng đã hoàn thành thiết kế nguyên mẫu tương tác, và Nhóm đề xuất kiến trúc lý thuyết trên giấy dành cho doanh nghiệp tham khảo:")
    
    # 4A: Đã hoàn thiện thiết kế nguyên mẫu
    add_subitem(doc, "4.1 Tích hợp Trợ lý ảo AI FAQ Chatbot (Đã hoàn thiện thiết kế nguyên mẫu):", "Xây dựng thử nghiệm thành công tính năng Trợ lý ảo AI FAQ (AI Chatbot PoC) tra cứu chính sách và an toàn EHS tức thì dựa trên kỹ thuật tìm kiếm ngữ nghĩa văn bản nội bộ. Kết quả kiểm thử thực nghiệm trên nguyên mẫu đạt thời gian phản hồi ấn tượng từ 3–4 giây, đáp ứng chính xác chỉ tiêu kỹ thuật mà doanh nghiệp kỳ vọng đối với tính năng tùy chọn này.")
    add_subitem(doc, "4.2 Phân hệ Gắn kết văn hóa & Chúc mừng sinh nhật (Đã hoàn thiện thiết kế nguyên mẫu):", "Hoàn thiện giao diện và kịch bản tương tác của phân hệ Thiệp cảm ơn đồng nghiệp (Thank You Card) và bảng thông báo Chúc mừng sinh nhật tự động (Birthday Wishes) kèm cơ chế duyệt hiển thị, tạo nét văn hóa ghi nhận và gắn kết trong môi trường nhà máy.")
    add_subitem(doc, "4.3 Tối ưu hóa trải nghiệm di động phản hồi (Đã hoàn thiện thiết kế nguyên mẫu):", "Thiết kế giao diện chạm tối ưu trên điện thoại thông minh cá nhân với các phím bấm kích thước lớn (tối thiểu 48x48px), phông chữ rõ nét và bố cục một chạm giúp kỹ sư thao tác nhanh chóng và thuận tiện.")
    
    # 4B: Đề xuất kiến trúc trên giấy
    add_subitem(doc, "4.4 Thiết kế kiến trúc đường ống CI/CD & Máy chủ Production (Mô hình hóa lý thuyết):", "Lập hồ sơ đặc tả mô hình triển khai hạ tầng đám mây phân tán, quy trình tích hợp và kiểm thử tự động qua GitHub Actions, bảo đảm độ sẵn sàng 99,9% và khả năng mở rộng nếu doanh nghiệp đưa vào vận hành thực tế.")
    add_subitem(doc, "4.5 Cơ chế đồng bộ dữ liệu nhân sự tự động (Đặc tả tích hợp trên giấy):", "Thiết kế lược đồ API dịch vụ nền (Background Service) phục vụ đồng bộ định kỳ danh bạ nhân sự, cập nhật mã định danh và cơ cấu tổ chức từ tệp dữ liệu nội bộ của phòng HR vào hệ thống portal.")

    # Phase 5
    add_phase_title(doc, "GIAI ĐOẠN 5: KIỂM THỬ TOÀN DIỆN & QA (KHUNG QUY CHUẨN ĐỀ XUẤT CHO DOANH NGHIỆP)")
    add_subitem(doc, "5.1 Khung kiểm thử chức năng & Hồi quy (Đề xuất kịch bản):", "Xây dựng ma trận kịch bản kiểm thử bao phủ toàn bộ các luồng nghiệp vụ: đăng tin, tra cứu chính sách, gửi ticket bảo mật và luồng xử lý thắc mắc.")
    add_subitem(doc, "5.2 Kiểm thử hiệu năng & Tải đồng thời (Kịch bản mô phỏng):", "Đặc tả kịch bản kiểm thử tải mô phỏng 100 kết nối truy cập đồng thời vào giờ cao điểm, bảo đảm ngưỡng thời gian phản hồi máy chủ < 1,5 giây.")
    add_subitem(doc, "5.3 Quy trình kiểm thử chấp nhận người dùng (Khung UAT khuyến nghị):", "Đề xuất quy trình thử nghiệm thực tế với đại diện kỹ sư các phân xưởng và bộ phận HR; thiết lập biên bản nghiệm thu và danh mục theo dõi xử lý lỗi.")

    # Phase 6
    add_phase_title(doc, "GIAI ĐOẠN 6: CHUẨN BỊ TRIỂN KHAI GO-LIVE (KẾ HOẠCH HÀNH ĐỘNG DOANH NGHIỆP)")
    add_subitem(doc, "6.1 Khảo sát vị trí & Bố trí điểm quét mã QR xưởng:", "Khuyến nghị thiết lập hệ thống bảng quét mã QR bền nhiệt tại các cửa ra vào phân xưởng và khu vực sinh hoạt chung; tận dụng tối đa máy tính xưởng và điện thoại cá nhân (BYOD).")
    add_subitem(doc, "6.2 Bộ tài liệu hướng dẫn vận hành & Sổ tay người dùng:", "Biên soạn mẫu sổ tay hướng dẫn nhanh dạng infographic dành cho kỹ sư xưởng; tài liệu hướng dẫn quy trình tiếp nhận và phân loại ticket dành cho phòng HR.")
    add_subitem(doc, "6.3 Khung đào tạo & Quản trị thay đổi (Change Management):", "Xây dựng kế hoạch hướng dẫn nhanh 15 phút trực tiếp tại các tổ chuyền; tập huấn kỹ năng điều phối ticket cho nhân sự phụ trách phòng HR.")

    # Phase 7
    add_phase_title(doc, "GIAI ĐOẠN 7: TRIỂN KHAI & RA MẮT HỆ THỐNG (LỘ TRÌNH RA MẮT KHUYẾN NGHỊ)")
    add_subitem(doc, "7.1 Kế hoạch ra mắt thử nghiệm (Pilot Launch):", "Đề xuất triển khai thử nghiệm có kiểm soát trong phạm vi 1 phân xưởng sản xuất và 1 bộ phận văn phòng để đánh giá mức độ tương tác và ghi nhận góp ý.")
    add_subitem(doc, "7.2 Kế hoạch mở rộng toàn nhà máy (Company-wide Rollout):", "Lộ trình mở rộng cho khoảng 110 nhân sự toàn công ty; kích hoạt đồng loạt các điểm quét mã QR tại các cửa xưởng.")
    add_subitem(doc, "7.3 Khung giám sát vận hành liên tục:", "Thiết lập các tiêu chí theo dõi độ ổn định hệ thống theo thời gian thực; giám sát tốc độ giải quyết ticket và tỷ lệ phản hồi đúng hạn cam kết SLA.")

    # Phase 8
    add_phase_title(doc, "GIAI ĐOẠN 8: HỖ TRỢ VẬN HÀNH & CẢI TIẾN LIÊN TỤC (ĐỊNH HƯỚNG DÀI HẠN)")
    add_subitem(doc, "8.1 Khung bảo trì định kỳ & An toàn dữ liệu:", "Quy trình rà soát định kỳ, cập nhật các bản vá bảo mật và sao lưu dữ liệu tự động lên vùng lưu trữ độc lập.")
    add_subitem(doc, "8.2 Cơ chế đánh giá hiệu quả định kỳ:", "Đo lường các chỉ số cốt lõi (tỷ lệ kỹ sư truy cập thường xuyên, mức độ tuân thủ hạn cam kết SLA, điểm đánh giá sao); đối chiếu với các mục tiêu đề ra.")
    add_subitem(doc, "8.3 Định hướng nâng cấp kho tri thức số:", "Mở rộng kho tri thức cho Trợ lý ảo AI khi nhà máy ban hành các chính sách phúc lợi và quy chế an toàn mới.")

    # Figure 3 Table (Gantt Chart)
    create_gantt_table(doc, lang="VI")
    add_caption(doc, "Hình 3: Kế hoạch triển khai tổng thể iLD Coffee", is_figure=True)

    # Phase 9
    add_phase_title(doc, "GIAI ĐOẠN 9: ĐÁNH GIÁ DỰ ÁN & CHUYỂN GIAO HỌC THUẬT (PHASE 9: PROJECT EVALUATION & CLOSURE)")
    add_subitem(doc, "9.1 Đánh giá dự án & Chỉ số thành công (KPIs):", "Hệ thống chỉ số đo lường hiệu quả chuyển đổi số tại iLD Coffee:")
    
    # Table 9
    build_table_9(doc, lang="VI")
    add_caption(doc, "Bảng 9: Chỉ số thành công (KPIs)")

    add_subitem(doc, "9.2 Báo cáo nghiệm thu & Bảo vệ đồ án học thuật:", "Bảo vệ đồ án trước Hội đồng học thuật Đại học Quốc tế Miền Đông; công bố kết quả nghiên cứu và trình diễn trực quan bản nguyên mẫu tương tác.")
    add_subitem(doc, "9.3 Tổng kết đồ án liên ngành & Ranh giới chuyển giao:", "Hoàn tất hồ sơ học thuật, tổng kết các bài học kinh nghiệm phối hợp giữa hai khối ngành BBS – CIT và hoàn thành môn học ICPC 200. Việc chuyển giao mã nguồn hoặc tài liệu kỹ thuật thực tế cho doanh nghiệp sẽ được thực hiện thông qua thỏa thuận hợp tác riêng nếu iLD Coffee có nhu cầu tiếp nhận.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 6: TỔNG HỢP LIÊN NGÀNH
    # ----------------------------------------------------
    add_heading_1(doc, "6. Tổng hợp liên ngành")
    
    add_heading_2(doc, "6.1. Hồ sơ thành viên nhóm (Ma trận Belbin)")
    add_body_p(doc, "Đội ngũ thực hiện đồ án bao gồm 7 sinh viên ưu tú đến từ Khoa Quản trị Kinh doanh (BBS) và Khoa Công nghệ Thông tin (CIT), được phân bổ vai trò khoa học dựa trên mô hình vai trò nhóm Belbin (Belbin Team Roles):")
    
    # Table 10
    build_table_10(doc, lang="VI")
    add_caption(doc, "Bảng 10: Danh sách thành viên nhóm")

    add_heading_2(doc, "6.2. Phối hợp liên ngành BBS – CIT")
    add_body_p(doc, "Sức mạnh cốt lõi của đồ án ICPC 200 nằm ở sự giao thoa hài hòa giữa tư duy kinh doanh - quản trị của BBS và năng lực kiến trúc công nghệ sắc bén của CIT:")
    add_body_p(doc, "Khối ngành BBS giữ vai trò làm chủ bài toán doanh nghiệp: nghiên cứu thực địa, phỏng vấn sâu với đại diện HR iLD Coffee, thấu hiểu rào cản tâm lý của kỹ sư trực tiếp sản xuất, chuẩn hóa cấu trúc nội dung truyền thông, xây dựng mô hình tài chính hoàn vốn và hoạch định chiến lược quản trị thay đổi.")
    add_body_p(doc, "Khối ngành CIT chuyển hóa các yêu cầu kinh doanh thành sản phẩm số hoàn chỉnh: thiết kế kiến trúc hệ thống hiện đại, lập trình giao diện thích ứng đa màn hình, bảo đảm an toàn dữ liệu và tối ưu hóa trải nghiệm một chạm cho kỹ sư nhà máy.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 7: CHI PHÍ DỰ ÁN & MÔ HÌNH TÀI CHÍNH
    # ----------------------------------------------------
    add_heading_1(doc, "7. Chi phí dự án & Mô hình tài chính")
    
    add_heading_2(doc, "7.1. Dự toán chi phí (CAPEX & OPEX)")
    add_body_p(doc, "Mô hình tài chính của dự án được xây dựng dựa trên nguyên tắc tối ưu hóa chi phí đầu tư ban đầu, bám sát quy mô thực tế ~110 nhân sự của nhà máy iLD Coffee:")
    
    # Table 11
    build_table_11(doc, lang="VI")
    add_caption(doc, "Bảng 11: Chi phí đầu tư ban đầu (CAPEX)")
    
    # Table 12
    build_table_12(doc, lang="VI")
    add_caption(doc, "Bảng 12: Chi phí vận hành hàng năm (OPEX)")

    add_heading_2(doc, "7.2. Lợi ích tài chính & Hiệu quả kinh tế")
    add_body_p(doc, "Hiệu quả đầu tư của cổng thông tin iLD Together được chứng minh thuyết phục qua mô hình trưởng thành số HR và phân tích dòng tiền hoàn vốn thực tế:")
    
    # Table 13
    build_table_13(doc, lang="VI")
    add_caption(doc, "Bảng 13: Mức độ trưởng thành số HR trong bối cảnh iLD Coffee")
    
    # Figure 4 Table
    create_cashflow_table(doc, lang="VI")
    add_caption(doc, "Hình 4: Chi tiết dòng tiền hoàn vốn từng tháng (Năm 1)", is_figure=True)
    
    # Figure 5 Table
    create_breakeven_table(doc, lang="VI")
    add_caption(doc, "Hình 5: Dòng tiền dự án & Thời gian hoàn vốn", is_figure=True)

    add_body_p(doc, "Mô hình tài chính của dự án được lượng hóa trên cơ sở phân tích Chi phí - Lợi ích (CBA) gắn chặt với mục tiêu năng suất thực tế tại nhà máy iLD Coffee:")
    add_subitem(doc, "1. Chi phí đầu tư & vận hành tinh gọn:", "Tổng vốn đầu tư ban đầu (CAPEX) được tối ưu ở mức 18.000.000 VNĐ ($750 USD) nhờ tận dụng 100% thiết bị máy tính sẵn có tại xưởng và điện thoại cá nhân (BYOD) của nhân sự, không phát sinh chi phí mua sắm thiết bị phần cứng cồng kềnh. Chi phí vận hành hàng năm (OPEX) chỉ 20.400.000 VNĐ/năm ($850 USD/năm, tương đương ~1.700.000 VNĐ/tháng) cho máy chủ đám mây, cơ sở dữ liệu PostgreSQL quản lý, tên miền/SSL và hạn mức token cho trợ lý ảo AI FAQ.")
    add_subitem(doc, "2. Lợi ích kinh tế thu hồi từ năng suất lao động:", "Bám sát chỉ tiêu cam kết trong Project Brief ('Giảm ít nhất 70% thời gian xử lý các tác vụ quản lý yêu cầu thuộc phòng ban HR'), hệ thống giúp phòng HR tiết kiệm 245 giờ lao động hành chính/năm. Đồng thời, việc tra cứu chính sách tức thì qua kho tri thức FAQ và trợ lý AI giúp 110 kỹ sư sản xuất tiết kiệm trung bình 39 phút/người/tháng (tương đương ~9–10 phút/người/tuần, tổng cộng 858 giờ/năm toàn nhà máy) thời gian di chuyển, tìm kiếm và chờ đợi giải đáp thắc mắc. Tổng thời gian lao động hữu ích thu hồi cho nhà máy đạt 1.103 giờ/năm, tương đương giá trị kinh tế 55.150.000 VNĐ/năm ($2.298 USD/năm) theo đơn giá nhân công định mức 50.000 VNĐ/giờ.")
    add_subitem(doc, "3. Các chỉ số tài chính cốt lõi:", "Dòng tiền tiết kiệm ròng hàng năm đạt +34.750.000 VNĐ/năm (+1.448 USD/năm). Thời gian hoàn vốn đầu tư (Payback Period) đạt chính xác tại Tháng thứ 6,2 (ngay trong Năm thứ nhất); Tỷ suất hoàn vốn nội bộ (IRR) đạt 168,5%; Tỷ suất sinh lời ROI Năm 1 đạt 93,1%, ROI lũy kế 3 năm đạt 479,2%, và ROI lũy kế 5 năm đạt 865,3%; Giá trị hiện giá thuần sau 3 năm (NPV với tỷ suất chiết khấu 10%) đạt +68.419.775 VNĐ (+2.851 USD).")
    add_body_p(doc, "Khác biệt hoàn toàn với các báo giá mang tính thương mại phóng đại của các nhà cung cấp bên ngoài, phương án của nhóm liên ngành BBS – CIT phản ánh đúng vai trò chuyển giao công nghệ học thuật: giải pháp tinh gọn, bám sát nghiệp vụ thực tế, chứng minh tính khả thi kinh tế vượt trội và mang lại giá trị gia tăng bền vững cho doanh nghiệp.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 8: CHIẾN LƯỢC QUẢN TRỊ RỦI RO
    # ----------------------------------------------------
    add_heading_1(doc, "8. Chiến lược quản trị rủi ro")
    
    add_heading_2(doc, "8.1. Nhận diện rủi ro")
    add_body_p(doc, "Để bảo đảm dự án vận hành an toàn và bền vững, nhóm nghiên cứu đã nhận diện và định lượng 8 rủi ro trọng yếu trên 5 khía cạnh:")
    
    # Table 14
    build_table_14(doc, lang="VI")
    add_caption(doc, "Bảng 14: Bảng nhận diện rủi ro dự án")

    add_heading_2(doc, "8.2. Chiến lược giảm thiểu rủi ro")
    add_body_p(doc, "Tương ứng với các rủi ro nhận diện, kế hoạch hành động giảm thiểu và phương án ứng phó dự phòng được thiết lập cụ thể:")
    
    # Table 15
    build_table_15(doc, lang="VI")
    add_caption(doc, "Bảng 15: Chiến lược và kế hoạch giảm thiểu rủi ro")

    doc.add_page_break()

    # ----------------------------------------------------
    # REFERENCES
    # ----------------------------------------------------
    add_heading_1(doc, "Tài liệu tham khảo")
    
    refs_data = [
        "Agile Alliance. (2001). Manifesto for Agile Software Development. Retrieved from https://agilemanifesto.org/",
        "Belbin, R. M. (2010). Management Teams: Why They Succeed or Fail (3rd ed.). London: Routledge.",
        "Brown, T. (2009). Change by Design: How Design Thinking Transforms Organizations and Inspires Innovation. New York: HarperBusiness.",
        "Creswell, J. W., & Creswell, J. D. (2018). Research Design: Qualitative, Quantitative, and Mixed Methods Approaches (5th ed.). Thousand Oaks: SAGE Publications.",
        "Davis, F. D. (1989). Perceived usefulness, perceived ease of use, and user acceptance of information technology. MIS Quarterly, 13(3), 319-340.",
        "iLD Coffee Vietnam Limited. (2026). Factory Operational Overview & Plant Operational Guidelines. Internal Documentation.",
        "Quốc hội nước CHXHCN Việt Nam. (2019). Bộ luật Lao động số 45/2019/QH14. Hà Nội: Nhà xuất bản Chính trị Quốc gia Sự thật.",
        "Ulrich, D., & Dulebohn, J. H. (2015). Are we there yet? What's next for HR. Human Resource Management Review, 25(2), 188-204."
    ]
    for r_item in refs_data:
        p_ref = doc.add_paragraph()
        p_ref.paragraph_format.left_indent = Inches(0.5)
        p_ref.paragraph_format.first_line_indent = Inches(-0.5)
        p_ref.paragraph_format.space_after = Pt(6)
        p_ref.paragraph_format.line_spacing = 1.5
        p_ref.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r_rf = p_ref.add_run(r_item)
        r_rf.font.name = "Times New Roman"
        r_rf.font.size = Pt(12)

    try:
        doc.save(output_path)
        print(f"Vietnamese report successfully updated and saved to: {output_path}")
    except PermissionError:
        alt_path = output_path.replace(".docx", "_updated.docx")
        doc.save(alt_path)
        print(f"Notice: '{output_path}' is currently open in Microsoft Word.")
        print(f"Saved fresh update to: {alt_path}")

if __name__ == "__main__":
    target = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "report_vn.docx")
    build_vietnamese_report(target)
