# PROPOSAL FOR THE REFINED HR INTERNAL PORTAL
## iLD Coffee Vietnam Limited — Interdisciplinary Community Project Course (ICPC 200)

**Course:** ICPC 200 – Interdisciplinary Community Project Course (Quarter 1, 2026-2027)  
**Host Organization:** iLD Coffee Vietnam Limited (Protrade International Tech Park, Ben Cat, Binh Duong)  
**Project Group:** Group ONE  
**Role & Submitter:** Tran Khanh Binh (Lead Developer & System Architect — CIT22)  
**Date of Submission:** November 2026  

---

### GROUP ROSTER & MODULE RESPONSIBILITIES

| Member Name | Student ID (IRN) | Major / Faculty | Assigned Functional Module |
| :--- | :--- | :--- | :--- |
| **Tran Khanh Binh** | CIT220014 | Software Engineering (CIT) | **Lead Developer & System Architecture Coordinator** |
| **Le Bao Tran** | BBS220042 | Business Administration (BBS) | Module 1.1: HR Case Management Workflow & Requirements |
| **Pham Lima** | BBS220088 | International Business (BBS) | Module 1.2 & 1.3: Two-Way Enquiry Submission & Ticket Tracking |
| **Nguyen Cam Tu** | BBS220105 | Business Administration (BBS) | Module 1.4: Role-Based Access Control (RBAC) & Governance Matrix |
| **Doan Thanh D** | BBS220019 | Marketing (BBS) | Module 1.5: Search Filters, Tagging Logic & Status Dashboards |
| **Vo Ngoc Dieu** | BBS220152 | Business Administration (BBS) | Module 2: Internal Recruitment & Employee Referral System |
| **Le Hoa Thuan** | CIT220091 | Computer Science (CIT) | Module 3: AI Chatbot Architecture, Prompting & Data Safety |
| **Nguyen Hoang Anh** | BBS220114 | Business Administration (BBS) | Module 4: Digital News, Announcements & Policy Management |
| **Nguyen Nhat Hoang**| BBS220073 | Marketing (BBS) | Modules 5 & 6: Birthday Calendar, Culture & Recognition Wall |

**Instructional Team:**  
- **Course Instructor:** MSc. Dinh Thi My Hanh (Becamex Business School)  
- **Course Coordinator:** Ms. Ho Mai Huong (Becamex Business School)  
- **Faculty Mentors:** MSc. Nguyen Xuan Cuong (CIT), Dr. Nguyen Trinh Minh Anh (BBS), Dr. Ho Hung Dat (BBS), MEng. Tran Vo Dang Huy (SOE)  
- **Enterprise Mentors:** Ms. Nguyen Thi Yen (HR Manager, iLD Coffee), Mr. Nguyen Hoang Binh (AI & Automation Lead, iLD Coffee)  

---

## 1. CONTEXT & FEEDBACK FROM WEEK 5 DEMO

In Week 5, Group ONE presented the first working interactive prototype of the iLD Coffee Internal HR Portal to the academic mentors and enterprise representatives (Ms. Yen, HR Manager, and Mr. Binh, AI & Automation Lead). The objective was to validate our assumptions about factory operations, role separation, and how plant engineers would interact with human resources in a 110-person automated coffee manufacturing facility.

The feedback from iLD Coffee was direct and constructive:

1. **Role-Based Access Control (RBAC) was validated:** Both Ms. Yen and Mr. Binh confirmed that our separation of duties matches operational reality. Routine inquiries should be visible to the general HR team, while sensitive grievances must be restricted exclusively to the HR Manager and General Director.
2. **Navigation friction in the original layout:** The prototype used a fixed vertical sidebar. In factory environments where plant engineers check workstations across production workshops or open the portal on mobile phones via QR codes, the sidebar wasted valuable horizontal space and caused awkward scrolling. The company recommended moving to a clean top navigation bar.
3. **Missing internal mobility:** The Week 5 demo focused heavily on grievances and routine questions. Mr. Binh noted that the company encourages internal talent development and needed an internal recruitment and employee referral module directly on the portal.
4. **AI Chatbot boundaries and data security:** For the AI assistant ("Crema"), Mr. Binh highlighted two enterprise requirements. First, data security: the company relies on Microsoft enterprise infrastructure, so any AI solution must respect company data boundaries rather than sending documents to unvetted third-party endpoints. Second, conversational tone: plant engineers want clear, practical answers grounded in factory policies, and quick redirection to a formal HR ticket when a question requires human judgment.

This proposal outlines the structural refinements implemented in Week 6 across all six portal modules based on that feedback.

---

## 2. GLOBAL ARCHITECTURE & NAVIGATION REFINEMENT

### From Vertical Sidebar to Responsive Top Navigation

In the initial prototype, navigation links were stacked in a 240px left-hand sidebar. While this layout is common for standard desktop admin portals, it created noticeable friction during our walkthrough:
- On plant workstations (often running at 1366x768 resolution), the sidebar compressed data tables and ticket views into a cramped central pane.
- On mobile devices used by plant engineers via QR code scans, a collapsible sidebar required extra taps to reach core screens.

**Refined Solution:**  
We replaced the sidebar with a sticky horizontal header (Top Navigation Bar). The brand logo sits on the left, primary module tabs occupy the center, and role indicators with personal quick-actions are aligned on the right.

| Architectural Dimension | Week 5 Prototype (Initial) | Week 6 Refined Implementation | Practical Rationale |
| :--- | :--- | :--- | :--- |
| **Primary Navigation** | Vertical left sidebar (fixed width) | Horizontal top bar (responsive) | Maximizes horizontal canvas for tables and forms |
| **Screen Real Estate** | Central content limited to ~75% width | Full-width container with max-w grid | Eliminates horizontal scroll on 1366x768 screens |
| **Mobile Access (BYOD)** | Drawer menu requiring toggle clicks | Adaptive top bar with bottom action pills | Immediate one-tap access to ticket creation |
| **Brand Identity** | Generic corporate blue accent | iLD Coffee Warm Navy (#1F385C) & Gold (#D97706) | Conforms to official brand guidelines |

---

## 3. DETAILED MODULE-BY-MODULE REFINEMENTS

### Module 1: HR Case Management & Issue Resolution

**Core Ownership:** Bao Tran, Lima, Cam Tu, D  
**Primary Goal:** Enable plant engineers to submit inquiries and sensitive grievances transparently while reducing routine administrative overhead for the HR team.

#### Key Refinements Made in Week 6:
1. **Clear Ticket ID Standard (#TKT-XXX):** We standardized on sequential reference codes (such as `#TKT-001`, `#TKT-002`). This format is easy for an engineer to remember or note down when checking status anonymously, avoiding confusing random strings.
2. **Two-Tier Privacy Protection:**
   - *General Inquiries (Payroll, Leave, Benefits):* Visible to all HR staff members for prompt handling.
   - *Sensitive Grievances (Workplace Conflict, Harassment):* Flagged with an anonymous toggle. Once flagged, the ticket payload is encrypted in storage and restricted to the HR Manager and General Director.
3. **Explicit State Lifecycle:** We refined the ticket lifecycle into five unambiguous states: `New` -> `Assigned` -> `In Progress` -> `Resolved` -> `Closed`. Once a ticket is marked `Closed`, it cannot be silently edited; if the employee remains dissatisfied, they can submit a reopening request or rate the interaction (1 to 5 stars).
4. **Data Race Prevention (Engineering Design):** In a small HR team managing 110 employees, two specialists often open the same pending ticket simultaneously. We established an optimistic locking protocol using record version numbers (`WHERE version = current_version`). When Specialist A claims a ticket, Specialist B's screen receives an immediate UI update via Server-Sent Events (SSE) disabling the claim button, preventing duplicate processing.

---

### Module 2: Internal Recruitment & Talent Referral

**Core Ownership:** Ngoc Dieu  
**Primary Goal:** Bridge the communication gap between shop-floor technical talent and administrative vacancies within iLD Coffee.

#### Key Refinements Made in Week 6:
1. **Direct Inclusion in Main Navigation:** Internal Recruitment was promoted from a secondary link into a primary top-bar destination.
2. **Dual-Action Job Cards:** Each open position displays clear qualification criteria, department, and plant location, accompanied by two explicit workflows:
   - *Self-Nomination (Ung tuyen):* An engineer submits their internal employee ID, department, and brief statement of technical readiness.
   - *Peer Referral (Gioi thieu dong nghiep):* Employees can recommend external acquaintances or internal colleagues, automatically logging the recommender's ID to track referral recognition.
3. **Status Visibility:** Applicants receive a tracked reference receipt so they know whether their application is under department review, interview scheduling, or concluded.

---

### Module 3: AI Chatbot "Crema" for HR FAQs

**Core Ownership:** Hoa Thuan  
**Primary Goal:** Provide instant answers to frequent company policy inquiries while ensuring complete enterprise data privacy.

#### Key Refinements Made in Week 6:
1. **Alignment with Microsoft Copilot Infrastructure:** Addressing Mr. Binh's security mandate, the chatbot architectural plan specifies hosting on an isolated tenant instance within the company's existing Microsoft 365 / Azure environment. Company policy documents remain within the enterprise tenant, eliminating external data exposure risks.
2. **Conversational Tone & Empathy (Human-Centric Prompting):** Rather than responding with legal disclaimers, Crema uses plain, professional language suitable for a factory context. It addresses the user respectfully, explains policy rules in 2-3 sentences, and directly cites the corresponding article in the Employee Handbook.
3. **Deterministic Fallback to Module 1 Tickets:** When an inquiry involves personal payroll disputes, disciplinary issues, or ambiguous circumstances, Crema immediately states its limitations and provides a one-click button: *"Create an HR Support Ticket for Specialist Review."* The chat context is pre-filled into the ticket draft, saving the employee from typing the issue twice.

---

### Module 4: News, Announcements & Policy Management

**Core Ownership:** Hoang Anh  
**Primary Goal:** Replace paper bulletin boards and fragmented Zalo announcements with a unified, verified source of company notices.

#### Key Refinements Made in Week 6:
1. **Two-Stage Approval Workflow:** Draft articles created by the Digital Workplace Admin require formal one-click digital approval from the Department Head before publishing across plant workshops.
2. **Validity & Expiration Windows:** Every notice requires a publication date and an expiration date. Expired safety advisories or temporary operational memos automatically move to the archive tab, keeping the active board uncluttered.
3. **Departmental Filtering:** Plant engineers can filter notices by department (Production, Quality Assurance, Maintenance, HR) to find relevant instructions without wading through unrelated administrative memos.

---

### Module 5: Birthday Calendar & Personal Privacy

**Core Ownership:** Nhat Hoang  
**Primary Goal:** Foster community and mutual recognition across office and factory personnel without violating personal boundaries.

#### Key Refinements Made in Week 6:
1. **Monthly Horizon Widget:** Displays upcoming birthdays within the current week and month in a compact header widget.
2. **Privacy Opt-Out Toggle:** In accordance with personal data protection principles, employees can toggle *"Hide my birthday on public calendar"* in their profile settings. The system respects this flag immediately without requiring HR intervention.

---

### Module 6: Recognition Wall & Thank You Cards

**Core Ownership:** Nhat Hoang  
**Primary Goal:** Build cross-departmental appreciation between technical line engineers and administrative support teams.

#### Key Refinements Made in Week 6:
1. **Public Wall vs. Private Direct Delivery:** Feedback from our user survey indicated that while some employees appreciate public recognition, others feel uncomfortable having casual peer messages posted publicly. We added an explicit delivery mode toggle:
   - *Public Wall:* Displayed on the communal portal board with appreciative badges (e.g., "Team Player", "Problem Solver", "Safety Champion").
   - *Private Card:* Delivered directly to the recipient's notification inbox, visible only to the sender and recipient.
2. **Pre-Built Cultural Templates:** To help factory staff send cards quickly during daily plant coordination, the form provides four pre-written appreciation templates in both Vietnamese and English.

---

## 4. COMPREHENSIVE REFINEMENT MATRIX

| Module | Week 5 Baseline State | Week 5 Enterprise Feedback | Week 6 Refined Implementation | Verification Status |
| :--- | :--- | :--- | :--- | :---: |
| **Global UI** | Left sidebar menu; cramped tables | Sidebar wastes space; awkward on mobile | Top horizontal navigation with adaptive layout | Verified in prototype |
| **Module 1 (Tickets)** | Generic submission form | Confirmed RBAC; requested simple tracking codes | Readable #TKT-XXX IDs, 2-tier privacy, optimistic lock | Verified in prototype |
| **Module 2 (Recruit)** | Not integrated in portal | Crucial for internal mobility | Fully integrated tab: Self-nomination & Referral | Verified in prototype |
| **Module 3 (AI Bot)** | Standalone prototype; plain text | Needs enterprise security & warm tone | Microsoft 365 tenant alignment, empathetic prompt, auto-ticket | Verified in prototype |
| **Module 4 (News)** | Basic chronological post feed | Needs governance and time validity | 2-tier approval workflow, expiry date archiving, tag filters | Verified in prototype |
| **Module 5 (Birthday)**| Simple list of dates | Needed privacy controls | Profile opt-out toggle, 7-day compact horizon | Verified in prototype |
| **Module 6 (Cards)** | Only public recognition feed | Some employees feel shy with public praise | Toggle for Public Wall vs. Private Direct Card | Verified in prototype |

---

## 5. TECHNICAL FEASIBILITY & STUDENT DEVELOPER REFLECTION

As a software engineering student collaborating with business classmates on this interdisciplinary capstone project, developing this refined proposal highlighted several practical realities of software delivery:

1. **Enterprise constraints dictate design:** In an academic setting, students often lean toward complex microservices and heavy client-side state frameworks. However, in an operational plant of 110 employees, dependability, sub-3-second load times, and adherence to existing enterprise tools (such as Microsoft 365) far outweigh technical novelty.
2. **The value of shared contracts:** The business members of our team initially defined requirements using loose terms ("the system should notify HR"). By formalizing these into explicit state machines, RBAC tables, and field definitions, we eliminated misunderstandings early.
3. **Usability in factory environments:** A portal designed for an office desk fails on a production floor. Moving navigation to the top and ensuring clean contrast and large touch targets makes the portal genuinely usable for plant engineers accessing information on mobile phones or plant computers.

This proposal represents a balanced, verified, and technically sound blueprint for iLD Coffee's internal employee portal.
