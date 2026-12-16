# iLD Together — Internal Communications & HR Portal (`apps/portal`)

Interactive web prototype and Node.js server for **iLD Coffee Vietnam** (~110 employees, automated freeze-dried/spray-dried coffee manufacturing plant in Protrade Industrial Park, Ben Cat, Binh Duong), developed under **ICPC 200 — Interdisciplinary Community Project** at Eastern International University (EIU).

---

## Architecture & Modules

```text
apps/portal/
├── server.mjs           # Zero-dependency Node.js server: static hosting, HMAC session cookies, Crema proxy
├── build.py             # Compiles 8 CSS + 19 JS modules + template.html into standalone index.html / index.demo.html
├── railway.json         # Railway deployment config (startCommand: node server.mjs, /healthz)
├── package.json         # Node >= 20 runtime config
├── cards/               # Interactive HTML kudos & birthday cards
├── editor/              # Built iLD Studio graphic editor (vue-fabric-editor iframe bundle)
└── src/
    ├── template.html    # Base HTML shell
    ├── styles/          # 8 modular stylesheets (01_variables.css → 08_responsive.css)
    └── scripts/         # 19 modular JS files (01_config.js → 19_boot.js)
```

Detailed module map and architectural decisions:
- [Portal Code Map](../../docs/architecture/portal-code-map.md)
- [Architecture Decisions](../../docs/architecture/architecture-decisions.md)
- [Responsive Design System (`1280px / 1024px / 768px / 390px`)](../../docs/architecture/design-system.md)

---

## Local Development & Verification

Run from the repository root:

```bash
# 1. Build standalone HTML + Netlify dist bundle
python apps/portal/build.py

# 2. Start local server (http://127.0.0.1:3000)
node apps/portal/server.mjs

# 3. Run automated logic & compliance checks
node scripts/audit/verify_prototype.js
node scripts/audit/verify_overview_samples.js
python scripts/audit/audit_forbidden_terms.py
```

## Live Production

- **Railway Portal:** https://ild-portal-production.up.railway.app (Root Directory: `/apps/portal`)
- **Netlify Mirror:** https://ildtodaycofffe.netlify.app (`infra/netlify/deploy.py`)
