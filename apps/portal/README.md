# iLD Together — Internal Communications & HR Portal (`apps/portal`)

Interactive web prototype and Node.js server for **iLD Coffee Vietnam** (~110 employees, automated freeze-dried/spray-dried coffee manufacturing plant in Protrade Industrial Park, Ben Cat, Binh Duong), developed under **ICPC 200 — Interdisciplinary Community Project** at Eastern International University (EIU).

---

## Architecture & Modules

```text
apps/portal/
├── server.mjs           # Node.js server for static hosting, API sessions, and the Crema proxy
├── build.py             # Combines manifest-ordered CSS/JS source and template.html into standalone index.html / index.demo.html
├── railway.json         # Railway deployment config (startCommand: node server.mjs, /healthz)
├── package.json         # Node >= 20 runtime config
├── cards/               # Interactive HTML kudos & birthday cards
├── editor/              # Built iLD Studio graphic editor (vue-fabric-editor iframe bundle)
└── src/
    ├── template.html    # Base HTML shell
    ├── load-order.json  # Explicit JavaScript and CSS order
    ├── styles/          # Shared and feature-scoped CSS
    └── scripts/         # Shared JS and feature modules
```

Detailed module map and architectural decisions:
- [Portal Code Map](../../docs/architecture/portal-code-map.md)
- [UI Review Checklist](../../docs/architecture/portal-ui-review.md)
- [Architecture Decisions](../../docs/architecture/architecture-decisions.md)
- [Responsive Design System (`1280px / 1024px / 768px / 390px`)](../../docs/architecture/design-system.md)

---

## Local Development & Verification

Run from the repository root:

```powershell
# 1. Build standalone HTML + Netlify dist bundle
python apps/portal/build.py

# 2. Start the loopback demo server (http://127.0.0.1:3000)
$env:PORTAL_DEMO_AUTH = '1'
node apps/portal/server.mjs

# For static checks, run the server below and open http://127.0.0.1:3180/?demo=1
# python -m http.server 3180 --bind 127.0.0.1 --directory dist_netlify

# 3. Run automated logic & compliance checks
node scripts/audit/verify_prototype.js
node scripts/audit/verify_overview_samples.js
python scripts/audit/audit_forbidden_terms.py

# 4. Browser smoke tests (Playwright with Chrome/Chromium)
python scripts/audit/verify_portal_surfaces.py

# Or build and run all browser and logic suites
python scripts/audit/run_portal_checks.py --browser
```

For individual sign-in, set `PORTAL_DEMO_AUTH` to `0` and provision an account from a terminal using `node apps/portal/server/provision-credential.server.mjs ILD-001` before starting the server. See [IT handover](../../HANDOVER_IT.md) for the data directory and reset procedure.

## Typography

The portal uses bundled Be Vietnam Pro for interface text; identifiers and the login wordmark are deliberate exceptions. Use the existing role tokens in `01_variables.css` instead of new pixel sizes or intermediate weights. News reading and card artwork can keep intentionally distinct roles. `verify_portal_typography.py` checks the actual fonts Chromium uses for Vietnamese, without external font requests.

## Hosted Preview

- **Railway Portal:** https://ild-portal-production.up.railway.app (Root Directory: `/apps/portal`). The checked-in Railway start command enables `--customer-demo`. Visitors choose a sample role and sign in without a password. Changes stay in a browser-specific demo workspace and expire when the demo restarts or the workspace expires. Crema uses the built-in sample rules.
- **Netlify Mirror:** https://ildtodaycofffe.netlify.app (`infra/netlify/deploy.py`)

Run `node server.mjs` from `apps/portal` for password-based access with the configured data directory.
