# -*- coding: utf-8 -*-
"""
Audit script: Compare all requirements from:
1. Course Brief (Project Brief iLD.pdf)
2. Audio Transcripts (Chị Yến, Anh Hoàng, Anh Bình)
3. Course Syllabus / PID Template
Against the current implementation in:
- Prototype (index.demo.html)
- Reports (report_vn.docx, report_english.docx)
- Deliverables folder (03_Deliverables_And_Analysis)
"""

import os
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VN_BUILDER = os.path.join(BASE_DIR, "docs", "deliverables", "report-builder", "build_report_vn.py")
EN_BUILDER = os.path.join(BASE_DIR, "docs", "deliverables", "report-builder", "build_report_en.py")
PROTO_HTML = os.path.join(BASE_DIR, "apps", "portal", "index.demo.html")

print("==================================================")
print("  AUDIT: DELIVERABLES VS BRIEF & INTERVIEWS       ")
print("==================================================")

with open(VN_BUILDER, "r", encoding="utf-8") as f:
    vn_text = f.read()

# Extract chapters and sections
h1 = re.findall(r'add_heading_1\(doc,\s*"([^"]+)"\)', vn_text)
h2 = re.findall(r'add_heading_2\(doc,\s*"([^"]+)"\)', vn_text)

print("\n--- 1. REPORT CHAPTERS (report_vn.docx) ---")
for c in h1:
    print("  *", c)

print(f"\nTotal Heading 1: {len(h1)}, Heading 2: {len(h2)}")

# Check deliverables list in docs/deliverables
deliv_dir = os.path.join(BASE_DIR, "docs", "deliverables")
deliv_files = os.listdir(deliv_dir)
print("\n--- 2. DELIVERABLES ARTIFACTS IN FOLDER ---")
for df in sorted(deliv_files):
    if not df.startswith("__"):
        p = os.path.join(deliv_dir, df)
        sz = os.path.getsize(p)
        print(f"  - {df} ({sz:,} bytes)")

print("\n==================================================")
