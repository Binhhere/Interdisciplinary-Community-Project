# Brag Plan: iLD Together

## What is this app?
`iLD Together` is an internal portal prototype for iLD Coffee Vietnam's automated plant (~110 personnel), combining HR ticket tracking (`HR-####`), **Crema AI** (grounded HR/HSE policy Q&A), and **iLD Studio** (in-app e-card designer) on plant PCs and personal BYOD phones.

## The angle
A 60-second vertical live-action UI showcase where real interactions happen on screen — `Ctrl+K` command search, real Crema AI policy Q&A with verified regulation citations (`ATLD-QD-01 · Điều 6.1`) and scope guardrails, and real-time **iLD Studio** card customization — proving the working product rather than showing static slides.

## Hook (first 2-3 seconds)
Bold Espresso/Slate opening (`1080×1920`) inside the vertical safe zone:
- *"110 nhân sự nhà máy."*
- *"Không email công ty."*
- *"Một cổng nội bộ duy nhất."*
Followed by the BYOD QR badge and iLD wordmark lockup.

## Key moments (the middle)
- **`Ctrl+K` & Inline HR Ticket (`4.64s–13.64s`):** Cursor opens `Ctrl+K` search, types `"phiếu HR"`, opens the inline HR ticket form (no popup), submits, and receives `HR-0412` (`SLA 7 ngày`).
- **Crema AI Live Q&A (`13.64s–32.74s` — 19.1s focus):**
  1. Animated 3-ring Coffee Bean Orbit hero (`Chào kỹ sư`) → cursor clicks input, types `"Quy trình LOTO khi bảo trì?"` character-by-character with keyboard SFX → clicks Send.
  2. Thinking state (`Đang tra cứu quy định…`) → real verified answer streams out from `classifyCrema`: *"Trước khi bảo trì, cô lập mọi nguồn năng lượng, khóa và gắn thẻ theo quy trình LOTO..."* + clickable citation **`ATLD-QD-01 · Điều 6.1 · Trang 12`** expands the regulation clause.
  3. Second live test: typing `"Lương tăng ca tính sao?"` → Crema cleanly declines personal payroll lookup and highlights **`Chuyển sang HR`**.
- **iLD Studio Card Designer (`32.74s–51.83s` — 19.1s focus):**
  1. Opens iLD Studio (`#1F385C` header + `#FFD700` `iLD Studio` badge + `🎨 Canva Studio` / `⚡ Thiệp nhanh` tabs).
  2. Cursor switches template from `Crema Hoàng Kim` to `Kaizen Đổi Mới` (plus real `TY_1.png` / `HP_1.png` template cards).
  3. Types recipient `"Hoàng Nhật Minh"` and wish `"Cảm ơn sáng kiến lò hơi sinh khối!"` character-by-character as the live card preview updates in real time.
  4. Places `Zero LTI · Kaizen` stamp and clicks **`Gửi thiệp ghi nhận`** → `"Đã xuất thiệp PNG & gửi thành công!"` toast.

## Outro / punchline
`iLD Together` SVG wordmark + summary pills (`HR Ticket · Crema AI · iLD Studio`) + `"Từ máy tính phân xưởng đến BYOD 390px."`

## User flow worth showing
1. `Ctrl+K` → inline HR form → `HR-0412` tracking badge.
2. Crema prompt typed live → regulation search → verified answer + expanded `ATLD-QD-01 · Điều 6.1` citation + personal-HR guardrail.
3. iLD Studio template pick → live recipient & wish typing → sticker stamp → exported & sent card.

## Tone
- Preset: `polished`
- Creative direction: crisp modern manufacturing workspace product film with tactile live UI typing and clicks
- Interpretation: high readability inside the vertical safe zone (`y: 240–1520`), snappy motion entrances followed by steady reading holds, restrained warm UI clicks and typing ticks.

## Format: vertical — 1080x1920 (30fps)
## Duration: 60s (explicit `--duration 60`)

## Visual identity (from the project)
- Background: `#EEF2F6` (`--page`) and `#FFFFFF` (`--surface`), dark hook `#0F172A` (`--deep`)
- Accent: `#18181B` (`--primary`), `#C8102E` (`--brand-red`), `#D97706` (`--crema-500`), `#1F385C` / `#FFD700` (iLD Studio)
- Text: `#0F172A` (`--text`), `#64748B` (`--muted`)
- Display font: `Segoe UI` / system-ui (`Be Vietnam Pro` tokens)
- Body font: `Segoe UI` / system-ui, monospace `Consolas` / `JetBrains Mono`
- Strongest visual element: Crema 3-ring Coffee Bean Orbit, `HR-0412` tabular badge, and `iLD Studio` live card canvas with real templates (`TY_1.png`, `HP_1.png`)

## Share copy (draft)
Built iLD Together for iLD Coffee Vietnam's automated plant — live HR ticket tracking (`HR-0412`), grounded Crema AI safety Q&A (`ATLD-QD-01`), and the iLD Studio recognition card designer in one portal from workshop PCs to BYOD phones.

## Audio direction
- Role: upbeat warm background bed + tactile typing and UI click feedback
- Music: `happy-beats-business-moves-vol-10-by-ende-dot-app.mp3` (exact `60.00s`, `109.96 BPM`)
- Music treatment: start at `0s` at `0.36` volume, slight gentle dip during rapid typing/payoff, smooth fade-out from `56.0s` to `60.0s`
- Music cue guidance: preset cues read from `happy-beats-business-moves-vol-10-by-ende-dot-app.music-cues.json`; major scene cuts locked to strong cues `4.64s`, `13.64s`, `32.74s`, `51.83s`
- Audio-reactive treatment: subtle; gently breathe the Crema orbit glow and outro hero halo without equalizer bars
- SFX posture: moderate; low/medium HF-risk Kenney UI clicks (`click_002/003`), soft transitions (`impactSoft_medium_001`), card slide/place (`card-slide-1`, `card-place-1`), logo bell (`impactBell_heavy_000`), and randomized `keyboard/keypress-*.wav` on live typing
- Audio-coupled moments: `Ctrl+K` typing, Crema LOTO typing & citation expand, Crema guardrail switch, iLD Studio template switch + recipient/message typing + export bell
- Restraint rule: keep keyboard clicks soft (`0.22–0.28` volume) and skip high-HF-risk SFX on repeated ticks

## Storyboard

### Scene 1 — Hook & Plant Reality — 4.64s (`0.00s → 4.64s`)
Dark Espresso hero card inside vertical safe zone (`y: 260–1520`) with `ild.png` subtle backdrop and `iLD` wordmark: `"110 nhân sự nhà máy."` → `"Không email công ty."` → `"Một cổng nội bộ duy nhất."` + BYOD QR pill.
Sequential/interaction: 3 headline beats stagger in (`0.27s`, `1.37s`, `2.46s`).
Audio intent: crisp opening statement.
Audio-coupled idea: `impactSoft_medium_001` at `0.27s`, subtle `drop_001` on QR pill.
Transition mood: clean slide → Scene 2 at `4.64s`.

### Scene 2 — `Ctrl+K` & Inline HR Ticket — 9.00s (`4.64s → 13.64s`)
Live `iLD Together` mobile shell (`#EEF2F6`). Simulated cursor clicks search (`4.9s`) → `Ctrl+K` palette opens → types `"phiếu HR"` → opens inline HR ticket form → submits → **`HR-0412`** (`SLA 7 ngày`) tracking card settles.
Sequential/interaction: cursor click, live typing `"phiếu HR"`, inline submit, status stepper `Tạo phiếu → Tiếp nhận`.
Audio intent: responsive, practical workflow.
Audio-coupled idea: `click_003` on search, `keypress-*.wav` on typing, `drop_001` on `HR-0412` creation.
Transition mood: clean → Scene 3 at `13.64s`.

### Scene 3 — Crema AI Live Q&A & Guardrail — 19.10s (`13.64s → 32.74s`)
Full focus on **Crema AI** (`Trợ lý quy định HR & HSE`, `Đã duyệt` shield, 3-ring Coffee Bean Orbit).
- `14.2s–18.0s`: Cursor focuses input, types `"Quy trình LOTO khi bảo trì?"` char-by-char, clicks Send.
- `18.0s–19.2s`: Coffee bean orbit pulses with `"Đang tra cứu quy định…"`.
- `19.2s–26.0s`: Real verified answer streams in word-by-word: *"Trước khi bảo trì, cô lập mọi nguồn năng lượng, khóa và gắn thẻ theo quy trình LOTO..."* + citation pill **`ATLD-QD-01 · Điều 6.1 · Trang 12`**. Cursor clicks citation (`22.4s`) → expands verified clause card (`Trang 12 · Hiệu lực 2026–2027`).
- `26.2s–32.74s`: Second live test — types `"Lương tăng ca tính sao?"` → Crema responds with HR scope guardrail (`Nội dung liên quan hồ sơ cá nhân...`) and highlights **`Chuyển sang HR`** button.
Sequential/interaction: live typing, Send click, streaming answer, citation expand click, second query + guardrail action.
Audio intent: intelligent, trustworthy, crisp tactile feedback.
Audio-coupled idea: `keypress-*.wav` during both prompts, `click_002` on Send & citation expand, `switch_007` on HR guardrail button.
Transition mood: clean slide → Scene 4 at `32.74s`.

### Scene 4 — iLD Studio Live Card Designer — 19.09s (`32.74s → 51.83s`)
Full focus on **iLD Studio** (`#1F385C` topbar + `#FFD700` `iLD Studio` badge + `🎨 Canva Studio` / `⚡ Thiệp nhanh` mode bar + real template strip with `TY_1.png`, `HP_1.png`, `Kaizen Đổi Mới`).
- `33.3s–36.8s`: Cursor clicks `Kaizen Đổi Mới` template → card preview shifts from Espresso Gold to Navy Kaizen; real template preview `TY_1.png` shown in template tray.
- `36.8s–42.0s`: Cursor clicks Recipient field and types `"Hoàng Nhật Minh"` char-by-char — live card updates `"Vinh danh đồng đội: Hoàng Nhật Minh"` in sync!
- `42.0s–47.0s`: Cursor clicks Message box and types `"Cảm ơn sáng kiến lò hơi sinh khối!"` — live card quote updates char-by-char!
- `47.0s–51.83s`: Cursor clicks `Zero LTI · Kaizen` sticker badge onto the card (`card-place-1.ogg`) and clicks **`Gửi thiệp ghi nhận`** → toast `"Đã xuất thiệp PNG & gửi thành công!"` + public card feed preview.
Sequential/interaction: template click, live recipient & wish typing synced to card preview, sticker stamp, send button + confirmation toast.
Audio intent: warm, celebratory craftsmanship.
Audio-coupled idea: `card-slide-1` on template switch, `keypress-*.wav` on live card typing, `card-place-1` on sticker stamp, `impactBell_heavy_000` on send success.
Transition mood: clean → Scene 5 at `51.83s`.

### Scene 5 — Outro & Brand Payoff — 8.17s (`51.83s → 60.00s`)
Clean Espresso/Slate outro card: `iLD Together` SVG wordmark + 3 feature pills (`HR Ticket HR-####`, `Crema AI · ATLD-QD-01`, `iLD Studio`) + `"Từ máy tính phân xưởng đến BYOD 390px."` + music fades to 0.
Sequential/interaction: 3 pills settle cleanly, wordmark holds steady.
Audio intent: confident close, music fade-out `56.0s → 60.0s`.
Audio-coupled idea: `bong_001` at `52.0s`, smooth music fade.

**Music mood for this video:** upbeat
**Audio summary:** A continuous 60-second upbeat electronic bed (`vol-10`) drives beat-locked scene cuts while crisp keyboard ticks, UI clicks, and warm reveal bells reinforce every live typing and studio action.
