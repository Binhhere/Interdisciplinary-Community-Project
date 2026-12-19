# iLD Portal code map

The portal is a browser prototype, not a production employee system. Edit
`apps/portal/src/`, then build from the repository root. Do not hand-edit
`apps/portal/index.html`, `apps/portal/index.demo.html`, or `dist_netlify/`;
those are generated together. The browser source is concatenated in filename
order, not imported as ES modules. Keep startup side effects below their
dependencies and avoid adding a new global unless an existing route or delegated
action needs it.

## Where to make a change

| Responsibility | Source under `apps/portal/src/` |
|---|---|
| Theme, badges, focus, reduced motion | `styles/01_variables.css`, `02_base.css`, shared component styles |
| Single-value select appearance and fallback | `styles/18_shared_select.css`; see [consistency audit](portal-ui-consistency-audit.md) |
| Strings, seeded demo data | `scripts/02_strings.js`, `02b_i18n.js`, `06_mock_data.js` |
| Role and ticket policy; redirects and rendering | `scripts/07_permissions.js`, `10_router.js` |
| Home widgets and summary labels | `scripts/11_view_home.js` |
| HR workbench, ticket actions and forms | `scripts/12_view_tickets.js`, `styles/15_ticket_desk.css` |
| SLA report and its CSV | `scripts/12a_sla_report.js`, `styles/17_sla_report.css` |
| News listing, categories and review | `scripts/13_view_news.js`, `styles/16_news_categories.css`, `17_news_pickers.css` |
| News form, media and validation | `scripts/13b_news_editor.js`, `styles/16_news_composer.css` |
| Opt-in shared-News client | `scripts/13a_news_demo_sync.js`; see [News pitch demo](news-pitch-demo.md) for its separate server |
| Recruitment openings and applications | `scripts/14_view_recruitment.js` |
| Candidate pool list, filters and form | `scripts/14a_talent_pool.js`, `styles/13_recruitment_mobile.css` |
| Recruitment overview presentation | `scripts/14b_recruitment_overview.js`, `styles/17_recruitment_overview.css` |
| Crema conversation and citations | `scripts/15_view_crema.js`, `styles/16_crema_feedback.css` |
| Crema admin and documents | `scripts/15a_crema_admin.js`, `scripts/15b_crema_library.js` |
| Recognition, birthdays and Studio | `scripts/16_view_social.js`, `styles/11_wall_redesign.css`, and the separate `apps/portal/editor/` |
| Account, preferences and notifications | `scripts/17_view_settings.js` |
| Shared event handlers and startup | `scripts/18_events.js`, `19_boot.js` |

Keep the existing authoritative action and permission checks when improving the
UI. A new visual control should not introduce a second workflow for the same
operation. Native choices, localized field labels and semantic links are
preferred where they work. The demo uses browser storage and an optional
loopback-only News mode; neither is evidence of durable or production access
control. Do not test with live HR or Crema data.

## Build and review

From the repository root:

```text
python apps/portal/build.py
node scripts/audit/verify_prototype.js
node scripts/audit/verify_overview_samples.js
node --test scripts/audit/verify_news_demo.mjs
python scripts/audit/verify_portal_surfaces.py
```

For one complete pass, run `python scripts/audit/run_portal_checks.py --browser`.
Omit `--browser` for the build and fast checks only.

Use targeted tests after changing a workflow: `verify_crema_feedback.py`,
`verify_news_categories_ui.py`, `verify_news_picker.py`,
`verify_recruitment_e2e.py`, `verify_recruitment_overview_ui.py`,
`verify_recognition_masthead.py`, `verify_ticket_workflow.py`, and
`verify_sla_report_ui.py` in `scripts/audit/`.
The browser checks require Playwright and its configured Chromium/Chrome;
they serve the built portal from loopback and exercise isolated demo sessions.

Review both themes, both languages, keyboard focus and the four reference
widths (1280, 1024, 768 and 390 px). Test long names, empty/filtered results,
and actual pending or error states. Keep selected, overdue and error states
understandable without relying on color alone. Use reduced motion when enabled.
Publishing is separate from building and needs the user's explicit direction.
