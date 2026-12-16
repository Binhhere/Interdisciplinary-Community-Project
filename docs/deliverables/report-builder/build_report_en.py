# -*- coding: utf-8 -*-
"""
Builder for report_english.docx (English Final Report)
Strict requirements:
- ZERO 'worker', ZERO 'labor', ZERO 'operator' -> strictly 'engineer' / 'operations engineer' / 'plant engineer' / 'engineering workforce'.
- ZERO shift references ('shift', 'shifts', 'rotating shifts', '3-shift', 'shift rosters', 'shift supervisors').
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

def build_english_report(output_path):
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
    r_hdr = header_p.add_run("ICPC 200 Final report")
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
    r_m = p_meta.add_run("EASTERN INTERNATIONAL UNIVERSITY (EIU)\nBECAMEX BUSINESS SCHOOL (BBS) & SCHOOL OF COMPUTING AND IT (CIT)\n───***───")
    r_m.font.name = "Times New Roman"
    r_m.font.size = Pt(12)
    r_m.font.bold = True
    r_m.font.color.rgb = RGBColor(46, 91, 130)

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(24)
    p_title.paragraph_format.space_after = Pt(14)
    r_t = p_title.add_run("PROJECT INITIATION DOCUMENT (PID) &\nFINAL CAPSTONE REPORT")
    r_t.font.name = "Times New Roman"
    r_t.font.size = Pt(20)
    r_t.font.bold = True
    r_t.font.color.rgb = RGBColor(31, 56, 92)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_before = Pt(8)
    p_sub.paragraph_format.space_after = Pt(24)
    r_s = p_sub.add_run("Project: iLD Together – Internal Communication Portal\nIndustry Partner: iLD Coffee Vietnam Limited\nCourse: ICPC 200 – Interdisciplinary Community Project | Fall 2026")
    r_s.font.name = "Times New Roman"
    r_s.font.size = Pt(12)
    r_s.font.italic = True
    r_s.font.color.rgb = RGBColor(70, 70, 70)

    p_team = doc.add_paragraph()
    p_team.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_team.paragraph_format.space_before = Pt(28)
    p_team.paragraph_format.space_after = Pt(40)
    r_tm = p_team.add_run("Interdisciplinary Student Team: BBS - CIT Cohort (Team 1)\nFaculty Supervisors: EIU Interdisciplinary Project Committee\nNovember 2026")
    r_tm.font.name = "Times New Roman"
    r_tm.font.size = Pt(12)
    r_tm.font.bold = True
    r_tm.font.color.rgb = RGBColor(31, 56, 92)

    doc.add_page_break()

    # ----------------------------------------------------
    # TABLE OF CONTENTS
    # ----------------------------------------------------
    add_list_title(doc, "Table of Contents")
    
    toc_data = [
        ("List of Figures", "2"),
        ("List of Tables", "3"),
        ("List of Abbreviations", "4"),
        ("1. Problem Overview", "5"),
        ("  1.1. Organizational Context", "5"),
        ("  1.2. Current State & Problem Statement", "5"),
        ("2. Project Aims & Objectives", "6"),
        ("  2.1. General Aim", "6"),
        ("  2.2. Specific SMART Objectives", "6"),
        ("3. Project Analysis (SWOT Matrix)", "7"),
        ("4. Methodology & Project Approach", "8"),
        ("5. Implementation Timeline & Phases", "8"),
        ("  5.1. Project Phases (Phase 1 – Phase 9)", "8"),
        ("6. Interdisciplinary Synthesis", "18"),
        ("  6.1. Team Member Profiles (Belbin Matrix)", "18"),
        ("  6.2. Interdisciplinary Collaboration Model", "19"),
        ("7. Project Cost & Financial Model", "19"),
        ("  7.1. Cost Estimation (CAPEX & OPEX)", "19"),
        ("  7.2. Financial Benefits & Economic Feasibility", "21"),
        ("8. Risk Management Strategy", "23"),
        ("  8.1. Risk Identification", "23"),
        ("  8.2. Risk Mitigation Strategy", "24"),
        ("References", "26")
    ]
    for item_title, item_page in toc_data:
        add_toc_line(doc, item_title, item_page)

    doc.add_page_break()

    # ----------------------------------------------------
    # LIST OF FIGURES
    # ----------------------------------------------------
    add_list_title(doc, "List of Figures")
    
    figures_data = [
        ("Figure 1 iLD Coffee Organizational & Communication Hierarchy", "6"),
        ("Figure 2 End-to-End System Use Case Architecture", "14"),
        ("Figure 3 Master Project Deployment Plan", "17"),
        ("Figure 4 Monthly Payback Timeline & Cash Flow Detail (Year 1)", "23"),
        ("Figure 5 Cumulative Project Cash Flow & Break-Even Curve", "23")
    ]
    for fig_title, fig_page in figures_data:
        add_toc_line(doc, fig_title, fig_page)

    doc.add_page_break()

    # ----------------------------------------------------
    # LIST OF TABLES
    # ----------------------------------------------------
    add_list_title(doc, "List of Tables")
    
    tables_data = [
        ("Table 1 SWOT Project Analysis Matrix", "7"),
        ("Table 2 Operations Engineers Use Cases", "10"),
        ("Table 3 Middle Management & Production Supervisors Use Cases", "11"),
        ("Table 4 HR Specialists Use Cases", "11"),
        ("Table 5 Executive Leadership & General Director Use Cases", "11"),
        ("Table 6 Non-Functional Requirements Matrix", "12"),
        ("Table 7 System Integration Requirements", "12"),
        ("Table 8 System Design & Technical Architecture Specification", "13"),
        ("Table 9 Key Performance Indicators & Success Metrics (KPIs)", "17"),
        ("Table 10 Interdisciplinary Team Composition & Roles", "18"),
        ("Table 11 Initial Capital Expenditure (CAPEX)", "20"),
        ("Table 12 Annual Operating Expenses (OPEX)", "21"),
        ("Table 13 HR Digital Maturity Model in iLD Coffee Context", "21"),
        ("Table 14 Project Risk Identification Matrix", "24"),
        ("Table 15 Risk Mitigation & Contingency Strategy", "25")
    ]
    for tbl_title, tbl_page in tables_data:
        add_toc_line(doc, tbl_title, tbl_page)

    doc.add_page_break()

    # ----------------------------------------------------
    # LIST OF ABBREVIATIONS
    # ----------------------------------------------------
    add_list_title(doc, "List of Abbreviations")
    build_table_abbreviations(doc, lang="EN")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 1: PROBLEM OVERVIEW
    # ----------------------------------------------------
    add_heading_1(doc, "1. Problem Overview")
    
    add_heading_2(doc, "1.1. Organizational Context")
    add_body_p(doc, "iLD Coffee Vietnam Limited is a premier foreign direct investment (FDI) enterprise operating an advanced industrial spray-drying and freeze-drying coffee manufacturing facility situated in Protrade International Tech Park, An Tay Commune, Ben Cat Town, Binh Duong Province. The plant features automated processing lines, staffed by approximately 110 employees across the entire company.")
    add_body_p(doc, "The organizational structure comprises corporate administration, HR, IT, and plant manufacturing operations. Factory production is driven by specialized plant operations engineers, electromechanical engineers, drying chamber technicians, and production supervisors. Continuous industrial manufacturing requires consistent dissemination of standard operating procedures, Environmental Health and Safety (EHS) mandates, operational schedules, and human resource policies.")
    
    # Figure 1 Table
    create_hierarchy_table(doc, lang="EN")
    add_caption(doc, "Figure 1: iLD Coffee Organizational & Communication Hierarchy", is_figure=True)

    add_heading_2(doc, "1.2. Current State & Problem Statement")
    add_body_p(doc, "Empirical discovery sessions and in-depth interviews with key client representatives—Human Resource Manager Ms. Yen and Operations Manager Mr. Hoang—revealed several structural operational bottlenecks in corporate communication:")
    add_body_p(doc, "First, the fragmentation of internal communication channels across departments. Although iLD Coffee's manufacturing lines are highly automated and plant engineers regularly work with control consoles and on-site engineering office computers, the company does not assign individual corporate email accounts to operations personnel. Management notices currently circulate through disparate channels—informal Zalo chat groups, printed physical bulletin boards, and verbal briefings—resulting in missed policy updates, lost messages, and scattered corporate documentation.")
    add_body_p(doc, "Second, communication has fragmented into informal, non-standardized digital channels. To stay updated on operational schedules and workplace notices, engineers rely on informal group chats on personal social messaging apps (Zalo). This ad-hoc practice creates data silos, lacks centralized administrative oversight, and introduces corporate communication governance risks.")
    add_body_p(doc, "Third, the lack of a standardized and confidential grievance intake channel. Operating with a lean administrative structure, the Human Resources department manages extensive routine inquiries and administrative casework for approximately 110 personnel across the facility. When engineers experience inquiries regarding payroll, allowances, or operational conditions, submitting feedback verbally or via personal chat often induces apprehension. The absence of a centralized ticketing mechanism with reference tracking and confidential identity protection prevents management from proactively identifying emerging shop-floor bottlenecks.")
    add_body_p(doc, "Fourth, policy handbooks and regulatory guidelines suffer from accessibility friction. Safety EHS protocols and benefits guidelines reside in physical ring-binders or fragmented network folders. Factory engineers cannot reliably determine whether a printed policy remains in force or has been superseded, impairing regulatory compliance and employee trust.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 2: PROJECT AIMS & OBJECTIVES
    # ----------------------------------------------------
    add_heading_1(doc, "2. Project Aims & Objectives")
    
    add_heading_2(doc, "2.1. General Aim")
    add_body_p(doc, "The overarching aim of this ICPC 200 interdisciplinary capstone project is to conduct empirical field research, analyze operational business requirements, and engineer an interactive web prototype for the Internal Company Portal (represented under the project working title 'iLD Together'). The initiative establishes a centralized, secure, and intuitive digital information bridge between Executive Leadership, Human Resources, and the plant's engineering workforce, eliminating communication fragmentation and cultivating an engaged, transparent organizational culture.")

    add_heading_2(doc, "2.2. Specific SMART Objectives")
    add_body_p(doc, "The project's objective hierarchy is structured systematically into two distinct dimensions: Academic Capstone Deliverables (student project scope) and Target Business Outcomes (organizational impact if implemented by iLD Coffee):")
    add_subitem(doc, "Objective 1 (Specific - Capstone Deliverable):", "Formulate comprehensive system specifications and engineer an interactive web prototype (Interactive Web Prototype) demonstrating 4 primary baseline functional modules according to core syllabus requirements:")
    add_subitem(doc, "(1)", "Corporate Announcements & Safety Bulletins with active status tags;")
    add_subitem(doc, "(2)", "Digital Policy Handbook & EHS Safety Repository with expiration tracking;")
    add_subitem(doc, "(3)", "Two-Way HR Inquiries & Confidential Grievances with Reference Tracking Codes (#TKT-XXX);")
    add_subitem(doc, "(4)", "Peer Recognition Wall ('Thank You Cards') and Internal Recruitment Portal.")
    add_body_p(doc, "Advanced and optional capabilities—including the instant AI FAQ Chatbot and expanded workforce engagement modules—are elaborated as extended engineering designs in Phase 4.")
    add_subitem(doc, "Objective 2 (Measurable - Evaluation Benchmark):", "Deliver 100% of core operational screen wireframes across specified Use Cases for the 4 core baseline modules; complete system architecture models; and conduct usability evaluation sessions with representative plant personnel to validate accessibility and user satisfaction.")
    add_subitem(doc, "Objective 3 (Achievable - Academic Feasibility):", "The execution boundary of the capstone focuses strictly on business analysis, conceptual modeling, and an interactive web prototype accessible via standard desktop and mobile browsers. The student team does not deploy commercial production infrastructure or alter live plant manufacturing networks, ensuring full academic feasibility within available student cohort resources.")
    add_subitem(doc, "Objective 4 (Relevant - Business Target Outcomes):", "The solution directly addresses the Success Criteria stipulated in iLD Coffee's project brief for future enterprise rollout: targeting a reduction of at least 70% in time required to process routine HR request management tasks (via automated triaging and self-service FAQ); establishing a standardized 7–15 day SLA resolution workflow; and interconnecting ~110 personnel across existing devices.")
    add_subitem(doc, "Objective 5 (Time-bound - Course Schedule):", "Deliver all empirical field research, user personas, architecture specifications, and the functional interactive web prototype strictly within the 11-week academic schedule of course ICPC 200 (October – December 2026).")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 3: PROJECT ANALYSIS (SWOT)
    # ----------------------------------------------------
    add_heading_1(doc, "3. Project Analysis (SWOT Matrix)")
    add_body_p(doc, "To evaluate strategic feasibility and calibrate system design against iLD Coffee's manufacturing realities, the team developed a comprehensive SWOT matrix:")
    
    # Table 1: SWOT Table
    create_swot_table(doc, lang="EN")
    add_caption(doc, "Table 1: SWOT Project Analysis Matrix")
    
    add_body_p(doc, "Synthesizing the SWOT matrix yields four structured strategic directions:")
    add_subitem(doc, "(1) S-O Strategy:", "Leverage active executive sponsorship and high personal smartphone ownership to accelerate rapid portal adoption via QR touchpoints stationed at plant entrances.")
    add_subitem(doc, "(2) W-O Strategy:", "Standardize inquiry intake with reference tracking codes and deploy a self-service policy handbook, enabling engineers to access information swiftly on existing devices without administrative friction.")
    add_subitem(doc, "(3) S-T Strategy:", "Establish transparent workflows with enforceable SLA resolution countdowns to systematically supersede reliance on fragmented, informal chat groups.")
    add_subitem(doc, "(4) W-T Strategy:", "Design a lightweight, intuitive mobile-responsive interface (< 500KB payload) with large touch targets, ensuring smooth interaction that does not disrupt continuous factory processing.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 4: METHODOLOGY & PROJECT APPROACH
    # ----------------------------------------------------
    add_heading_1(doc, "4. Methodology & Project Approach")
    add_body_p(doc, "The project methodology combines three established academic and industrial frameworks:")
    add_subitem(doc, "1. Agile Scrum Management Framework:", "The 11-week project lifecycle is structured into 2-week Sprint cycles. The team maintains weekly sprint planning, backlog refinement, stand-up syncs, and iterative deliverable reviews with faculty advisors and iLD Coffee HR liaisons.")
    add_subitem(doc, "2. Stanford Design Thinking (5-Phase Framework):", "The human-centered development methodology unfolds across five structured stages:")
    add_subitem(doc, "(1) Empathize:", "Conducting in-depth stakeholder interviews with HR and Operations leadership alongside shop-floor observations;")
    add_subitem(doc, "(2) Define:", "Synthesizing field observations into structured User Personas and Empathy Maps;")
    add_subitem(doc, "(3) Ideate:", "Architecting user interaction flows and system screen wireframes;")
    add_subitem(doc, "(4) Prototype:", "Engineering the interactive, responsive web prototype;")
    add_subitem(doc, "(5) Test:", "Conducting usability evaluation sessions with plant personnel and documenting refinement insights.")
    add_subitem(doc, "3. Mixed Methods Empirical Research:", "Fusing quantitative survey instruments (a 20-question structured questionnaire measuring 5 digital workplace dimensions) with qualitative semi-structured stakeholder interviews (8 in-depth interviews across HR, Operations, Production Supervisors, and Plant Engineers) to establish verified empirical grounding for every system specification.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 5: IMPLEMENTATION TIMELINE & PHASES
    # ----------------------------------------------------
    add_heading_1(doc, "5. Implementation Timeline & Phases")
    add_heading_2(doc, "5.1. Project Phases")
    add_body_p(doc, "The master implementation roadmap spans 9 sequential phases. Phases 1 through 3 and Phase 9 represent the committed academic scope delivered under course ICPC 200 at Eastern International University; Phase 4 represents the extended engineering scope; and Phases 5 through 8 define the recommended operational and quality assurance framework for the enterprise:")

    # Phase 1
    add_phase_title(doc, "PHASE 1: IDEATION & PROJECT INITIATION")
    add_subitem(doc, "1.1 Problem Recognition & Opportunity Analysis:", "Identify communication bottlenecks between manufacturing lines and administrative offices; examine delays in grievance handling; analyze the imperative for internal digitization at iLD Coffee.")
    add_subitem(doc, "1.2 Stakeholder Identification & Mapping:", "Primary stakeholders comprise: Shop-floor Production Engineers, Production Supervisors/Managers, Human Resources Team, HR Manager (Ms. Yen), Operations Manager (Mr. Hoang), and General Director.")
    add_subitem(doc, "1.3 Project Boundary & Scope Definition:", "In-scope: Empirical discovery, system specifications, interactive web prototype (Interactive Web Prototype) demonstrating 4 core modules, reference tracking codes (#TKT-XXX) with confidential submission option, digital policy handbook; Out-of-scope: Commercial production backend engineering, specialized biometric/terminal hardware purchases, automated payroll computing, leave approval workflows.")
    add_subitem(doc, "1.4 Feasibility Study & Evaluation:", "Verify technical feasibility of responsive web solutions, lean operational fit without adding administrative headcount, financial viability, and compliance with Vietnam Employment Regulations (2019).")
    add_subitem(doc, "1.5 Project Charter Authorization:", "Publish project charter defining vision, Belbin role allocations, milestone schedules, and quality acceptance gates.")

    # Phase 2
    add_phase_title(doc, "PHASE 2: REQUIREMENTS ANALYSIS & SPECIFICATION")
    add_subitem(doc, "2.1 Functional Requirements Specification:", "Formalize complete operational Use Cases across 4 core user cohorts:")
    
    # Table 2
    build_table_2(doc, lang="EN")
    add_caption(doc, "Table 2: Operations Engineers Use Cases")
    
    # Table 3
    build_table_3(doc, lang="EN")
    add_caption(doc, "Table 3: Middle Management & Production Supervisors Use Cases")
    
    # Table 4
    build_table_4(doc, lang="EN")
    add_caption(doc, "Table 4: HR Specialists Use Cases")
    
    # Table 5
    build_table_5(doc, lang="EN")
    add_caption(doc, "Table 5: Executive Leadership & General Director Use Cases")

    add_subitem(doc, "2.2 Non-Functional Requirements Specification:", "Define clear performance, security, and device compatibility benchmarks:")
    
    # Table 6
    build_table_6(doc, lang="EN")
    add_caption(doc, "Table 6: Non-Functional Requirements Matrix")

    add_subitem(doc, "2.3 System Integration Requirements:", "Specify enterprise connectors for employee directory sync and secure storage:")
    
    # Table 7
    build_table_7(doc, lang="EN")
    add_caption(doc, "Table 7: System Integration Requirements")

    add_subitem(doc, "2.4 Requirements Validation:", "Execute formal review and sign-off session with iLD Coffee Human Resource management.")

    # Phase 3
    add_phase_title(doc, "PHASE 3: SYSTEM DESIGN & PROTOTYPE DEVELOPMENT")
    add_subitem(doc, "3.1 System Architecture & Technical Design:", "Select reliable, scalable modern web technologies ensuring optimal responsiveness:")
    
    # Table 8
    build_table_8(doc, lang="EN")
    add_caption(doc, "Table 8: System Design & Technical Architecture Specification")

    add_subitem(doc, "3.2 Use Case Architecture & Security Boundary:", "Model interaction flows between actors, touchpoints, and RBAC authorization boundaries:")
    
    # Figure 2 Table
    create_use_case_table(doc, lang="EN")
    add_caption(doc, "Figure 2: End-to-End System Use Case Architecture", is_figure=True)

    add_subitem(doc, "3.3 Interactive Prototype Engineering:", "Construct fully clickable, responsive web prototype delivering functional UI flows for the 4 core baseline modules: ticket submissions with reference codes, corporate bulletins, handbook browsing, and peer recognition. The prototype is optimized for smooth rendering across desktop consoles and personal mobile browsers without requiring native app installations.")
    
    # Scope Boundary Note
    p_bound = doc.add_paragraph()
    p_bound.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_bound.paragraph_format.space_before = Pt(8)
    p_bound.paragraph_format.space_after = Pt(8)
    p_bound.paragraph_format.line_spacing = 1.5
    r_b1 = p_bound.add_run("─── (ACADEMIC CAPSTONE BOUNDARY: STUDENT TEAM DIRECT SCOPE CONCLUDES HERE) ───\n")
    r_b1.font.bold = True
    r_b1.font.color.rgb = RGBColor(180, 50, 50)
    r_b2 = p_bound.add_run("Academic Note: In strict compliance with Eastern International University's ICPC 200 syllabus, the mandatory scope of the student team culminates at Phase 3 with the delivery of the validated interactive prototype for the 4 baseline modules. Phase 4 onwards represents extended engineering beyond the baseline, systematically categorizing: (1) Optional features the team has fully designed and validated in the prototype; and (2) Theoretical architectural specifications and operational frameworks recommended for future enterprise adoption.")
    r_b2.font.italic = True
    r_b2.font.size = Pt(9.5)

    # Phase 4
    add_phase_title(doc, "PHASE 4: EXTENDED ENGINEERING & ADVANCED MODELING")
    add_body_p(doc, "In this extended development phase (situated beyond mandatory capstone requirements), the team establishes a clear distinction between: Prototype-Ready Extensions that have been successfully designed and integrated into the prototype, and Theoretical Enterprise Architectures formulated on paper for future client consideration:")
    
    # 4A: Prototype-Ready Extensions
    add_subitem(doc, "4.1 Instant AI FAQ Chatbot Integration (Prototype-Ready Extension):", "Engineered and verified a Proof-of-Concept conversational assistant delivering instantaneous policy answers based on internal semantic document retrieval. Empirical testing against the prototype demonstrates response latencies between 3–4 seconds, fulfilling the technical benchmark anticipated by enterprise leadership.")
    add_subitem(doc, "4.2 Workforce Engagement & Birthday Module (Prototype-Ready Extension):", "Completed interactive UI screens for peer Thank You Cards and automated Birthday Celebration banners with administrative moderation controls, reinforcing recognition and social cohesion across plant departments.")
    add_subitem(doc, "4.3 Mobile-First Touchscreen Optimization (Prototype-Ready Extension):", "Engineered an intuitive mobile viewport tailored for personal BYOD smartphones, featuring large touch targets (minimum 48x48px), high-contrast typography, and single-tap actions for fast access outside line operations.")
    
    # 4B: Theoretical Enterprise Architecture on Paper
    add_subitem(doc, "4.4 CI/CD Deployment Pipeline & Production Topology (Theoretical Modeling):", "Formulated architectural specifications for multi-zone cloud infrastructure, automated GitHub Actions testing workflows, and SSL encryption, assuring 99.9% availability during future corporate rollout.")
    add_subitem(doc, "4.5 Automated HR Directory Synchronization (Conceptual Specification):", "Designed background service API specifications to periodically synchronize employee rosters, portal IDs, and department allocations directly from secure corporate HR data files.")

    # Phase 5
    add_phase_title(doc, "PHASE 5: TESTING & QUALITY ASSURANCE (RECOMMENDED ENTERPRISE FRAMEWORK)")
    add_subitem(doc, "5.1 Functional QA & Security Audit (Proposed Protocol):", "Designed comprehensive test matrices covering end-to-end inquiry flows, confidential ticket routing, handbook retrieval, and RBAC authorization enforcement.")
    add_subitem(doc, "5.2 Performance & Load Testing (Simulation Benchmark):", "Specified load testing parameters simulating 100 concurrent user sessions during peak morning hours to verify server response times remain under 1.5 seconds.")
    add_subitem(doc, "5.3 User Acceptance Testing (Recommended UAT Framework):", "Outlined structured trial evaluation protocols engaging representative plant engineers and HR case handlers, establishing formal sign-off gates and defect tracking logs.")

    # Phase 6
    add_phase_title(doc, "PHASE 6: PRE-LAUNCH READINESS (ENTERPRISE ACTION PLAN)")
    add_subitem(doc, "6.1 Floor Access Touchpoint Deployment:", "Recommended placing thermal-resistant, high-durability QR code stands at plant entrances and common areas, fully leveraging existing plant computers and employee BYOD devices.")
    add_subitem(doc, "6.2 Operational Documentation & User Guides:", "Drafted concise infographic quick-reference cards for plant personnel alongside structured administrative operation manuals for the HR team.")
    add_subitem(doc, "6.3 Change Management & Training Framework:", "Formulated 15-minute quick onboarding briefing scripts conducted directly within plant facilities, coupled with specialized case-triage guidance for HR personnel.")

    # Phase 7
    add_phase_title(doc, "PHASE 7: LAUNCH & ROLLOUT (RECOMMENDED ROLLOUT ROADMAP)")
    add_subitem(doc, "7.1 Controlled Pilot Launch Strategy:", "Recommended an initial pilot phase encompassing 1 manufacturing line and 1 administrative unit to monitor engagement patterns and capture early qualitative feedback.")
    add_subitem(doc, "7.2 Full Factory-Wide Go-Live:", "Roadmap for factory-wide expansion across all ~110 personnel facility-wide, activating QR access points across all processing facilities.")
    add_subitem(doc, "7.3 Operational Telemetry & Monitoring:", "Framework for real-time tracking of server uptime, error rates, ticket resolution velocities, and SLA compliance rates.")

    # Phase 8
    add_phase_title(doc, "PHASE 8: POST-LAUNCH SUPPORT & CONTINUOUS IMPROVEMENT (LONG-TERM STRATEGY)")
    add_subitem(doc, "8.1 Routine Maintenance & Data Governance:", "Scheduled maintenance protocols, monthly security patching schedules, and automated offsite database snapshots.")
    add_subitem(doc, "8.2 Periodic KPI Review & Governance:", "Tracking core indicators (active user adoption, 7-day SLA compliance, user star ratings) against baseline objectives.")
    add_subitem(doc, "8.3 Intelligent Knowledge Expansion:", "Roadmap for retraining the conversational AI knowledge base as iLD Coffee introduces new factory regulations and benefit policies.")

    # Figure 3 Table (Gantt Chart)
    create_gantt_table(doc, lang="EN")
    add_caption(doc, "Figure 3: Master Project Deployment Plan", is_figure=True)

    # Phase 9
    add_phase_title(doc, "PHASE 9: PROJECT EVALUATION & ACADEMIC CLOSURE")
    add_subitem(doc, "9.1 Project Evaluation & Success Metrics (KPIs):", "Quantify digital transformation outcomes via balanced scorecard:")
    
    # Table 9
    build_table_9(doc, lang="EN")
    add_caption(doc, "Table 9: Key Performance Indicators & Success Metrics (KPIs)")

    add_subitem(doc, "9.2 Capstone Defense & Academic Acceptance:", "Deliver capstone oral defense before EIU academic committee; present research findings and live interactive prototype demonstration.")
    add_subitem(doc, "9.3 Interdisciplinary Project Synthesis:", "Finalize academic documentation, synthesize cross-disciplinary learnings between BBS and CIT, and conclude course ICPC 200. Any future transfer of codebase or production deployment assets to iLD Coffee will be governed by a separate institutional/commercial agreement if the enterprise elects to proceed.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 6: INTERDISCIPLINARY SYNTHESIS
    # ----------------------------------------------------
    add_heading_1(doc, "6. Interdisciplinary Synthesis")
    
    add_heading_2(doc, "6.1. Team Member Profiles (Belbin Matrix)")
    add_body_p(doc, "The capstone project was executed by an interdisciplinary cohort of 7 students from Becamex Business School (BBS) and School of Computing and Information Technology (CIT), structured systematically according to the Belbin Team Roles framework:")
    
    # Table 10
    build_table_10(doc, lang="EN")
    add_caption(doc, "Table 10: Interdisciplinary Team Composition & Roles")

    add_heading_2(doc, "6.2. Interdisciplinary Collaboration Model")
    add_body_p(doc, "The decisive competitive strength of this ICPC 200 project stems from the deep synergy between BBS business management acumen and CIT technical engineering precision:")
    add_body_p(doc, "Becamex Business School (BBS) members owned the business problem: designing field research, conducting stakeholder interviews with iLD Coffee HR leadership, understanding psychological barriers of shop-floor production engineers, architecting communication taxonomies, modeling financial payback, and engineering change management protocols.")
    add_body_p(doc, "School of CIT members translated operational requirements into high-performance software: architecting scalable full-stack web infrastructure, engineering responsive mobile-first interfaces, enforcing system anonymity, and conducting thorough quality assurance.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 7: PROJECT COST & FINANCIAL MODEL
    # ----------------------------------------------------
    add_heading_1(doc, "7. Project Cost & Financial Model")
    
    add_heading_2(doc, "7.1. Cost Estimation (CAPEX & OPEX)")
    add_body_p(doc, "The financial model is calibrated specifically to iLD Coffee's ~110-employee manufacturing facility, prioritizing lean initial capital expenditure and predictable annual operating overhead:")
    
    # Table 11
    build_table_11(doc, lang="EN")
    add_caption(doc, "Table 11: Initial Capital Expenditure (CAPEX)")
    
    # Table 12
    build_table_12(doc, lang="EN")
    add_caption(doc, "Table 12: Annual Operating Expenses (OPEX)")

    add_heading_2(doc, "7.2. Financial Benefits & Economic Feasibility")
    add_body_p(doc, "The economic justification of iLD Together is demonstrated through the HR Digital Maturity Model and empirical cash flow payback modeling:")
    
    # Table 13
    build_table_13(doc, lang="EN")
    add_caption(doc, "Table 13: HR Digital Maturity Model in iLD Coffee Context")
    
    # Figure 4 Table
    create_cashflow_table(doc, lang="EN")
    add_caption(doc, "Figure 4: Monthly Payback Timeline & Cash Flow Detail (Year 1)", is_figure=True)
    
    # Figure 5 Table
    create_breakeven_table(doc, lang="EN")
    add_caption(doc, "Figure 5: Cumulative Project Cash Flow & Break-Even Curve", is_figure=True)

    add_body_p(doc, "The financial feasibility of iLD Together is evaluated using Cost-Benefit Analysis (CBA) based on verified factory operating data:")
    add_subitem(doc, "1. Lean Capital & Operational Efficiency:", "Initial capital expenditure (CAPEX) is limited to $750 USD (18,000,000 VND) by utilizing 100% existing factory computers and personal BYOD smartphones via durable QR touchpoints, requiring zero dedicated terminal hardware procurement. Annual operating expenditure (OPEX) is held to $850 USD/year (20,400,000 VND/year, or ~$71 USD/month) covering production cloud VPS hosting, managed PostgreSQL database, domain/SSL/backup services, and AI token allocations.")
    add_subitem(doc, "2. Quantifiable Productivity Recovery:", "Directly aligned with the Project Brief KPI target ('Reduce at least 70% of time handling request management tasks of HR department'), the system recovers 245 administrative hours/year for the lean HR team. Concurrently, instantaneous policy self-service via the integrated FAQ knowledge repository and AI Assistant saves 110 plant engineers an average of 39 minutes per person per month (approximately 9–10 minutes per week, or 858 hours/year facility-wide) in unnecessary transit, search, and waiting. The total recovered productive plant floor time reaches 1,103 hours/year, generating an annual economic benefit of $2,298 USD/year (55,150,000 VND/year) based on standard industrial wage rates (50,000 VND/hour or ~$2.08/hour).")
    add_subitem(doc, "3. Core Financial Indicators:", "Net annual operational cash flow equals +$1,448 USD/year (+34,750,000 VND/year). Full capital investment payback is achieved precisely at Month 6.2 (within Year 1); Internal Rate of Return (IRR) reaches 168.5%; Year 1 ROI is 93.1%, 3-Year Return on Investment (ROI) stands at 479.2%, and 5-Year cumulative ROI reaches 865.3%; and 3-Year Net Present Value (NPV at a 10% discount rate) equals +$2,851 USD (+68,419,775 VND).")
    add_body_p(doc, "In contrast to speculative, inflated vendor proposals that impose heavy hardware costs and vague KPIs, the BBS–CIT interdisciplinary model reflects a transparent academic-enterprise transfer: lean setup, immediate operational utility, verified financial returns, and sustainable organizational impact.")

    doc.add_page_break()

    # ----------------------------------------------------
    # CHAPTER 8: RISK MANAGEMENT STRATEGY
    # ----------------------------------------------------
    add_heading_1(doc, "8. Risk Management Strategy")
    
    add_heading_2(doc, "8.1. Risk Identification")
    add_body_p(doc, "To safeguard project viability, the team identified and evaluated 8 strategic, operational, technical, financial, and legal risks:")
    
    # Table 14
    build_table_14(doc, lang="EN")
    add_caption(doc, "Table 14: Project Risk Identification Matrix")

    add_heading_2(doc, "8.2. Risk Mitigation Strategy")
    add_body_p(doc, "Concrete mitigation actions and contingency plans were formulated for each identified risk factor:")
    
    # Table 15
    build_table_15(doc, lang="EN")
    add_caption(doc, "Table 15: Risk Mitigation & Contingency Strategy")

    doc.add_page_break()

    # ----------------------------------------------------
    # REFERENCES
    # ----------------------------------------------------
    add_heading_1(doc, "References")
    
    refs_data = [
        "Agile Alliance. (2001). Manifesto for Agile Software Development. Retrieved from https://agilemanifesto.org/",
        "Belbin, R. M. (2010). Management Teams: Why They Succeed or Fail (3rd ed.). London: Routledge.",
        "Brown, T. (2009). Change by Design: How Design Thinking Transforms Organizations and Inspires Innovation. New York: HarperBusiness.",
        "Creswell, J. W., & Creswell, J. D. (2018). Research Design: Qualitative, Quantitative, and Mixed Methods Approaches (5th ed.). Thousand Oaks: SAGE Publications.",
        "Davis, F. D. (1989). Perceived usefulness, perceived ease of use, and user acceptance of information technology. MIS Quarterly, 13(3), 319-340.",
        "iLD Coffee Vietnam Limited. (2026). Factory Operational Overview & Plant Operational Guidelines. Internal Documentation.",
        "National Assembly of the SRV. (2019). Vietnam Employment & Workplace Regulations (Law No. 45/2019/QH14). Hanoi: National Political Publishing House.",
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
        print(f"English report successfully updated and saved to: {output_path}")
    except PermissionError:
        alt_path = output_path.replace(".docx", "_updated.docx")
        doc.save(alt_path)
        print(f"Notice: '{output_path}' is currently open in Microsoft Word.")
        print(f"Saved fresh update to: {alt_path}")

if __name__ == "__main__":
    target = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "report_english.docx")
    build_english_report(target)
