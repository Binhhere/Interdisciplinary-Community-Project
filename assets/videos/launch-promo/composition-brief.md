# Hyperframes Composition Brief: iLD Together

## Objective
Create a 60-second vertical launch-style brag video (`1080x1920`, `30fps`) showcasing live working interactions in **iLD Together** — with extended screen time for **Crema AI** live Q&A and **iLD Studio** live card customization.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Format: `vertical` — `1080x1920` (`30fps`)
- Duration: `60` seconds (explicit `--duration 60`)

## Source Material
- Project root: `c:\Users\PC\Desktop\icpc 200`
- Primary files read: `ild-code/01_Modular_Prototype/src/template.html`, `src/styles/01_variables.css`, `src/scripts/02_strings.js`, `src/scripts/15_view_crema.js`, `src/scripts/16_view_social.js`, `ild-code/DESIGN.md`
- Product name: `iLD Together`
- Tagline / strongest claim: `110 nhân sự nhà máy. Không email công ty. Một cổng nội bộ duy nhất.`
- Key UI or visual moment to recreate: Live `Ctrl+K` → `HR-0412` inline ticket, live Crema AI LOTO Q&A (`ATLD-QD-01 · Điều 6.1`) + HR guardrail, and live iLD Studio card editing (`Kaizen Đổi Mới` + real template artwork `TY_1.png` / `HP_1.png`)
- Copy that must appear verbatim:
  - `Quy trình LOTO khi bảo trì?`
  - `Trước khi bảo trì, cô lập mọi nguồn năng lượng, khóa và gắn thẻ theo quy trình LOTO. Kiểm tra trạng thái không còn năng lượng trước khi thao tác.`
  - `ATLD-QD-01 · Điều 6.1 · Trang 12`
  - `Hoàng Nhật Minh`
  - `Cảm ơn sáng kiến lò hơi sinh khối!`

## Creative Direction
- Tone preset: `polished`
- Creative direction: clean modern manufacturing workspace product film with tactile live UI interactions (real typing, cursor clicks, streaming answers, live card preview updates)
- Interpretation: keep all interactive content inside the vertical social safe zone (`y: 240–1520`, avoiding right `140px` in lower half for important buttons/text); use fast entrances with generous reading holds and strict WCAG contrast.
- Angle: Show the real working product in action rather than static captures — specifically proving Crema AI's grounded Q&A + guardrail and iLD Studio's real-time card designer.
- Hook: `"110 nhân sự nhà máy. Không email công ty. Một cổng nội bộ duy nhất."`
- Outro / punchline: `iLD Together — Từ máy tính phân xưởng đến BYOD 390px.`
- Avoid:
  - Generic SaaS language
  - Abstract filler visuals
  - Forbidden factory terms (`công nhân`, `ca`, `kiosk`, `mã băm`)

## Visual Identity
- Background: `#EEF2F6` (`--page`), `#FFFFFF` (`--surface`), `#0F172A` (`--deep`)
- Text: `#0F172A` (`--text`), `#64748B` (`--muted`)
- Accent: `#18181B` (`--primary`), `#C8102E` (`--brand-red`), `#D97706` (`--crema-500`), `#1F385C` / `#FFD700` (iLD Studio)
- Display font: system UI (`Segoe UI`, sans-serif)
- Body font: system UI (`Segoe UI`, sans-serif) & `Consolas` / monospace for `HR-0412` and regulation codes
- Visual references from the project: `assets/img/ild.png`, `assets/img/TY_1.png`, `assets/img/HP_1.png`

## Storyboard
Use `brag-output/brag-plan.md` as the creative contract:
1. **Scene 1 — Hook (`0.00s → 4.64s`)** — Plant reality hook + BYOD QR badge + iLD wordmark.
2. **Scene 2 — `Ctrl+K` & HR Ticket (`4.64s → 13.64s`)** — Search typing `"phiếu HR"` → inline HR ticket → `HR-0412` (`SLA 7 ngày`).
3. **Scene 3 — Crema AI Live Q&A (`13.64s → 32.74s`)** — Coffee bean orbit + typing `"Quy trình LOTO khi bảo trì?"` → thinking → streaming verified answer + expanding `ATLD-QD-01 · Điều 6.1 · Trang 12` → typing `"Lương tăng ca tính sao?"` → HR guardrail + `Chuyển sang HR`.
4. **Scene 4 — iLD Studio Live Card Designer (`32.74s → 51.83s`)** — Studio header + template switch to `Kaizen Đổi Mới` → live typing recipient `"Hoàng Nhật Minh"` and wish `"Cảm ơn sáng kiến lò hơi sinh khối!"` reflected live on card → `Zero LTI · Kaizen` stamp → send + `"Đã xuất thiệp PNG & gửi thành công!"` toast.
5. **Scene 5 — Outro (`51.83s → 60.00s`)** — 3 feature summary pills + `iLD Together` SVG wordmark + clean fade-out.

## Audio
- Audio role: upbeat warm bed + tactile typing & UI SFX
- Audio arc: enters clean at `0s`, subtle energy under live Crema & iLD Studio actions, bell payoff on card send (`~48.5s`), smooth music fade-out `56.0s–60.0s`
- Music: `assets/music/happy-beats-business-moves-vol-10-by-ende-dot-app.mp3`
- Music treatment: `data-volume="0.34"`, fade out cleanly over final `4s`
- Music cue guidance: `happy-beats-business-moves-vol-10-by-ende-dot-app.music-cues.json`; scene transitions locked to strong beats `4.64s`, `13.64s`, `32.74s`, `51.83s`
- Audio-reactive treatment: subtle; gentle halo/glow breathing on Crema orbit and outro badge without waveform bars
- Audio-coupled moments:
  - `Ctrl+K` typing (`keyboard/keypress-001..008.wav`) + click (`interface/click_003.ogg`) + `interface/drop_001.ogg`
  - Crema typing (`keyboard/keypress-009..020.wav`) + Send (`interface/click_002.ogg`) + Citation expand (`interface/click_005.ogg`) + Guardrail (`interface/switch_007.ogg`)
  - iLD Studio template switch (`casino/card-slide-1.ogg`) + live card typing (`keyboard/keypress-021..032.wav`) + stamp (`casino/card-place-1.ogg`) + send bell (`impact/impactBell_heavy_000.ogg`)
- SFX selection guidance: use low/medium HF-risk files per `sfx-analysis.md`
- Audio files: copied into `brag-output/composition/assets/`

## Hyperframes Instructions
- Root `index.html`: standalone `<div id="root" data-composition-id="main" data-start="0" data-width="1080" data-height="1920" data-duration="60">` with modular sub-compositions in `compositions/scene-*.html` (`<template>` wrapped, styles & scripts inside `<template>`).
- Determinism: no `Date.now()`, `performance.now()`, or unseeded `Math.random()`. All typing & cursor motion driven by paused GSAP timelines (`gsap.timeline({ paused: true })` registered on `window.__timelines[id]`).
- No `crossorigin` on `<audio>`; every `<audio>` has a unique `id`.
- No named external CSS `font-family` without `@font-face` (use `system-ui, -apple-system, 'Segoe UI', sans-serif` and `ui-monospace, Consolas, monospace` so `lint` has zero `font_family_without_font_face` warnings).
- Run `npx hyperframes check` as the single pre-render gate before rendering.
- Keep creation and rendering local (`npx hyperframes render --output ../brag.mp4`).
