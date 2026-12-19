# iLD interface consistency audit

19 December 2026. This pass compares shared interface families and separates
implementation from findings. It uses the modular portal source and isolated
demo sessions. It does not certify the production system or the standalone
Studio bundle.

## Adopted: single-value dropdowns

Use a real HTML select everywhere in the main portal when a field picks one
value. The News picker provided the visual reference: trailing chevron, a
scrollable panel, a checkmark for the selected value, visible focus and the
same light/dark tokens. `apps/portal/src/styles/18_shared_select.css` owns the
panel and affordances. Do not implement a second JavaScript listbox for basic
single selection. A compact filter need not be as wide as a form field; size
which affects nearby controls must stay stable when a value changes.

Customizable selects are progressive enhancement, not a guarantee of the
same open menu in every browser. A browser without support keeps the classic
platform select and the same value, required-field validation and submission.
References: [MDN customizable select](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Customizable_select);
[Chrome native picker guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/forms/animated-select-picker?hl=en).

- **Single value:** status, department, category, candidate score, person or
  role. Keep a persistent accessible name even when the visible default value
  already explains the field.
- **Actions:** Send card, attach file, conversation actions and profile menu
  remain buttons or menus. Apply shared spacing and colors without changing
  action semantics into values.
- **Several controls at once:** mobile filters remain in a bottom sheet.
  Use real tabs for switching views, pressed buttons or radio groups for
  filtering, and stable labels for both.
- **Outside this migration:** system date/file pickers and standalone Studio
  editor controls. Their tasks differ; the portal-side Studio forms use the
  shared select. Keep the canvas/editor specialist layout.

## Findings to address next

| Priority | Family | Evidence and recommendation |
| --- | --- | --- |
| 1 | Ticket state | Awaiting CSAT is shown as Awaiting rating in the HR desk and SLA deadline rows but some Overview rows, the full ticket and status totals/export still show the stored earlier state. Centralize display state and use it in queue, reports and full view; dots vs badges are intentional. Sources: `11_view_home.js`, `12_view_tickets.js`, `12a_sla_report.js`. |
| 1 | Report and destination behavior | SLA deadline list can inherit the queue's saved date/priority sort. Give it an independent due-first order. Overview approvals can count more kinds than the destination shows; align count, destination and existing visibility rules. Sources: `12a_sla_report.js`, `07_permissions.js`, `11_view_home.js`, `13_view_news.js`. |
| 1 | Destructive action | Talent Pool's remove action is labeled as file removal, but its intended target is the profile. Its confirmation passes a callback/options shape the shared Promise API doesn't use. Use explicit “Delete profile”, wait for the actual result and test Cancel/Confirm in an isolated demo. Sources: `14a_talent_pool.js`, `08_ui_core.js`. |
| 1 | Draft and confirmation | Birthday form mode changes can reset the quick draft gift/message or disagree on recipient. Store participant and draft values before switching. Hide or disable secret-wish action when there are zero recipients, rather than reporting success. Sources: `16_view_social.js`, `18_events.js`. |
| 1 | Labels and keyboard | Settings sound/notification controls lack linked names. Crema's hidden suggestions can still take keyboard focus; desktop Policy Library cards are mouse-only. Use one labeled-toggle pattern, hide inactive controls from focus and use real links or buttons. Sources: `17_view_settings.js`, `15_view_crema.js`, `15b_crema_library.js`, `14_mobile_v2.css`. |
| 1 | Role copy | Settings' visible permission matrix advertises Crema ingestion for roles that its current route guard does not allow. Align the matrix copy with actual policy; do not change access during a style pass. Sources: `17_view_settings.js`, `07_permissions.js`. |
| 2 | Tabs vs filters | News and Recruitment mix view tabs and pressed filters while mobile primitive markup labels both as tablists. News category/type behavior also differs across devices for pending/archive. Share the filter rules, then use tabs only for view navigation and expose selected/current state and expected keyboard behavior. Sources: `08b_mobile_primitives.js`, `13_view_news.js`, `14_view_recruitment.js`, `18_events.js`. |
| 2 | Feedback and empty list | Desktop News adds a decorative loading delay to synchronous filtering. News and Crema Library report no results differently on phone and desktop; preserve the draft, differentiate genuine empty lists from filtered results, and make reset available. Don't remove Crema's genuine waiting/retry feedback. Sources: `18_events.js`, `13_view_news.js`, `15b_crema_library.js`. |
| 2 | Overlay contracts | Mobile filter sheet, Crema sidebar and shared confirmation do not consistently restore focus, handle Escape or keep Tab inside a modal. Give them a common keyboard contract without forcing every popup into the same structure. Condensed-navigation chevron looks clickable but has no real click action. Sources: `08_ui_core.js`, `08b_mobile_primitives.js`, `09_shell.js`, `15_view_crema.js`, `18_events.js`. |
| 3 | Buttons and surface meaning | Main actions should share primary/secondary/destructive styling by intent. Distinguish export scopes, use plain action names (Request rating before closure) and keep urgency and confidentiality separate: red for deadlines/errors, violet lock for private access. Keep Recognition and Birthday colors/art, the desktop workbench vs mobile list, and the HSE warning's distinction. |

Priorities 1–3 above are audit findings, not claims they were all fixed by the
dropdown migration. Fix behavior and accessibility before repainting other
screens.
