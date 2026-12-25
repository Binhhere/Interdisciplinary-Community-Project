<div align="center">

<!-- Co-Branding: EIU & iLD Coffee Vietnam -->
<p align="center">
  <img src="assets/showcase/eiu-logo.png" alt="Eastern International University (EIU)" height="58" />
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="assets/showcase/ild-logo.png" alt="iLD Coffee Vietnam" height="58" />
</p>

# iLD Together

**Internal Communications · HR Ticketing · Grounded AI Policy Portal**  
*ICPC 200 Interdisciplinary Capstone Project — EIU × iLD Coffee Vietnam*

<p align="center">
  <a href="https://ild-portal-production.up.railway.app"><img src="https://img.shields.io/badge/LIVE-Portal-0B0D0E?style=for-the-badge&logo=railway&logoColor=white" alt="Live Portal" /></a>
  <a href="iLD%20Portal%20Report.pdf"><img src="https://img.shields.io/badge/REPORT-PDF-B91C1C?style=for-the-badge&logo=adobeacrobatreader&logoColor=white" alt="Final Report PDF" /></a>
  <a href="apps/crema-rag"><img src="https://img.shields.io/badge/AI-Crema%20RAG-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="Crema RAG" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/LICENSE-EIU%20Owned-1F385C?style=for-the-badge" alt="EIU License" /></a>
</p>

<br />

<!-- Hero Banner -->
<img src="assets/showcase/hero.jpg" alt="iLD Together — Desktop & Mobile" width="100%" />

</div>

---

## 🎬 Highlights

<div align="center">

<a href="assets/showcase/ild-together-demo.mp4">
  <img src="assets/showcase/demo-preview.gif" alt="Coffee Bean · EIU · iLD Coffee Vietnam · Crema AI" width="88%" />
</a>

<sub>🫘 Coffee Bean &nbsp;→&nbsp; 🎓 Eastern International University &nbsp;→&nbsp; 🏭 iLD Coffee Vietnam &nbsp;→&nbsp; ✨ Crema AI</sub>  
<sub><a href="assets/showcase/ild-together-demo.mp4">▶️ Open full 720p walkthrough (MP4)</a></sub>

</div>

---

## ✨ What It Does

| | Module | Key Highlights |
| :---: | :--- | :--- |
| 🎫 | **HR Ticketing** | `Request` · `Complaint` · `Anonymous Report` · `#HR-####` tracking · 7-day freezeable SLA |
| ✨ | **Crema AI** | Hybrid `Gemini Embeddings + BM25` RAG · 5-layer anti-hallucination · verbatim legal citations |
| 📰 | **News & Compliance** | 2-step approval · read receipts · urgent factory notices · policy archive |
| 📋 | **Recruitment** | Table / Card / 7-stage Kanban · internal apply & employee referrals |
| 🎨 | **iLD Studio** | Built-in Fabric.js card designer for kudos & birthdays · coffee-bean jar gamification |
| 🌐 | **Bilingual & BYOD** | Full `VI / EN` · `1280px` → `390px` responsive · QR access on existing PCs & phones |

---

## 🖼️ Gallery

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/showcase/home.jpg" alt="Dashboard" width="100%" /><br />
      <sub>🏠 <b>Dashboard Overview</b> — Tickets, notices & quick actions</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/showcase/request.jpg" alt="HR Ticketing" width="100%" /><br />
      <sub>🎫 <b>HR Ticketing</b> — Anonymous & tracked requests</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/showcase/crema-ask.jpg" alt="Crema AI" width="100%" /><br />
      <sub>✨ <b>Crema AI</b> — 24/7 HSE & policy assistant</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/showcase/crema-source.jpg" alt="Verbatim Citations" width="100%" /><br />
      <sub>📜 <b>Grounded Citations</b> — Exact legal clause highlight</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/showcase/news.jpg" alt="Internal News" width="100%" /><br />
      <sub>📰 <b>Internal News</b> — Directives & read tracking</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/showcase/recruitment-kanban.jpg" alt="Recruitment Kanban" width="100%" /><br />
      <sub>📋 <b>Recruitment Kanban</b> — 7-stage hiring pipeline</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="assets/showcase/studio.jpg" alt="iLD Studio" width="84%" /><br />
      <sub>🎨 <b>iLD Studio</b> — Drag-and-drop peer kudos & birthday card studio</sub>
    </td>
  </tr>
</table>

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U["🧑‍🔧 Plant Engineers & HR<br/>PC & BYOD QR"] --> P["🖥️ apps/portal<br/>SPA + Node.js Proxy"]
    P --> S["🎨 iLD Studio<br/>Vue 3 + Fabric.js"]
    P --> C["✨ apps/crema-rag<br/>FastAPI Hybrid RAG"]
    C --> DB[("🔒 SQLite<br/>k-Anonymity FAQ")]
```

<div align="center">

| 📊 Crema AI Eval (`60` held-out queries) | Hit@5 | Verified Cite | Accuracy | FAR / FRR |
| :--- | :---: | :---: | :---: | :---: |
| **Overall** *(VI diacritic, no-diacritic, multi-turn, injection)* | `100%` | `100%` | `100%` | `0% / 0%` |

</div>

---

## ⚡ Quickstart

```bash
# 🖥️ Portal
python apps/portal/build.py
node apps/portal/server.mjs              # http://127.0.0.1:3000

# ✨ Crema AI RAG
cd apps/crema-rag && pip install -r requirements.txt
cp .env.example .env                   # add GEMINI_API_KEY, HR_API_KEY, ADMIN_API_KEY
uvicorn src.server:app --port 8000     # http://127.0.0.1:8000/docs
```

---

## 🗂️ Map & Deliverables

<p align="center">
  <a href="apps/portal"><code>apps/portal</code></a> ·
  <a href="apps/crema-rag"><code>apps/crema-rag</code></a> ·
  <a href="apps/studio-editor"><code>apps/studio-editor</code></a> ·
  <a href="docs/architecture"><code>docs/architecture</code></a> ·
  <a href="docs/field-research"><code>docs/field-research</code></a> ·
  <a href="scripts/audit"><code>scripts/audit</code></a>
</p>

| Deliverable | Link |
| :--- | :--- |
| 📕 **Final Report (PDF)** | [iLD Portal Report.pdf](iLD%20Portal%20Report.pdf) |
| 📘 **Final Report (DOCX)** | [iLD Portal Report.docx](iLD%20Portal%20Report.docx) |
| 🚀 **Live Deployments** | [Railway (Primary)](https://ild-portal-production.up.railway.app) · [Netlify (Mirror)](https://ildtodaycofffe.netlify.app) |
| ⚖️ **License** | [EIU Academic Capstone License](LICENSE) — All Rights Reserved |

---

<div align="center">

<sub>© 2026 <b>Eastern International University (EIU)</b> × <b>iLD Coffee Vietnam Limited</b> · ICPC 200 Capstone Archive</sub>

</div>
