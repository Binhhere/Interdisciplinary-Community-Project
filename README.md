# ICPC 200 — iLD Coffee Vietnam Internal Communications & AI HR Portal

[![Course](https://img.shields.io/badge/Course-ICPC%20200%20%7C%20EIU-1F385C?style=flat-square)](docs/course-materials/icpc200-syllabus.pdf)
[![Partner](https://img.shields.io/badge/Industry%20Partner-iLD%20Coffee%20Vietnam-6F4E37?style=flat-square)](#project-overview)
[![Portal Live](https://img.shields.io/badge/Railway-Live%20Portal-0B0D0E?style=flat-square&logo=railway)](https://ild-portal-production.up.railway.app)
[![Crema RAG](https://img.shields.io/badge/Crema%20AI-Hybrid%20RAG%20%7C%20FastAPI-009688?style=flat-square)](apps/crema-rag)
[![License: Academic](https://img.shields.io/badge/Scope-Academic%20Capstone%20Prototype-4A5568?style=flat-square)](#academic-scope)

A unified monorepo containing the interactive web portal (**iLD Together**), grounded AI policy assistant (**Crema RAG**), embedded graphic card studio (**iLD Studio**), deployment infrastructure, field research, and final bilingual academic deliverables for **iLD Coffee Vietnam Limited** (Protrade International Industrial Park, Ben Cat, Binh Duong).

---

## Project Overview

iLD Coffee Vietnam operates an automated freeze-dried and spray-dried coffee plant (~110 personnel) where plant engineers work across production zones without individual corporate email accounts. Internal announcements, HR inquiries, safety policies, and recognition were fragmented across Zalo groups, paper noticeboards, and word-of-mouth.

**iLD Together** consolidates internal workflows onto existing plant computers and personal BYOD smartphones (QR access):
- **Anonymous & Tracked HR Ticketing (`HR-####`):** 3 request types (`Request`, `Complaint`, `Anonymous Report`), inter-departmental routing (`HR`, `ADMIN`, `FINANCE`, `TECHNICAL`, `HSE`, `PRODUCTION`), 2-tier SLA tracking (7-working-day freezeable SLA + 15-calendar-day hard cap), and a 3-day CSAT closure window.
- **Crema AI Policy & HSE Assistant (`apps/crema-rag`):** Hybrid Vector (`gemini-embedding-001`) + `BM25Okapi` (RRF) RAG pipeline with a 5-layer anti-hallucination guardrail, deterministic verbatim & numerical grounding verifier, and $k$-anonymity FAQ backlog (`hit_count >= 3`).
- **Internal News & Compliance Sign-off:** 2-step approval workflow, read-progress tracking, acknowledgement receipts, and emergency notices.
- **Internal Recruitment Pipeline:** Position-based recruitment management with Table, Card, and Kanban views, internal applications, and external referrals.
- **Engagement & iLD Studio:** Embedded Canva-style card designer (`vue-fabric-editor`) for peer kudos cards, public recognition wall moderation, department coffee-bean jar gamification, and weekly birthday wishes.
- **Full VI / EN Bilingual Support & 4-Breakpoint Responsive UI:** Verified across `1280px`, `1024px`, `768px`, and `390px` viewports.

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
│   ├── portal/                 # iLD Together modular SPA (8 CSS + 19 JS), Node.js proxy server, & Railway config
│   ├── crema-rag/              # FastAPI Hybrid RAG + Deterministic Verifier + RBAC + k-anonymity SQLite service
│   └── studio-editor/          # Customized Vue 3 + Fabric.js graphic editor source (iLD Studio)
│
├── assets/
│   ├── brand/                  # Brand wallpapers & card PNG templates
│   ├── design-concepts/        # Early regional UI/UX explorations (Asia, Europe, Japan, Origin)
│   └── videos/                 # Media assets & launch showcase composition
│
├── docs/
│   ├── architecture/           # System decisions, DB schema, responsive design spec, code map, concurrency notes
│   ├── course-materials/       # ICPC 200 syllabus, Project Brief, PID, Group Charter, Design Thinking slides
│   ├── deliverables/           # Final bilingual reports (report_vn.docx, report_english.docx), WBS, Gantt, Personas
│   └── field-research/         # Plant interview audio, transcripts, Miro boards, & recruitment UI captures
│
├── infra/
│   └── netlify/                # Netlify serverless functions & automated bundle deployment script
│
├── scripts/
│   └── audit/                  # Logic test suite (15/15), forbidden-term compliance checks, & UI audit metrics
│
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

- **Final Report (Vietnamese):** [report_vn.docx](docs/deliverables/report_vn.docx)
- **Final Report (English):** [report_english.docx](docs/deliverables/report_english.docx)
- **Report Generators & Formatting Spec:** [docs/deliverables/report-builder/](docs/deliverables/report-builder/)
- **Project Planning (WBS & Gantt):** [docs/deliverables/planning/](docs/deliverables/planning/)

---

## Live Deployments

- **Primary Portal (Railway):** https://ild-portal-production.up.railway.app
- **Static Mirror (Netlify):** https://ildtodaycofffe.netlify.app

---

## Academic Scope

Developed for **ICPC 200 — Interdisciplinary Capstone Project** at **Eastern International University (EIU)**. The web portal is an interactive academic prototype for design validation and defense demonstration; any future enterprise rollout is subject to separate commercial agreements with iLD Coffee Vietnam.
