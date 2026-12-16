# -*- coding: utf-8 -*-
"""
Master Builder for ICPC 200 Final Reports:
- c:/Users/PC/Desktop/icpc 200/03_Deliverables_And_Analysis/report_english.docx
- c:/Users/PC/Desktop/icpc 200/03_Deliverables_And_Analysis/report_vn.docx

Strict Requirements:
1. Zero "công nhân" in Vietnamese -> strictly "kỹ sư" / "kỹ sư vận hành" / "kỹ sư sản xuất".
2. Zero "worker / labor / operator" in English -> strictly "engineer" / "operations engineer" / "plant engineer".
3. Word Tab Stop with Dot Leader at right margin (6.5 inches / 9360 dxa) for TOC, List of Figures, List of Tables.
4. Centered 16pt Bold headings for TOC, List of Figures, List of Tables.
5. All 5 Figures formatted as native Word tables with clean borders and shading (no ASCII art).
6. Phase 1-9 formatted with bold headings and hanging indent sub-items (7.1, 7.2, 8.1...).
7. SWOT Table with pastel colored cells (Green, Yellow, Blue, Peach).
8. All 15 Tables styled with centered alignment, cantSplit, tblHeader, and cell padding.
9. Page breaks before each major Chapter and TOC section.
"""

import os
import sys
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls

POS_RIGHT_MARGIN_DXA = 9360  # 6.5 inches

def set_cell_shading(cell, color_hex):
    shd = f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>'
    cell._tc.get_or_add_tcPr().append(parse_xml(shd))

def set_table_borders(table, color="B0B0B0", sz="4", val="single"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:left w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:right w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'<w:insideV w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

def set_cell_margins(cell, top=60, bottom=60, left=90, right=90):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        f'<w:top w:w="{top}" w:type="dxa"/>'
        f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
        f'<w:left w:w="{left}" w:type="dxa"/>'
        f'<w:right w:w="{right}" w:type="dxa"/>'
        f'</w:tcMar>'
    )
    tcPr.append(tcMar)

def format_general_table(table, col_widths=None, header_bg="1F385C", font_size=Pt(10), header_font_size=Pt(11), is_dark_header=True):
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(table)
    header_tr = table.rows[0]._tr.get_or_add_trPr()
    header_tr.append(parse_xml(f'<w:tblHeader {nsdecls("w")}/>'))

    for i, row in enumerate(table.rows):
        trPr = row._tr.get_or_add_trPr()
        trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
        for j, cell in enumerate(row.cells):
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_margins(cell, top=55, bottom=55, left=80, right=80)
            if col_widths and j < len(col_widths):
                cell.width = col_widths[j]
            if i == 0:
                set_cell_shading(cell, header_bg)
                for p in cell.paragraphs:
                    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    p.paragraph_format.space_before = Pt(2)
                    p.paragraph_format.space_after = Pt(2)
                    p.paragraph_format.line_spacing = 1.05
                    for r in p.runs:
                        r.font.bold = True
                        r.font.size = header_font_size
                        r.font.name = "Times New Roman"
                        if is_dark_header:
                            r.font.color.rgb = RGBColor(255, 255, 255)
            else:
                for p in cell.paragraphs:
                    p.paragraph_format.space_before = Pt(1.5)
                    p.paragraph_format.space_after = Pt(1.5)
                    p.paragraph_format.line_spacing = 1.05
                    for r in p.runs:
                        r.font.size = font_size
                        r.font.name = "Times New Roman"

def add_heading_1(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(14)
    r.font.bold = True
    r.font.color.rgb = RGBColor(31, 56, 92) # Deep Navy
    return p

def add_heading_2(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(13)
    r.font.bold = True
    r.font.color.rgb = RGBColor(46, 91, 130) # Slate Navy
    return p

def add_heading_3(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(13)
    r.font.bold = True
    r.font.color.rgb = RGBColor(50, 50, 50)
    return p

def add_phase_title(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(13)
    r.font.bold = True
    r.font.color.rgb = RGBColor(31, 56, 92)
    return p

def add_subitem(doc, label, content):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0)
    p.paragraph_format.first_line_indent = Inches(0.5)
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    
    r_lbl = p.add_run(label + " ")
    r_lbl.font.name = "Times New Roman"
    r_lbl.font.size = Pt(12)
    r_lbl.font.bold = True
    r_lbl.font.color.rgb = RGBColor(31, 56, 92)
    
    r_cnt = p.add_run(content)
    r_cnt.font.name = "Times New Roman"
    r_cnt.font.size = Pt(12)
    r_cnt.font.color.rgb = RGBColor(30, 30, 30)
    return p

def add_body_p(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0)
    p.paragraph_format.first_line_indent = Inches(0.5)
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(12)
    r.font.color.rgb = RGBColor(30, 30, 30)
    return p

def add_caption(doc, text, is_figure=False):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(10)
    r.font.bold = True
    r.font.color.rgb = RGBColor(46, 91, 130)
    return p

def add_toc_line(doc, title, page_str):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after = Pt(3.5)
    p.paragraph_format.line_spacing = 1.15
    
    display_title = title
    is_subitem = False
    if title.startswith("    "):
        p.paragraph_format.left_indent = Inches(0.35)
        display_title = title.strip()
        is_subitem = True
    elif title.startswith("  "):
        p.paragraph_format.left_indent = Inches(0.2)
        display_title = title.strip()
        is_subitem = True
        
    pPr = p._p.get_or_add_pPr()
    pPr.append(parse_xml(f'<w:tabs {nsdecls("w")}><w:tab w:val="right" w:leader="dot" w:pos="{POS_RIGHT_MARGIN_DXA}"/></w:tabs>'))
    
    r1 = p.add_run(display_title)
    r1.font.name = "Times New Roman"
    r1.font.size = Pt(12)
    
    # Bold top-level chapters in TOC for academic elegance
    is_chapter = any(display_title.startswith(f"{i}. ") for i in range(1, 10)) or display_title in [
        "Mục lục", "Danh mục hình vẽ", "Danh mục bảng biểu", "Danh mục từ viết tắt", "Tài liệu tham khảo",
        "Table of Contents", "List of Figures", "List of Tables", "List of Abbreviations", "References"
    ]
    if is_chapter and not is_subitem:
        r1.font.bold = True
        r1.font.color.rgb = RGBColor(31, 56, 92)
    
    r2 = p.add_run("\t")
    
    r3 = p.add_run(page_str)
    r3.font.name = "Times New Roman"
    r3.font.size = Pt(12)
    if is_chapter and not is_subitem:
        r3.font.bold = True
        r3.font.color.rgb = RGBColor(31, 56, 92)
        
    return p

def add_list_title(doc, title):
    h = doc.add_paragraph()
    h.alignment = WD_ALIGN_PARAGRAPH.CENTER
    h.paragraph_format.space_before = Pt(12)
    h.paragraph_format.space_after = Pt(16)
    r_h = h.add_run(title)
    r_h.font.bold = True
    r_h.font.size = Pt(16)
    r_h.font.name = "Times New Roman"
    r_h.font.color.rgb = RGBColor(31, 56, 92)
    return h

print("Master helper module defined.")
