<div align="center">

<img src="assets/showcase/hero.jpg" alt="iLD Together — Desktop & Mobile Showcase" width="100%" />

<br />

# ICPC 200 — iLD Together

### Internal Communications, HR Ticketing & Grounded AI Policy Portal for **iLD Coffee Vietnam**

[![Course](https://img.shields.io/badge/Course-ICPC%20200%20%7C%20EIU-1F385C?style=for-the-badge)](docs/course-materials/icpc200-syllabus.pdf)
[![Partner](https://img.shields.io/badge/Partner-iLD%20Coffee%20Vietnam-6F4E37?style=for-the-badge)](#project-overview)
[![Live Portal](https://img.shields.io/badge/Railway-Live%20Portal-0B0D0E?style=for-the-badge&logo=railway)](https://ild-portal-production.up.railway.app)
[![Crema AI](https://img.shields.io/badge/Crema%20RAG-FastAPI%20%7C%20Hybrid%20Search-009688?style=for-the-badge)](apps/crema-rag)
[![Scope](https://img.shields.io/badge/Scope-Academic%20Capstone-4A5568?style=for-the-badge)](#academic-scope)

[Live Demo](https://ild-portal-production.up.railway.app) • [Watch Walkthrough](#-video-walkthrough) • [Screenshots](#-interface-showcase) • [Architecture](#-system-architecture) • [Final Report (PDF)](iLD%20Portal%20Report.pdf) • [Quickstart](#-quickstart)

</div>

---

## Video Walkthrough

<div align="center">

<a href="assets/showcase/ild-together-demo.mp4">
  <img src="assets/showcase/demo-preview.gif" alt="iLD Together animated walkthrough preview" width="85%" />
</a>

<br />

**Click the preview above** or open directly:
**[Full Walkthrough Video (720p MP4)](assets/showcase/ild-together-demo.mp4)** · **[Vertical Launch Promo (9:16 MP4)](assets/videos/launch-promo/brag.mp4)**

</div>

> **Note:** Heavy raw 2K60 production renders (`story2/`, `video asset/`) are excluded from Git to keep the repository fast and within GitHub's 100 MB file limit. Lightweight web-optimized showcase media live in [`assets/showcase/`](assets/showcase/).

---

## Project Overview

**iLD Coffee Vietnam Limited** (Protrade International Industrial Park, Ben Cat, Binh Duong) operates an automated freeze-dried and spray-dried coffee plant (~110 personnel). Plant engineers work regularly on factory computers and personal smartphones (BYOD), but without individual corporate email accounts, internal announcements, HR requests, and safety policies were fragmented across Zalo groups, paper noticeboards, and word-of-mouth.

**iLD Together** brings those workflows into one unified, bilingual (**VI / EN**) web portal — using 100% existing plant computers and personal BYOD smartphones via QR access:

- **Anonymous & Tracked HR Ticketing (`#HR-####`):** 3 request types (`Request`, `Complaint`, `Anonymous Report`), inter-departmental routing (`HR`, `ADMIN`, `FINANCE`, `TECHNICAL`, `HSE`, `PRODUCTION`), freezeable 7-working-day SLA + 15-calendar-day hard cap, and a 3-day CSAT closure window.
- **Crema AI Policy & HSE Assistant (`apps/crema-rag`):** Hybrid Vector (`gemini-embedding-001`) + `BM25Okapi` (RRF) RAG pipeline with a 5-layer anti-hallucination guardrail, deterministic verbatim & numerical grounding verifier, and *k*-anonymity FAQ backlog (`hit_count >= 3`).
- **Internal News & Compliance Sign-off:** 2-step approval flow, read-progress tracking, acknowledgement receipts, and emergency notices.
- **Internal Recruitment Pipeline:** Position-based hiring with Table, Card, and Kanban views, internal applications, and employee referrals.
- **Engagement & iLD Studio:** Embedded Canva-style card designer (`vue-fabric-editor`) for peer kudos cards, recognition wall moderation, department coffee-bean jar gamification, and weekly birthday wishes.
- **4-Breakpoint Responsive UI:** Verified across `1280px`, `1024px`, `768px`, and `390px` viewports.

---

## Interface Showcase

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/showcase/home.jpg" alt="Dashboard Overview" width="100%" /><br />
      <b>Dashboard Overview & Quick Actions</b><br />
      <sub>Live ticket status breakdown, urgent notices, and one-tap engineer actions.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/showcase/request.jpg" alt="HR Ticketing Form" width="100%" /><br />
      <b>HR Ticketing & Anonymous Reporting</b><br />
      <sub>Request, Complaint, and Anonymous Report flows with reference ID tracking.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/showcase/crema-ask.jpg" alt="Crema AI Dark Mode" width="100%" /><br />
      <b>Crema AI — 24/7 Policy & HSE Assistant</b><br />
      <sub>Dark-mode conversational workspace with quick safety & HR topic chips.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/showcase/crema-source.jpg" alt="Crema AI Grounded Citation" width="100%" /><br />
      <b>Verbatim Legal & Policy Grounding</b><br />
      <sub>Every answer is verified against exact clauses from the policy corpus.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/showcase/news.jpg" alt="Internal News Board" width="100%" /><br />
      <b>Internal News & Compliance Notices</b><br />
      <sub>Read status tracking, directives, policies, and archive filtering.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/showcase/recruitment-kanban.jpg" alt="Recruitment Kanban Pipeline" width="100%" /><br />
      <b>Internal Recruitment Kanban</b><br />
      <sub>Switch seamlessly between Table, Card, and 7-stage Kanban views.</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="assets/showcase/studio.jpg" alt="iLD Studio Card Designer" width="85%" /><br />
      <b>iLD Studio — Embedded Kudos & Birthday Card Designer</b><br />
      <sub>Drag-and-drop Fabric.js studio with custom templates, stickers, and instant peer sending.</sub>
    </td>
  </tr>
</table>

---

## System Architecture

```mermaid
flowchart LR
    U["Plant Engineers & HR Staff<br/>(Plant PCs & BYOD Mobile)"] -->|"HTTPS / QR"| P["apps/portal<br/>Node.js Server + Modular SPA"]
    P -->|"PostMessage"| S["iLD Studio<br/>(Embedded Fabric.js Editor)"]
    P -->|"HMAC Session + /api/crema/*"| C["apps/crema-rag<br/>FastAPI Hybrid RAG + Verifier"]
    C -->|"Embeddings + BM25 RRF"| V["Policy Corpus<br/>(HSE, Labor Decree, FAQ)"]
    C -->|"k-Anonymity Backlog"| DB[("SQLite Backlog DB")]
```

---

## Repository Structure

```text
Interdisciplinary-Community-Project/
├── apps/
│   ├── portal/                 # iLD Together modular SPA, Node.js proxy server, & Railway config
│   ├── crema-rag/              # FastAPI Hybrid RAG + Deterministic Verifier + RBAC + SQLite service
│   └── studio-editor/          # Customized Vue 3 + Fabric.js graphic editor source (iLD Studio)
│
├── assets/
│   ├── showcase/               # Optimized README screenshots, demo MP4 & animated GIF preview
│   ├── brand/                  # Brand wallpapers & PNG card templates
│   ├── design-concepts/        # Early regional UI/UX explorations (Asia, Europe, Japan, Origin)
│   └── videos/                 # Vertical launch promo (brag.mp4) & composition source
│
├── docs/
│   ├── architecture/           # System decisions, DB schema, responsive design spec, code map
│   ├── course-materials/       # ICPC 200 syllabus, Project Brief, PID, Group Charter, slides
│   ├── deliverables/           # Final bilingual reports, report-builder, WBS, Gantt, rules
│   └── field-research/         # Plant interview audio, transcripts, Miro boards, UI captures
│
├── infra/
│   └── netlify/                # Netlify serverless functions & bundle deployment script
│
├── scripts/
│   └── audit/                  # Logic test suite, forbidden-term checks, & UI audit metrics
│
├── iLD Portal Report.pdf       # Final compiled report (PDF)
├── iLD Portal Report.docx      # Final compiled report (DOCX)
├── AGENTS.md                   # Grounded project rules & terminology standards
└── netlify.toml                # Netlify build & routing configuration
```

---

## Quickstart

### 1. iLD Together Portal (`apps/portal`)

```bash
# Compile modular CSS/JS into standalone index.html & index.demo.html
python apps/portal/build.py

# Start local Node.js server (http://127.0.0.1:3000)
node apps/portal/server.mjs
```

### 2. Crema AI RAG Service (`apps/crema-rag`)

```bash
cd apps/crema-rag
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Fill GEMINI_API_KEY, HR_API_KEY, ADMIN_API_KEY

uvicorn src.server:app --host 127.0.0.1 --port 8000
```

Interactive Swagger docs are served at `http://127.0.0.1:8000/docs`.

---

## Verification & Benchmarks

### Portal Automated Checks

```bash
node scripts/audit/verify_prototype.js          # 15/15 core business logic checks
node scripts/audit/verify_overview_samples.js   # Seed & overview sample integrity checks
python scripts/audit/audit_forbidden_terms.py   # Terminology & academic compliance audit
```

### Crema RAG Held-Out Evaluation (`apps/crema-rag/eval/`)

| Slice | Queries (Pos/Neg) | Hit@5 | Verified Cite | Answer Correctness | FAR | FRR |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Overall (Held-out)** | 60 (34/26) | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% |
| **Diacritic Vietnamese** | 20 (10/10) | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% |
| **No-Diacritic Vietnamese** | 20 (10/10) | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% |
| **Multi-turn Follow-up** | 8 (8/0) | 100.0% | 100.0% | 100.0% | N/A | 0.0% |
| **Near-miss & Injection** | 12 (6/6) | 100.0% | 100.0% | 100.0% | 0.0% | 0.0% |

---

## Academic Deliverables

| Deliverable | Link |
| :--- | :--- |
| **Final Report (PDF)** | [iLD Portal Report.pdf](iLD%20Portal%20Report.pdf) |
| **Final Report (DOCX)** | [iLD Portal Report.docx](iLD%20Portal%20Report.docx) |
| **Bilingual Drafts (VN / EN)** | [report_vn.docx](docs/deliverables/report_vn.docx) · [report_english.docx](docs/deliverables/report_english.docx) |
| **Report Builders & Rules** | [docs/deliverables/report-builder/](docs/deliverables/report-builder/) · [ICPC_FINAL_REPORT_RULES.md](docs/deliverables/ICPC_FINAL_REPORT_RULES.md) |
| **Planning (WBS & Gantt)** | [docs/deliverables/planning/](docs/deliverables/planning/) |

---

## Live Deployments

- **Primary Portal (Railway):** https://ild-portal-production.up.railway.app
- **Static Mirror (Netlify):** https://ildtodaycofffe.netlify.app

---

## Security & Cleanup Note

- All local `.env` files, API keys (`GEMINI_API_KEY`, `HR_API_KEY`, `ADMIN_API_KEY`), dependencies (`node_modules/`, `.venv/`), local build caches, and raw multi-gigabyte video renders are **excluded from Git** via `.gitignore`.
- Archive snapshot prepared cleanly before local workspace cleanup — safe to clone and re-run from scratch using the Quickstart instructions above.

---

## Academic Scope

Developed for **ICPC 200 — Interdisciplinary Capstone Project** at **Eastern International University (EIU)** in collaboration with **iLD Coffee Vietnam Limited**. The portal is an interactive academic prototype built for design validation and capstone defense; any enterprise rollout or source-code handover is subject to separate commercial agreements.

<div align="center">
  <sub>Built with care for iLD Coffee Vietnam · Eastern International University (EIU) · ICPC 200</sub>
</div>
