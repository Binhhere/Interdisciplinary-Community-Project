# Wadhah UX references: complete visual review

Reviewed the 72 local Wadhah Aloui clips on 19 December 2026. The decoder
read 139,576 of 139,576 frames (77m 33s), identifying 923 stable slide runs.
We visually read all 1,067 retained review images in source order, including
first/last frames and some repeated title or promo slides, and enlarged small
examples as needed. We did not listen to or transcribe the audio. Timestamps
identify representative frames rather than exact transition cut points.

## What to apply to iLD

| Area | Use in the portal | Reference and caveat |
| --- | --- | --- |
| Typography | Use the portal UI face for navigation, labels, metadata, body and buttons. Use size/weight/spacing to make the primary line lead; left-align running text. The existing Recognition serif is a local display treatment, not a second UI system. Use tabular figures where comparing counts. | #01 2:37, #11 0:04, #62 0:18, #64 0:03. These are readability examples, not mandates to change the typeface. |
| Spacing and grid | Tighten within a label/field or candidate fact group; leave more between groups and before the main action. Match rails and padding across rows; place the main action by the content it acts on. Reuse spacing tokens. | #01 1:55, #44 2:13, #50 1:30, #53 0:20, #64 0:04. Examples like 12/24/32 express relative spacing, not fixed values for all screens. |
| Tables and data | Align headers with their columns, keep the candidate or ticket as the row anchor, and align comparable numeric values. Preserve date, owner, and status where they matter. Use comparable chart scales; do not insert a decorative fill behind each fact. | #50 0:50 and 1:30; #53 0:20 and 0:32; #62 0:30. The examples demonstrate alignment and scanning; they are not a dedicated data-table specification. |
| Inputs and feedback | Permanent labels, useful search hints, nearby actionable errors, preserve draft values, choose the simplest control that fits option count and semantics. Give destructive actions a distinct label and use the existing keyboard/touch behavior. | #03 0:17/0:37, #44 1:45, #48 0:52, #50 0:40, #66 0:17. Keep native selects for moderate dynamic lists; don't force a wizard, brittle input mask, or a searchable menu just because it is shown. |
| Surfaces, shadow and shader | Use contrast and thin separators to describe layers; reserve warm material and illustration for Recognition / Crema identity. Avoid saturated fills competing with content and do not run an animated shader on working lists. | #09 0:13/0:16 are blur/light trend ideas; #30 demo color, #66 0:47 gradient, #68 0:16 soft shadow vs boundary; #72 tonal suggestions. None is evidence an effect makes a workflow better. |
| Phone and states | Show the title, status and count without making them fight for space; use a full hit target and a named action. Show pending or progress only for real states. Provide expected confirmation and a recovery action on errors. | #39 0:42/0:47, #63 0:38, #64 0:02, #67 0:27/0:32. Numbers for progress must be from actual state, not a timer. |

## Applied in this pass

- **Recognition:** replaced the tall, dark split hero with a quiet warm masthead.
  The serif title and Send action read as one cluster; the existing illustrated
  jar has a compact native progress bar and current count. On phones the
  masthead holds the single named Send action instead of overlaying a card.
  Dark mode uses a separate tonal palette. Cards, reactions, approvals, reports and exports
  retain their existing content and behavior.
- **Recruitment overview:** replaced the desktop gray-pill stack with text and
  quiet icons. Mobile uses a compact list with position title, status, applicant
  count and hiring count; search, status, department and pending approvals remain
  directly reachable. The single Post action is inline instead of covering the
  list. Stage counts now share one scale across jobs and filters. Missing due
  dates no longer display a made-up deadline.
- **Talent Pool:** kept the six-column grid and marked the candidate identity as
  the row heading. Header and cell rails stay aligned; the row heading does not
  introduce another filled column. No profile contents or controls changed.
- **News compose:** aligned the selection arrows to the trailing edge so they
  do not shift when a label changes length. Kept the native control and fallback.
- **Kept, not repainted:** existing SLA numeric alignment and explicit
  exceptions, hiring status badges, News field-local errors and stable tab
  controls, Crema's one short request gesture. These already match the useful
  guidance. No copying reference assets, platform plug-in installs, dashboard
  blur, forced wizard, gratuitous skeleton, or looping motion.

## Clip-by-clip visual evidence

The sections below group consecutive file numbers for navigation. A repeat or
a palette/resource gallery is a reference, not an independent validation.

### Wadhah UX/UI visual review — clips 01–24

**Scope:** Review of the local Wadhah sequence. Timestamps below are the retained representative images, not claimed exact transition instants. Each stated clip was inspected in playback order via contact sheet, with full-frame or focused crops where required. Repeated title/course promotions are accounted for as repeats, not as recommendations. The decoded-frame counts below provide file coverage, not a claim that a reviewer stared at each duplicate video frame.

**Current coverage:** 24/24 clips; 344 retained images visually reviewed. Complete. Source scan decoded 43,322/43,322 frames over 1444.07 s; 296 stable slide runs.

#### 01. 25 UI dos and don’ts (part 1)

- **Coverage:** 29 retained images visually inspected; 5761/5761 frames decoded; 27 stable runs; 192.033 s.
- **Timestamp evidence:**
  - 0/3.467 title; 10.467 contextual search placeholder; 17.467 match field to input type (OTP example); 24.467 button padding title and actionable per-requirement password feedback in the actual illustration; 31.467 skeleton for known content; 38.467 break long form into steps and show true progress; 45.467 lower saturation in dark UI; 52.467 search + scroll on long selectors; 59.467 visible input boxes; 66.467 relate outer/inner corner radius (24px/16px example); 73.467 formatting guidance for date and phone; 80.467 smoother related-color gradients; 87.467 action-named buttons (Submit/Cancel); 94.467 subhead/icon breaks; 101.467 vertical form alignment; 108.467 conventional danger color paired with Delete text/icon; 115.467 group-specific spacing (12/24/32 px illustration); 122.467 near-black/off-white neutrals; 129.467 avoid hiding useful item status in minimalism; 136.467 full-width form actions where useful; 143.467 softer palette; 150.467 inline summary with clear Read More; 157.467 readable coherent type family; 164.467 recognizable link styling; 171.467 avoid unnecessary choices; 178.467 icons plus labels; 187/192 repeated course ad. All 25 instructional states represented.
- **Transfer to iLD:** Best starting checklist for iLD: preserve instructive status, semantic role color/label/icon, predictable forms and comfortable controls; use tonal panel borders before gradients/shadows. Apply long-form stepper only when real task warrants it, and validate keyboard/native input instead of copying a sample OTP pattern or fixed px as a rule.

#### 02. Pure RGB colors vs. tinted alternatives

- **Coverage:** 12 retained images visually inspected; 900/900 frames decoded; 10 stable runs; 30.000 s.
- **Timestamp evidence:**
  - 00:00.000/01.467 title/color blocks; 04.467 eye-strain comparison with juxtaposed pure white, green, blue, red; 07.467 rationale (naturalness/harshness). 10.467 black alternatives (e.g. #0C0C0C, #0B1215, #100D08); 13.467 blue; 16.467 red; 19.467 green; 22.467 magenta; 25.467 white variants (e.g. #FFFFF4/#FFFAF0); 28.467/29.967 repeated course ad. 900/900 decoded.
- **Transfer to iLD:** Use iLD existing tinted neutrals/semantic tokens and test contrast in each theme; not a rule that black/white or high contrast are forbidden. Keep rich red inside urgent status, amber for caution, accessible blue for interaction. Compare color on actual table/chip surfaces.

#### 03. When not to use dropdowns

- **Coverage:** 11 retained images visually inspected; 1470/1470 frames decoded; 9 stable runs; 49.000 s.
- **Timestamp evidence:**
  - 00:00.000/02.467 title; 07.467 setup. 12.467 binary notification choice → toggle or checkbox; 17.467 fewer than five options → visible single-choice job-type radio group; 22.467 known birth year → type it; 27.467 numeric step goal → input or slider; 32.467 range price → editable endpoints/dual range control; 37.467 very long country list → keep selector but allow search/autocomplete; 44.467/48.967 course ad. 1,470/1,470 decoded.
- **Transfer to iLD:** Use visible short choices for fit-score or compact settings only when they fit and provide labels; keep native iLD department selects at moderate counts with dynamic options; search/combobox only when categories become numerous. Exact dates/counts need an editable field and useful error feedback; a range slider alone isn't exact.

#### 04. Futuristic color pairings

- **Coverage:** 10 retained images visually inspected; 1770/1770 frames decoded; 8 stable runs; 59.000 s.
- **Timestamp evidence:**
  - 00:00.000/03.467 title; 10.467 Deep Graphite #111827 + Mint Glow #34D399; 17.467 Stellar White #FFFFFC + Orbital Blue #0059FF; 24.467 Aurora Mint #00FF9D + Cosmic Indigo #202FF2; 31.467 Moss Velvet #385144 + Cloud Milk #F8F5F2; 38.467 Deep Black #111111 + Neon Green #22C55E; 45.467 Soft Ivory #FAF7F2 + Champagne Gold #C8A96A; 53.967/58.967 repeated course ad. 1,770/1,770 decoded.
- **Transfer to iLD:** Pair one restrained dark/light base with a purposeful contrasting color. Moss/cloud and ivory/gold are nearer iLD's brand; don't copy pale gold as small text on ivory or neon in operational views; independently test the exact token pairing's contrast.

#### 05. 10 UX/UI Laws

- **Coverage:** 14 retained images visually inspected; 1764/1764 frames decoded; 12 stable runs; 58.800 s.
- **Timestamp evidence:**
  - 00:00.000/01.967 title; 05.967 Hick (fewer meaningful options); 09.967 aesthetic-usability (font hierarchy/contrast and clearer CTA improve perceived usability, not proof of functional usability); 13.967 Fitts (larger, reachable Submit); 17.967 Jakob (familiar nav); 21.967 goal gradient (700/1000 + 70% real XP bar); 25.967 von Restorff (one contrasting sign-up card/button); 29.967 proximity (list items grouped); 33.967 peak-end (finished state with results action); 37.967 Miller (split form into groups); 41.967 similarity (like appearances cluster); 51.367/58.767 course ad. 1,764/1,764 decoded.
- **Transfer to iLD:** Use one primary workflow action, less chrome, stable grouping, and truthful completion with a next action. Show progress only for measured work (e.g. actual known milestones), never fake Crema percentages. Keep HR actions quiet even on completion; no confetti in operations.

#### 06. 5 UX/UI Laws (part 2)

- **Coverage:** 9 retained images visually inspected; 1804/1804 frames decoded; 7 stable runs; 60.133 s.
- **Timestamp evidence:**
  - 00:00/03.967 title; 11.967 aesthetic-usability before/after card; 19.967 goal gradient with actual 70% bar; 27.967 von Restorff with one distinctive CTA; 35.967 peak-end with actionable View Results vs Close; 43.967 similarity groups like-styled circles; 54.033/60.100 course ad. These are the corresponding five examples also used in clip 05.
- **Transfer to iLD:** Use a real result state and one CTA, reserve accent for one meaningful choice, and keep related badges/components consistent. Visual delight does not replace validation.

#### 07. 5 UX/UI Laws (part 1)

- **Coverage:** 9 retained images visually inspected; 634/634 frames decoded; 7 stable runs; 21.133 s.
- **Timestamp evidence:**
  - 00:00.000/01.467 title; 04.467 Hick's law illustrated by reducing radio experience brackets; 07.467 Fitts's law moves a wider Submit from high on screen to the form end; 10.467 Jakob's law conventional magnifier/bookmark/profile nav icons; 13.467 proximity regroups avatar/text rows; 16.467 Miller's law chunks a flat application form into groups; 19.533/21.100 course ad.
- **Transfer to iLD:** Preserve predictable mobile tabs and thumb-size actions. Group candidate identity, eligibility, attachment and actions, and use role-specific choices to reduce clutter. Treat laws as heuristics, not a reason to remove required options or hard-code a group-size magic number.

#### 08. 20 UI dos and don’ts (part 3)

- **Coverage:** 24 retained images visually inspected; 1686/1686 frames decoded; 22 stable runs; 56.200 s.
- **Timestamp evidence:**
  - 00:00/00.967 title; 02.967 remove unnecessary options; 04.967 retain useful status details instead of extreme minimalism; 06.967 short excerpt + Read More; 08.967 meaningful search placeholder; 10.967 pair icons and labels; 12.967 use input specific to data (OTP grouped visually); 14.967 consistent grid gaps; 16.967 proper button side padding (illustration also shows inline password criteria); 18.967 tone down saturation in dark mode; 20.967 add subheads/icons for scannability; 22.967 short nav labels; 24.967 skeleton over generic spinner for known layouts; 26.967 3–5 nav tabs heuristic; 28.967 split long form into steps with real progress; 30.967 range sliders where appropriate; 32.967 search/scroll a long selector; 34.967 ‘Other’ when valid; 36.967 avoid default pure palette; 38.967 end with an actionable outcome; 40.967 visibly style links; 49.067/56.167 course ad.
- **Transfer to iLD:** Most direct: consistent gaps, semantically meaningful role labels/status, contextual filter placeholders, compact but comfortable actions, honest offline/loading/error patterns, short portal labels, real related actions. Use one accessible OTP input even if segmented visually; keep labels separate from placeholders. Never hide valid roles just to enforce a magic count.

#### 09. 2027 UI trend predictions

- **Coverage:** 12 retained images visually inspected; 924/924 frames decoded; 10 stable runs; 30.800 s.
- **Timestamp evidence:**
  - 00:00/01.467 title; 04.467 bento; 07.467 detailed product illustrations; 10.467 modern minimalism; 13.467 progressive blur; 16.467 light rays over dark landing hero; 19.467 big bold typography; 22.467 3D soft realism (object/mascot); 25.467 neo-brutalism; 28.867/30.767 repeated course ad. These are examples/predictions, not measured behavior.
- **Transfer to iLD:** Operational iLD should prioritize legible text and meaningful grid hierarchy rather than decorative blur, shaders or ray effects. Reserve soft illustration for Crema identity/onboarding, limited brand/pitch work, and do not use neon bento examples to drive table colors.

#### 10. Premium color palettes (part 3)

- **Coverage:** 12 retained images visually inspected; 1258/1258 frames decoded; 10 stable runs; 41.933 s.
- **Timestamp evidence:**
  - 00:00/01.967 title; 05.967 nearly-white analytics with coral/yellow/violet/mint highlights; 09.967 photography-led phone with orange, rose, muted green, white and near-black; 13.967 health/dashboard cream, warm yellow and charcoal set; 17.967 bright lime/green with black finance surfaces; 21.967 mood app pastel green/orange/violet neutrals; 25.967 graphic mobile set violet/red/yellow/sage; 29.967 fitness neon-lime/gray/black/white; 33.967 event app vivid blue/lighter blue/near-black/lime/red; 38.933/41.900 ad. Zoom confirmed the central swatches do have very low-contrast white hex labels; palette roles are described from visible art rather than transcribing ambiguous digits.
- **Transfer to iLD:** Extract the design lesson, not the palette: assign surface/ink/interactive/status roles and constrain vivid highlights. The warm health dashboard is the closest inspiration for neutral iLD chrome; neon finance and event styling fit campaign moments, not routine task tables.

#### 11. 20 UI dos and don’ts (part 2)

- **Coverage:** 24 retained images visually inspected; 900/900 frames decoded; 22 stable runs; 30.000 s.
- **Timestamp evidence:**
  - 00:00/00.467 title; 01.467 contextual search placeholders; 02.467 smoother gradients with closer ends; 03.467 generous button side padding; 04.467 left-align long text; 05.467 match input appearance to requested data (OTP); 06.467 second side-padding title, but example demonstrates inline password-criteria feedback; 07.467 clearer primary/secondary hierarchy; 08.467 known-layout skeleton; 09.467 multi-step long forms and progress; 10.467 boxed inputs instead of ambiguous underlines; 11.467 filterable selector with typing + scroll; 12.467 smaller nested radius (24px shell / 16px inset illustration); 13.467 highlight only the important action; 14.467 radios vs checkboxes; 15.467 date/phone formatting hints; 16.467 action verbs Submit/Cancel rather than Yes/No; 17.467 familiar icons; 18.467 actual progress; 19.467 proximity 12px inside label group, 24px between groups, 32px before action in example; 20.467 vertical form labels/rhythm (title has a typo); 25.467/29.967 course ad.
- **Transfer to iLD:** High priority for iLD forms: visible labels above inputs, inline validation, consistent interior/exterior gaps, strong action text, keyboard-safe input modes without brittle masks, and boxed focus indicators. Only use restrained gradients on identity surfaces, not table/data backgrounds. Treat the 4-line, radius, and spacing numbers as illustrative, not mandates.

#### 12. 20 UI dos and don’ts (part 1)

- **Coverage:** 24 retained images visually inspected; 1800/1800 frames decoded; 22 stable runs; 60.000 s.
- **Timestamp evidence:**
  - 0/0.967 title; 2.967 search hint; 4.967 natural button language versus stiff confirmation; 6.967 semantically red Delete; 8.967 spacing headline with helpful inline password requirements in example; 10.967 field matches data (verification code); 12.967 near-black/off-white; 14.967 restrained dark-mode saturation; 16.967 skeleton; 18.967 long form split/real progress; 20.967 searchable/scrollable long selector; 22.967 expose 2–3 choices; 24.967 allow skip for optional onboarding; 26.967 relationship between inset radii; 28.967 radio vs checkbox; 30.967 date/phone format guidance; 32.967 action-labeled confirmation; 34.967 only one primary button; 36.967 action/benefit-based copy (marketing subscribe example); 38.967 group-specific spacing; 40.967 prominent earnings value and comparison; 50.967/59.967 course ad.
- **Transfer to iLD:** Keep functional names and one primary action, make dangerous actions visibly distinct without color alone, give exact input examples, and reduce unnecessary clicks. Don't import marketing CTA language into HR actions or make mandatory verification skippable.

#### 13. 8 quick tips for clean UX/UI

- **Coverage:** 12 retained images visually inspected; 3220/3220 frames decoded; 10 stable runs; 107.333 s.
- **Timestamp evidence:**
  - 0/4.967 title; 14.967 consistent Restly login controls (quiet third-party buttons in valid hierarchy); 24.967 reduce interaction cost by eliminating redundant response choices in sleep form; 34.967 one question per appropriate step reduces cognitive load; 44.967 less text and reduced repetition in accordion/paragraph examples; 54.967 spacing is annotated at multiple scales in a media screen (zoom: 32px title→tabs, 24px tabs→section, 12px section→cards, 4px cover→label; 16px between some adjacent groups); 64.967 60–30–10 color proportions; 74.967 a real filled Get Started action beats understated text in onboarding; 84.967 container groups related filters, nested cover/label, and content blocks; 98.633/107.300 course ad.
- **Transfer to iLD:** Configure one repeatable scale for iLD gutters/field groups/table padding and use consistent hierarchy for ‘send/review/back’; preserve necessary operational evidence when shortening. 60/30/10 is a heuristic about dominant/secondary/accent roles, not a pixel quota or accessible brightness model.

#### 14. Premium color palettes (part 2)

- **Coverage:** 12 retained images visually inspected; 5455/5455 frames decoded; 10 stable runs; 181.833 s.
- **Timestamp evidence:**
  - 0/8.967 title; 26.967 multicolor card suite neutrals/violet/coral/yellow/sage; 44.967 dark music/product screens with coral and dusty blue; 62.967 black AI team-management screen with vivid lime/aqua/orange; 80.967 pastel mood suite with light green/orange/purple; 98.967 contracts SaaS in soft light/dark green (zoom confirmed #FFFFFF, #F6F6F4, dark teal #004839, chartreuse #E5FB6E, #111111); 116.967 Instacart green hierarchy + warm orange/yellow; 134.967 workout neon-lime accented neutrals; 152.967 event-app deep blue/sky/black/lime/red; 171.900/181.800 promo.
- **Transfer to iLD:** Contracts example is useful to see separation of shell/brand/accent; existing iLD espresso warm base is closer than neon. Tiny swatch text is visually low contrast on several slides. Carry roles and hierarchy, not palette codes copied blindly.

#### 15. 10 UI Ideas to Steal (part 4)

- **Coverage:** 14 retained images visually inspected; 601/601 frames decoded; 12 stable runs; 20.033 s.
- **Timestamp evidence:**
  - 00:00/00.467 title with mobile examples; 01.467 dark mode contrast/depth/subtle atmospheric sleep display; 02.467 travel status at a glance; 03.467 sleep score chart makes progress visible; 04.467 clear empty upload area and actual progress; 05.467 personalized profile with meaningful controls; 06.467 compact wallet data; 07.467 contextual/interactive data card with explicit total; 08.467 condensed balance/transactions/actions from one overview; 09.467 surface the most relevant tasks first; 10.467 organize shopping categories/items without clutter; 15.500/20.000 promo.
- **Transfer to iLD:** Transfer context and hierarchy, not luxury effects: Overview should show the next actionable queue and clear totals, empty actions carry a meaningful next step, dense HR cards remain scannable. Keep contrast when using dark raised surfaces; decorative illustrations limited to Crema/recognition. No fake progression graphics.

#### 16. UI dos and don’ts (part 9)

- **Coverage:** 12 retained images visually inspected; 1800/1800 frames decoded; 10 stable runs; 60.000 s.
- **Timestamp evidence:**
  - 0/2.967 title; 8.967 semantic red on clearly labeled Delete rather than normal CTA hue; 14.967 split long forms with genuine milestones; 20.967 type/search and scroll long lists; 26.967 format guidance for date and phone; 32.967 concrete action labels; 38.967 proximity label/field, field groups, submit (example 12/24/32px); 44.967 don't hide item/progress details in minimal design; 50.967 short navigation labels; 56.967/59.967 repeated promo.
- **Transfer to iLD:** Improve readability via named buttons and intentional grouping. Preserve recruiting and review states/rules; don't collapse them for aesthetics. Prefer locale-aware dates, support paste, and avoid exact masks when external numbers/formats vary.

#### 17. UI dos and don’ts (part 8)

- **Coverage:** 12 retained images visually inspected; 847/847 frames decoded; 10 stable runs; 28.233 s.
- **Timestamp evidence:**
  - 0/0.967 title; 2.967 contextual search placeholder; 4.967 match field to data (OTP); 6.967 spacing headline plus inline validation illustration; 8.967 less saturated dark CTA; 10.967 skeleton for known async layout; 12.967 radios/checklist; 14.967 main earnings metric gets weight/contrast while secondary remains present; 16.967 vertically align labels and inputs; 23.100/28.200 ad.
- **Transfer to iLD:** Use shallow, consistent forms and an unambiguous primary KPI. Skeletons are for genuine wait with predictable shape; iLD shouldn't replace actual error or empty states with shimmer.

#### 18. UI dos and don’ts (part 7)

- **Coverage:** 12 retained images visually inspected; 1600/1600 frames decoded; 10 stable runs; 53.333 s.
- **Timestamp evidence:**
  - 0/2.467 title; 7.467 trim unneeded response options; 12.467 excerpt plus Read More; 17.467 icon+label adds context; 22.467 consistent grid gaps; 27.467 break paragraphs into scannable groups with short labels; 32.467 concise nav labels; 37.467 three-to-five primary tabs suggested; 42.467 dual handle filter range; 49.133/53.300 course ad.
- **Transfer to iLD:** Maintain reusable gutters and section headings. Use compact card summaries for news, unambiguous named controls for review work; avoid hiding HR Pending in horizontal overflow. Range input only for a genuine continuous range, not categorical status or score.

#### 19. 10 UI ideas (part 3)

- **Coverage:** 14 retained images visually inspected; 406/406 frames decoded; 12 stable runs; 13.533 s.
- **Timestamp evidence:**
  - 0/0.467 title; 1.467 visualize numbers with line + headline values; 2.467 weather at a glance with graded atmospheric hero; 3.467 dark mode contrast/depth; 4.467 immersive media/editor imagery; 5.467 flight progress at a glance; 6.467 discovery through profile/actions; 7.467 health condensed metrics + segmented goal; 8.467 focused product photo and purchase detail; 9.467 activity trend with main counts; 10.467 sleep chart and meaningful progress; 12.233/13.500 ad.
- **Transfer to iLD:** Use actual counts/metrics and clearly labeled context together in Overview; arrange operational detail and product/event imagery differently. Do not carry atmospheric contrast risks or layered cinema into tables.

#### 20. 10 UI design terms, part 3

- **Coverage:** 14 retained images visually inspected; 1800/1800 frames decoded; 12 stable runs; 60.000 s.
- **Timestamp evidence:**
  - 07.467 accordion: an expanded FAQ reveals body content; other rows stay collapsed.
  - 12.467 skeleton screen: grey placeholders resemble the layout that is loading.
  - 17.467 progress bars: examples show measured storage, completed steps and progress.
  - 22.467 slider: track/handle for dimensions such as brightness or volume.
  - 27.467 toggles for two-state settings; 32.467 radio buttons for mutually exclusive choices.
  - 37.467 empty states suggest a next action (search again or upload); 42.467 a floating quick-action button; 47.467 cards group related information.
  - 52.467 repeats the same empty-state slide as #10; this is nine distinct terms, not ten. 57.467/59.967 repeat the author’s promo.
- **Transfer to iLD:** Differentiate loading, measured progress and empty results. Use a brief stable skeleton only if real list loading would otherwise cause a jump; an unknown Crema wait should never assert completion percentage. Match the empty-state action to the reason and use current permissions.

#### 21. UX/UI dos and don’ts, part 6

- **Coverage:** 12 retained images visually inspected; 1800/1800 frames decoded; 10 stable runs; 60.000 s.
- **Timestamp evidence:**
  - 08.967 shows a shorter radio list with ‘Other’; 14.967 improves the last step using a descriptive ‘View Results’ action rather than an unexplained ‘Close’.
  - 20.967 pairs menu icons with their names; 26.967 makes ‘Read More’ recognizable as a link.
  - 32.967 demonstrates distinct, persistent field labels and illustrative placeholders; 38.967 uses a single readable typeface with a differentiated hierarchy.
  - 44.967 shows full-width primary and secondary buttons in a narrow card (not a desktop-wide rule).
  - 50.967 avoids over-minimal rows: episode numbers and verbal downloading states/percentages make otherwise ambiguous illustrations comprehensible. 56.967/59.967 repeat the promo.
- **Transfer to iLD:** Use one Vietnamese-capable font for operational screens, then class table headers/body/metadata by weight and size. A terminal recruitment record needs readable final state and saved score (or explicit lack of score), not an empty disabled editor. Only add ‘Other’ where taxonomy and downstream users can handle it.

#### 22. 10 UI ideas, part 2

- **Coverage:** 14 retained images visually inspected; 1800/1800 frames decoded; 12 stable runs; 60.000 s.
- **Timestamp evidence:**
  - 07.467 sleep score/trace demonstrates progress; 12.467 health overview combines daily metrics on a layered/gradient surface; 17.467 shop organizes items under visible category controls.
  - 22.467 activity trend draws one line and gives two concrete secondary values; 27.467 finance keeps the key balance and related actions together.
  - 32.467 social profile uses grouped achievements; 37.467 health home starts with common actions and a way to see more.
  - 42.467 product detail puts the product photograph first; 47.467 workspace illustrates no search results and echoes the query; 52.467 finance dashboard summarizes balance/activity with a soft gradient. 57.467/59.967 repeat the promo.
- **Transfer to iLD:** Give Overview a small number of trustworthy counts, linked to the same filters that produced them. Keep photos as the focal point for News only; avoid transferring decorative health/finance gradients to Recruitment, SLA or tickets.

#### 23. UX/UI dos and don’ts, part 5

- **Coverage:** 12 retained images visually inspected; 1584/1584 frames decoded; 10 stable runs; 52.800 s.
- **Timestamp evidence:**
  - 07.467 compares uniform 12 px gaps with 12 px label/field, 24 px between fields and 32 px before Submit. These numbers explain proximity, not universal tokens.
  - 12.467 contrasts multiple tiny time/date controls with a touch-oriented clock setting; 17.467 limits palette; 22.467 uses familiar Home/Search/Save/Profile symbols.
  - 27.467 physically groups related items; 32.467 places labels above fields on a common vertical axis; 37.467 adds a lower dark overlay to make white text legible over a beach photo.
  - 42.467 merges redundant first/last fields into ‘Full Name’ where possible. 48.867/52.767 repeat the promotion.
- **Transfer to iLD:** In mobile recruitment submissions, keep compact label+field pairs, wider gaps before the next field/action, and useful labels at narrow widths. Maintain stable semantic colors for workflow, not multiple arbitrary accents. Use a tested overlay only if News copy must sit on an image; outside the image is simpler.

#### 24. 10 UI design terms, part 2

- **Coverage:** 14 retained images visually inspected; 1738/1738 frames decoded; 12 stable runs; 57.933 s.
- **Timestamp evidence:**
  - 05.967 toast confirms or gives feedback without blocking work; 09.967 skeleton previews layout during loading; 13.967 pagination examples include discrete pages and an item-range indicator.
  - 17.967 slider adjusts a continuous value; 21.967 navbar connects major sections; 25.967 radio offers one choice; 29.967 empty state guides the next step.
  - 33.967 floating action button provides a shortcut to a primary action; 37.967 modals/popups interrupt with a specific decision or input; 41.967 widgets are small standalone information/control modules. 50.933/57.900 show the same promotional end card.
- **Transfer to iLD:** Use a lightweight saved confirmation after an actual change, but leave field validation in context. In a truly long Candidate Pool, consider pagination with range and preserved filters; do not paginate a demo list just for decoration. Prefer one obvious Submit CV rather than adding a duplicate floating primary button.

#### Guidance across these 24

- Apply to the core product when the example improves legibility, input choice, form grouping, or keyboard/touch scanning. Test with Vietnamese copy at the four supported sizes in both themes.
- Keep decoration behind content and limited to rare identity/moments; use restrained elevation and simple color tokens. No need to add animated shaders, arbitrary new colors, or gradients to routine analytics, tables or notification surfaces.
- Suggested order for iLD: table hierarchy and stable action columns; News toolbar that does not jump in another state; right-sized form control and persistent labels; then empty/terminal/error states and reduced-motion polish.
- Treat reference mockups as illustrative, not validation: minute color samples, emulated ratings, sizing numbers and static trend predictions do not establish product or accessibility requirements.

### Wadhah Aloui: individual UX reference review, videos 25–48

Coverage: 24/24 source videos, 1,919.47 seconds (31m59.5s). Shared decoder read 57,584/57,584 source frames, grouped into 270 stable runs and retained 318 full-pass representatives including boundaries/repeats. I visually reconciled all 318 retained images across 25–48 and checked extra quick dedupe representatives where slide text changed. Times below are representative frames, not precise cuts. Promotional sections inventoried, not recommended; clips are references rather than proof of measurable outcomes.

#### iLD application priorities

1. **Operational hierarchy and spacing:** #25, #36, #44, #45. Single primary action, highlight true exceptions, whitespace encodes relatedness. Thin repeated rows, not grids of heavy cards. History groups share dates but keeps each real event, and a naturally placed next action.
2. **Forms and truthful system feedback:** #29, #36, #39, #40, #44, #48. Expose a few common choices; search a genuinely long controlled list. Use persistent labels, meaningful copy at failed fields, sensible button states, keyboard reach, no forced steps or fake progress; HTML defaults are not the problem by themselves.
3. **Phone readability plus tonal consistency:** #26, #32, #37, #38, #46, #47. Shared surface/status roles; full tab touch box, clear active shape, familiar consistent icon weights, long lines left aligned. Validate contrast and wrapping after VI/EN and light/dark changes. No outside palette copied.
4. **Optional only:** #28/30 idea for intentional soft gradients on a hero or Crema; no dedicated shader/depth or true data-table tutorial in these 24 clips. Cards/charts are not tables. #33/41/43 are career/pitch, #35/42 tool/reference lists, and #47 duplicates #32, so none justify work for their own sake.

#### 25
Do/Don’t part 4. Cover 0s; 4.2s differentiate one recommended plan/action from identical CTAs; 8.4s selected toggle chips make a compact categorical list (use for short facets, not mandatory checkbox semantics); 12.6s trim obvious navigation verbs such as Open/See; 16.8s Submit/Cancel carry consequence unlike Yes/No; 21.0s elevate the actual KPI rather than its label; 25.2s one primary action and secondary cancel; 29.4s describe user outcome rather than generic command; 33.6s measurable progress/milestones; 37.8s onward ebook marketing. Apply CTA hierarchy/names to SLA/queue/News, progress only when meaningful, keep explicit risk verbs.

#### 26
Premium Color Palettes part 1, eight examples not rules: 14.7s Praktika education dark neutrals with yellow/lavender/coral; 29.4s travel sky blue plus orange; 42.0s scenic mobile burnt orange/dusty red/sage; 56.7s Event Jam chromatic blue plus lime/pink; 71.4s Stockify nearly black with acid yellow and green; 84.0s colorful operational widgets on mostly charcoal; 98.7s Crexto warm off-white, black/charcoal, soft yellow; 113.4s white finance dashboard with data-series accent colors; 126s onward ebook promo. iLD: 98.7s most appropriate mood-board reference (warm neutral surface, ink, ochre accent), borrow role allocation rather than hex; 71.4/113.4 useful for isolating data accents, no multicolor chassis.

#### 27
Do/Don’t part 3. 14.7s optional Skip on onboarding; 27.3s inner 16px radius versus outer 24px (equal nested radii look uneven when inset); 39.9s hierarchy via size/weight plus weaker secondary CTA; 52.5s toned near-whites/blacks and subdued hue variants; 65.1s input masks for date/phone; 79.8s box outline and persistent labels instead of underline-only; 92.4s radio for single, checkbox for multiple; 105.0s primary action within thumb reach instead of top small button; 117.6s onward promo. iLD: nested radii token pair for News thumbnails / Crema overlay; formatted phone/reference inputs must preserve paste and locale; account for dark contrast and mobile 44px.

#### 28
10 UI Ideas part 1. 6.3s empty/drop state with next action, progress, cancel; 10.5s small chart with a labeled value; 16.8s dark sleep dashboard using depth/soft gradient; 21s weather priorities; 25.2s layered immersive media editor; 31.5s progress readable at a glance (journey arc/stage); 35.7s avatar/relevant actions in profile; 42s whitespace around 2FA step; 46.2s compact wallet data views; 50.4s interactive asset card with number, delta and breakdown; 56.7s onward promo. Number badges on source are out of order (1,2,4,3,6,5,7,8,9,10). iLD: reuse progress and next action for upload/news and empty filters, honest data labels on SLA; immersive layer/background reserved for a one-off pitch or Crema—not routine tables.

#### 29
Do/Don’t part 2. 4.2s labels vertically above fields instead of left label column; 8.4s tone down saturated accents in dark mode; 12.6s left-align multiline paragraphs; 16.8s skeleton matching expected layout instead of lone spinner; 21s split genuinely long forms into steps with progress; 25.2s allow typing and scrolling long selects; 29.4s show all 2–3 choices (radio); 33.6s prefer legible UI typeface over decorative choices; 37.8s onward promo. iLD: native date/format, searchable long categories only when their count warrants, radio/tabs for brief conceptual choices, settled skeleton sizes and reduced motion.

#### 30
Do/Don’t part 1. 4.2s search placeholder states searchable fields rather than Search-only; 8.4s destructive action gets semantic warning red and text; 12.6s natural action copy; 16.8s smooth analogous-color gradient vs red-to-blue clash; 21s softer whites/dark neutral; 25.2s match field affordance to data (segmented verification code, not prescribed for user IDs); 29.4s button side padding; 33.6s repeats the heading but picture now shows inline password rules and per-rule feedback instead of generic Error Found; 37.8s onward promo. iLD: keep destructive actions unmistakable, button width fit both locales, explicit lines beside invalid fields, palette tokens with tested contrast.

#### 31
UI Terms part 1. 4.2s widgets; 8.4s accordion; 12.6s sidebar; 16.8s numeric/task/step progress bars; 21s cards; 25.2s binary toggles; 29.4s text-field states; 33.6s modal/popups; 37.8s dropdown; 42s breadcrumb; 44.1s onward ebook. Mostly taxonomy. iLD use accordion for News optional details, breadcrumbs/Back for category management, stable progress labels for real operations; no new demos/modals just for terminology.

#### 32
Left alignment mini-lesson. 10.5s center appears clean at first glance; 18.9s left-aligned lines share entry point; 27.3s drawn outline on ragged centered line starts; 37.8s stable left baseline; 46.2s arrows highlight different start positions; 54.6s short headlines still may center; 63s suggested ≥4 lines left aligned, ≤3 either; 73.5s readability over visual symmetry; 81.9s onward promo. Useful for ticket descriptions, News body and errors, not blanket override for tiny KPIs or Word formatting.

#### 33
UX career 2026. Slides at 6.3s remote work, 10.5s portfolio over degree, 16.8s compensation claim, 21s freelancing, 25.2s demand claim, 31.5s AI as support, 35.7s many responsibilities, 42s business outcomes, 46.2s encouragement, 50.4s onward promo. No actionable product UI; skip salary/demand claims entirely, at most adopt pitch framing around user/business outcome and portfolio proof, not merely prettier screens.

#### 34
Premium Color Palettes part 3. 6.3s travel/editorial olive-lime variation on forest/sage; 12.6s Instacart dark leaf greens plus orange/yellow accent; 18.9s Story Flow strong orange-purple opposite; 25.2s near-black AI ops with lime/cyan/orange data accents; 31.5s Event Jam (same blue sample as 26); 37.8s Stockify (same acid-lime sample as 26); 42s mobile maps black/lime/mid-neutral; 48.3s flight/hotel blue-orange (26 repeat); 54.6s onward promo. Only functional color roles transfer to iLD; torch green/bright tinted full screens would collide with status meanings; muted variants and neutral board are better.

#### 35
UX resources list: 6.3s Lovable (working prototype); 10.5s Mobbin (real flows); 16.8s Uizard (sketch to UI); 21s Made in Figma (kits); 25.2s LottieFiles (animation); 31.5s FlowMapp (flow diagrams); 35.7s Happy Hues (palettes in context); 42s ZeroHeight (living design system); 46.2s Coolors (palette); 50.4s Balsamiq (wireframes); 56.7s onward promo. Don't adopt new tooling or anonymous motion assets mid-project. Useful as names for a narrow future reference request; existing in-repo flow/docs can serve the same purpose.

#### 36
20 Do/Don’t compilation. 4.2s persistent label and example placeholder; 8.4s date/phone masks; 12.6s content skeleton; 14.7s KPI hierarchy; 18.9s input affordance by data type; 23.1s typed search + scroll; 25.2/29.4s one primary treatment + specific action words; 33.6s expose 2–3 choices; 35.7s lower saturation in dark; 39.9s mismatched vs inset 24/16px radii; 44.1s bounded field; 46.2s chips; 50.4s 12px within label/input pair, 24px between groups; 54.6s thumb-reachable primary; 56.7s useful search hint; 60.9s range slider for approximate values; 65.1s regular grid gutters; 67.2s Read more for noncritical long text; 71.4s same interaction styling across groups; 75.6s onward promo. iLD real-use strongest 50.4 and 65.1; don't use slider for exact SLA threshold or chips where checkbox meaning is needed.

#### 37
Pure colors dark-background version. 2.5s adjacent white/neon green/blue/red demo; 3.5s near-blacks including #100D08 warm and #0B1215 cool; 4.5s alternative blues; 5.5s alternative reds; 6.5s olive and green variants; 7.5s purples and magentas; 8.5s warm near-whites (#F5F5DC/#FFFFF0/#FFFAF0/#FAEBD7); 9.5s conclusion, 14.7s promo. Prefer contrast-verified neutrals; do not import palette hexes, reduce text contrast or alter the established semantic color roles.

#### 38
Mobile NavBars. 2.1s anatomy: bar/icon/label/active/inactive/home indicator; 4.2s example four equal segments, 56dp bar area, 24dp icon, 12dp label, not mandatory; 6.3s consistent spacing; 8.4s 3–5 tabs; 10.5s entire tab hit area; 13.0s active shape fill; 15.0s familiar icons, not arbitrary substitutes; 16.8s short labels; 18.9s consistent outline family except selected; 21s neutral inactive colors; 23.1s onward promo. iLD five existing routes fine; check active state independent of color, full tab target and phone safe area, avoid adding destinations.

#### 39
UX writing Do/Don’t. 7.5s use repair guidance rather than blame; 12.5s concise login CTA; 17.5s digits for scan-friendly counts; 22.5s active voice; 27.5s avoid double negatives (clip example actually changes the promise, don't copy it literally); 32.5s name the CTA consequence; 37.5s translate jargon to sign-in instructions; 42.5s report uploading status; 47.5s specific failed-save message with recovery; 55.0s promo. iLD: put success/loading/failure feedback next to the triggered action, keep failed data in place, only blame connectivity if confirmed, do not add a second decorative toast when persistent inline status suffices.

#### 40
Button guide. 6.3s padding/border/background/radius/icon/label anatomy; 10.5s primary secondary tertiary; 16.8s default/hover/loading/pressed/disabled (iLD additionally focus-visible); 21s radius as tone continuum, not shape dogma; 25.2s spacing; 31.5s one primary; 35.7s clear consequence; 42s consistent buttons in same group; 46.2s reach and tap; 50.4s onward promo. iLD standardized existing CTA states, aligned mobile footer, avoid shifting button width during loading.

#### 41
2026 UX study roadmap. 6.3s understand UX vs UI; 10.5s design process plus color/type/spacing/hierarchy/layout; 16.8s Figma basics; 21s practice rebuilding; 25.2s user research, flows, personas, IA, testing; 31.5s visual consistency, a11y, design systems, writing and micro-animation; 35.7s 3–5 strong portfolio cases; 42s networking; 46.2s application skills; 50.4s apply; 56.7s no final level; 60.9s onward promo. Not an implementation brief. Strong iLD exercise: one screenshot comparison plus measured task completion rather than another repaint.

#### 42
Inspiration directory. 14.7s Behance; 29.4s Mobbin; 42s Awwwards; 56.7s Pageflows; 71.4s Refero; 84s Landingfolio; 98.7s SaaS Landing Page; 113.4s Land-Book; 126s Godly; 140.7s UXArchive; 155.4s onward promo. If blocked, Mobbin/Pageflows for workflow patterns rather than graphic gallery hunting; no direct product change. Do not verify or buy tools without request.

#### 43
Generic vs hireable portfolio. 30s show problem/process/outcome instead of final screens only; 50s explain decisions; 70s why a feature exists; 90s explain flow/layout decisions instead of colors/type/mockups alone; 110s describe users’ goals/friction rather than feature inventory; 130s give constraints and trade-offs; 150s report impact/results rather than list tools; 170s fewer stronger cases; 192s promo. iLD pitch reference, not feature work. Show a before/after example and state what the exercise actually verified; don't invent outcomes.

#### 44
Form Design Mistakes. 21s heading says horizontal, but preferred diagram shows labels stacked above aligned input starts; 35s avoid extra fields (merge name fields only when product semantics permit); 49s persistent label and useful sample, not repeated generic placeholder; 63s affordance suited to code entry; 77s format hints/masks; 91s split long forms with honest progress; 105s localize and explain error cause near field; 119s bounded inputs; 133s proximity illustrated as 12px label–input, 24px field group, 32px before CTA; 149s promo. iLD: transfer relative spacing into News/CV/ticket forms; avoid forcing steps or rigid locale masks.

#### 45
Ten UX laws. 6.3s Hick group needless choices; 10.5s Fitts large reachable targets; 16.8s Jakob familiar icons; 21s proximity; 25.2s Miller chunk fields without enforcing numeric folklore; 31.5s aesthetic-usability describes perceived ease, not measured usability; 35.7s goal-gradient with honest progress; 42s Von Restorff distinguish one key action; 46.2s peak-end confirmation and next action; 50.4s similarity groups equal meanings; 56.7s onward promo. Direct tie to user’s screenshot references; priority on proximity (queue history and form labels), semantics of color/CTA separation, and known next steps.

#### 46
Icon mistakes. 6.3s simple home glyph vs illustrated house; 12.6s consistent optical weight/proportions; 18.9s coherent active vs inactive styles; 25.2s ambiguous glyph quiz; 31.5s old floppy/funnel vs bookmark/sliders, but meaning and familiar cohorts matter more than date; 37.8s example prefers simple front-view speaker over rendered object despite odd slide heading; 42s scalable silhouettes; 48.3s onward promo. iLD use matching SVG/icon sizes, text for unusual actions, preserve universal semantic distinction (bookmark is not Save changes).

#### 47
Dark-theme remake of #32, not another rule. 6.3s center looks good initially; 12.6s repeated left starting edge; 18.9s ragged start; 25.2s left reading flow; 31.5s arrows on changing next-line position; 37.8s center short headlines only when helpful; 42s >3 lines heuristic; 48.3s beauty/readability; 54.6s onward promo. Keep UI multiline left, use center sparingly; duplicate evidence supports no new task.

#### 48
When NOT to use dropdowns. 10.5s choice friction intro; 17.5s toggle for immediately applied settings or checkbox in a form when truly binary; 24.5s expose <5 common choices when space allows (radio vs dropdown); 31.5s type known value; 38.5s numeric control/slider for approximate target; 45.5s explicit fields or slider for ranges; 52.5s keep the list for long controlled vocabularies, add search/autocomplete/suggestions; 60.1s promo. iLD: keep News workflow statuses visible, retain controlled department/category choice and add search only when genuinely long; don't replace keyboard/native affordances purely for aesthetic reasons.

### Wadhah UX reference review — clips 49–60

Coverage: the shared decoder manifests report 25,415/25,415 frames decoded across 12 clips, yielding 226 retained stable runs and 250 review images including duplicate opening/end frames. I visually reviewed the retained slide representatives in order and spot-checked the direct-source pre-pass. This does not claim manual viewing of all 25,415 individual frames.

Scope: local numbered MP4s in the provided Wadhah folder only. Timestamps are approximate times of directly visible reference frames, not claims about narration. No audio transcribed, no external links visited, no app/repository edits. I separated explanatory slides, repeated captions, and promotional end cards. A design example is an idea to test, not proof that it will improve iLD.

#### 49 — UX tool directory (~56.5 s)
- 00:00.5 divider; 00:03.5 inspiration/gallery (Behance, Mobbin, Dribbble, Page Flows); 00:06.5 colors (Coolors, Color Hunt, WebAIM); 00:09.5 icon sources; 00:12.5 photos & illustrations; 00:15.5 mockups; 00:18.5 fonts; 00:21.5 wireframing; 00:24.5 user research; 00:27.5 user testing; 00:30.5 competitive analysis; 00:33.5 UX learning; 00:36.5 design-to-code; 00:39.5 collaboration; 00:42.5 ebook card.
- **Keep:** treat the tools as a directory, not evidence. For iLD, retain an explicit contrast QA checkpoint and use genuine, task-based feedback when pilot access exists. A repeated two-column tile layout demonstrates alignment, but does not fit the density of candidate tables or SLA rows.
- **Skip:** switching design/code processes, icon/font packs, adopting tools, or claiming test evidence based on a vendor list.

#### 50 — UX/UI dos and don’ts, long compilation (~181 s)
- Visible sequence (five-second slides): 00:00.5 opener; 00:05.5 radio/checkbox choice; 00:10.5 nested corner radii; 00:15.5 code input type; 00:20.5 expose short choices; 00:25.5 softer black/white; 00:30.5 split long forms with genuine progress; 00:35.5 skeleton; 00:40.5 where/why field error; 00:45.5 searchable scope hint; 00:50.5 avoid stripping useful metadata; 00:55.5 vertical alignment; 01:00.5 long search+scroll list; 01:05.5 formatting hints; 01:10.5 information hierarchy; 01:15.5 visible field outlines; 01:20.5 restrained dark saturation; 01:25.5 one readable font; 01:30.5 consistent grid gaps; 01:35.5 read-more; 01:40.5 remove unnecessary choices; 01:45.5 one primary action; 01:50.5 group related elements; 01:55.5 smooth gradient; 02:00.5 familiar icons; 02:05.5 distinguish delete as destructive; 02:10.5 human language; 02:15.5 progress/milestones; 02:20.5 numeric range slider; 02:25.5 align long copy left; 02:30.5 consistent style; 02:35.5 promotion.
- **Keep:** 00:40.5 + 01:15.5 for explicit field-local issue + visible label/outline; 00:50.5 + 01:10.5 for SLA showing ticket codes, deadlines, and the strongest exception, not color-only dots; 01:30.5 + 01:50.5 for stable column guides and date-grouped history; 01:45.5 + 02:05.5 for a main CTA plus distinct, named destructive/secondary action.
- **Conditional:** use steps only if there are distinct workflow milestones and back/edit preserves data. Sliders only for exploratory ranges, not HR rubric scores or exact values. Use restrained surfaces, not gradient panels, no invisible or icon-only controls.

#### 51 — UX/UI dos and don’ts, part 4 (~49 s)
- Visible sequence: 00:00.5 opener; 00:02.5 primary information; 00:04.5 clear action labels; 00:06.5 retain useful detail; 00:08.5 input-format example; 00:10.5 search scope hint; 00:12.5 “Read more” for long previews; 00:14.5 error reason and location; 00:16.5 group related items; 00:18.5 skeleton example; 00:20.5 consistent component styles; 00:22.5 split truly long forms with progress; 00:24.5 outlined fields; 00:26.5 match control to input type; 00:28.5 nested radii; 00:30.5 softer palette; 00:32.5 fewer fields; 00:34.5 radios vs checkboxes; 00:36.5 restrained dark saturation; 00:38.5 proximity for form groups; 00:40.5 “Other” for broad categories; 00:42.5 promotion.
- **Keep:** 00:04.5 and 00:14.5 directly support action-specific confirmation labels and field-local errors; preserve form data and move focus to the first error. 00:34.5 supports native radio for short mutually exclusive settings and checkboxes only for valid multi-selection. 00:38.5 supports compact label-to-input vs larger section gaps.
- **Skip:** skeleton for immediate local screens; progress meters disconnected from state; arbitrary field removal that loses grading/approval data; hiding SOP text behind more; unmeasured color swaps. At 00:26.5 the exact pictured case is a code-entry example, not evidence to split ticket references into boxes.

#### 52 — Color palette mood board, part 1 (~15.5 s)
- Sequence directly sampled: 00:00.5 title; 00:01.5 yellow/lavender education app; 00:02.5 high-contrast purple/lime banking; 00:03.5 blue event/identity app; 00:04.5 cream/dark comparison dashboard; 00:05.5 colorful multi-screen concepts; 00:06.5 green/lime contracts UI; 00:07.5 pastel mood tracking; 00:08.5 muted slate/orange travel display; 00:09.5 multicolor light dashboard; 00:10.5 charcoal/periwinkle/orange mobile; 00:11.5 onward promotion.
- **Selective keep:** 00:04.5 and 00:06.5 demonstrate coherent surface/ink vs accent roles; measure actual pairs in iLD, rather than copy the hex values. Dark variants need their own surface/text/status tokens.
- **Skip:** the swatches are not a tested design system, not an accessibility check, and not reasons to recolor iLD’s coffee palette or add app-wide gradients.

#### 53 — UX/UI dos and don’ts, part 3 (~60 s)
- Visible sequence: 00:00.5 opener; 00:02.5 highlight important action; 00:04.5 icons + labels; 00:06.5 one primary button per decision; 00:08.5 persistent field label vs placeholder; 00:10.5 fewer options; 00:12.5 read-more; 00:14.5 one readable font; 00:16.5 icon context; 00:18.5 restrained colors; 00:20.5 consistent grid gaps; 00:22.5 consistent selection style; 00:24.5 scannable sections; 00:26.5 quieter surface; 00:28.5 numeric-range slider; 00:30.5 full-width buttons; 00:32.5 white space; 00:34.5 fewer mobile tabs; 00:36.5 overlay for text on images; 00:38.5 left-align long copy; 00:40.5 short labels; 00:42.5 promotion.
- **Keep:** 00:06.5 + 00:08.5 for a single, named primary action in News/Recruitment and visible labels even after typing; 00:20.5 + 00:32.5 for stable column guides/row padding in Kho hồ sơ and stable positions across News tabs; 00:38.5 for article lead and ticket notes, not timestamps or short badges.
- **Conditional:** title overlay only where text must sit on a photo (e.g. presentation card); verify worst-case pixels. Prefer separate text surface for working News. Full-width primary is fine in a narrow composer, not all desktop table actions. Descriptive mobile labels and existing More grouping are preferable to deleting useful destinations to meet a “3–5” slide.

#### 54 — UX/UI dos and don’ts, part 2 (~58 s)
- Visible sequence: 00:00.5 opener; 00:02.5 vertical form alignment; 00:04.5 search + scroll in a long list; 00:06.5 human copy; 00:08.5 input mask/hint; 00:10.5 omit redundant verbs; 00:12.5 chips for long multi-select; 00:14.5 highlight key data; 00:16.5 reachable buttons; 00:18.5 readable fonts; 00:20.5 outlined fields; 00:22.5 restrict palette; 00:24.5 familiar icons; 00:26.5 hierarchy; 00:28.5 fewer inputs; 00:30.5 muted dark accents; 00:32.5 “Other”; 00:34.5 informative completion; 00:36.5 side padding; 00:38.5 clearer button copy; 00:40.5 recognizable links; 00:42.5 promotion.
- **Keep:** 00:02.5 / 00:20.5 for label-above-field consistency on narrow News forms, aligned desktop field tops, explicit outlines; 00:04.5 for dynamic categories or a genuinely large assignee list, not short/required form choices; 00:34.5 completion confirms the actual workflow and offers one sensible next step; 00:40.5 distinguish genuine links (Crema citation, SLA ticket) from static News document reference codes.
- **Skip:** don't show chips for one-choice data, mask away paste/keyboard access, use vague "Other" for mandatory data taxonomy, or round every control to match the reference's aesthetic.

#### 55 — UX/UI dos and don’ts, part 1 (~23.9 s)
- Every retained slide reviewed, including the 1-second sequence: 00:00.5 opener; 00:01.5 avoid over-minimal rows; 00:02.5 full-width buttons; 00:03.5 search scope hint; 00:04.5 show where/why an error occurred; 00:05.5 distinguish destructive action; 00:06.5 skeleton; 00:07.5 native-like touch-friendly inputs; 00:08.5 gradients; 00:09.5 optional skip; 00:10.5 true steps/progress for long forms; 00:11.5 softer color pair; 00:12.5 input type; 00:13.5 important action; 00:14.5 clear button labels; 00:15.5 expose short choices; 00:16.5 nested radii; 00:17.5 group related content; 00:18.5 radio/checkbox; 00:19.5 spacing; 00:20.5 milestones; 00:22.4 promo.
- **Keep:** label the context ("Tìm theo mã hoặc tiêu đề"); visible exclusive options for small groups when space allows. A placeholder supplements an accessible name, not replaces it.
- **Skip:** new onboarding or skip affordances where no onboarding exists.

#### 56 — Color palettes, part 5 (~148.8 s)
- Retained frames: 00:00 / 00:08 opener; 00:24 pastel mood cards; 00:40 cream/dark dashboard; 00:56 green/lime contracts; 01:12 multicolor chart-heavy dashboard; 01:28 colorful multi-screen concepts; 01:44 purple/lime banking; 02:00 blue event/identity; 02:18 / 02:29 end promotion. The seven design examples duplicate boards already in #52, but each is held for roughly 16 seconds.
- **Selective keep:** this slower grouping makes the role of accent vs surface easier to study (#56 00:40 and 00:56). It provides no extra color or accessibility evidence over #52. Skip palette transplant and validate actual iLD theme pairs.

#### 57 — Career advice slideshow (~43.9 s)
- Opening claims the author asked 30 senior designers; a context slide says “32” tips, but the retained numbered sequence visibly runs 1–30 before the promotion. This is creator framing, not independently verified research.
- Visible sequence: 00:00.5 opener; 00:01.5 background; 00:02.5 introduction; 00:03.5 archive old work; 00:04.5 choose first job context; 00:05.5 early-career proximity; 00:06.5 don't overuse AI/plugins when learning; 00:07.5 take breaks; 00:08.5 think beyond screens; 00:09.5 business context; 00:10.5 communication; 00:11.5 functionality before polish; 00:12.5 low-fi prototype; 00:13.5 documented work over certificates; 00:14.5 solve the right problem; 00:15.5 use proven patterns; 00:16.5 start before perfect; 00:17.5 presentation can't fix weak reasoning; 00:18.5 handle rejection; 00:19.5 design iteratively; 00:20.5 get useful feedback; 00:21.5 simple projects can stand out; 00:22.5 avoid over-design; 00:23.5 ask why; 00:24.5 learn from failed attempts; 00:25.5 consistency; 00:26.5 clarity/scannability; 00:27.5 learn from observed competitors, adapt not copy; 00:28.5 network; 00:29.5 take initiative; 00:30.5 design for real users rather than other designers; 00:31.5 compare alternative ideas; 00:32.5 simplify when stuck; 00:38.4 promotion.
- **Keep:** 00:09.5 + 00:11.5 + 00:20.5 + 00:30.5 for an outcome-first pitch: prove one real HR or engineer task from start to finish; ask a role-appropriate tester where they hesitated. Functional scope, measured accessibility and direct workflow proof beat visual polish. 00:03.5 reinforces preserving iterations, not putting personal data on indefinite retention.
- **Skip:** career generalizations are not iLD product requirements. Don’t copy competitor layouts/palette verbatim, cite the deck as user research, or treat a prototype demo as production validation.

#### 58 — UX/UI dos and don’ts, part 8 (~134.1 s)
- Entire retained sequence: 00:00/00:05.5 opener; 00:16.5 muted dark saturation; 00:27.5 preserve useful row detail; 00:38.5 distinguish destructive action; 00:49.5 human copy; 01:00.5 smoother gradients; 01:11.5 divide long forms with actual steps; 01:22.5 softened black/white; 01:33.5 format input hints; 01:44.5 nested radii; 01:55.5 grouping through spacing; 02:07.5 and 02:14 promotion. This is a slower re-edit of tips also shown in other numbered clips, not multiple independent sources.
- **Keep:** 00:27.5 for candidate title + source/department/status context; 00:38.5 for visually distinct and clearly worded destructive action; 01:55.5 for tighter relationships within a News field cluster and greater separation between clusters.
- **Skip:** no mandatory multi-step wizard, intrusive format masks, broad decorative gradients/radii refactor, or weaker contrast by taking the muted-color example literally.

#### 59 — Fast examples, part 7 (~35.7 s)
- Visible sequence: 00:00.5 opener; 00:02.5 contextual search placeholder; 00:04.5 vertical forms; 00:06.5 skeleton; 00:08.5 long searchable options; 00:10.5 skip optional onboarding; 00:12.5 match input type; 00:14.5 radios/multi-checks; 00:16.5 highlight key info; 00:18.5 expose 2–3 choices; 00:20.5 repeats vertical form alignment; 00:22.5 promotion.
- **Keep:** makes the compact-vs-searchable distinction concrete. Candidate department or assignee lookup only merits search once lists justify it; two/three static filters can be visible when layout allows. Use standard inputs for numbers/dates, not arbitrary mobile PIN boxes.
- **Skip:** no onboarding and no new skeleton unless a real latency benchmark warrants it.

#### 60 — UX/UI dos and don’ts, part 6 (~40.8 s)
- Whole retained sequence: 00:00 / 00:01.5 opener; 00:04.5 avoid over-minimal rows; 00:07.5 full-width buttons; 00:10.5 numeric-range slider; 00:13.5 white space; 00:16.5 show where and why an error occurred; 00:19.5 3–5 mobile tabs; 00:22.5 left-align longer paragraphs; 00:25.5 contrast overlay on photo; 00:28.5 left-align a decision's buttons in the specific example; 00:31.5 short nav labels; 00:36.9 / 00:40.8 promotion.
- **Keep:** 00:04.5 and 00:16.5 for retaining useful applicant fields and field-linked errors; 00:13.5 and 00:22.5 for clear grouping and left-aligned working text; 00:25.5 only when overlay text is unavoidable (verify real pixel combinations). 00:31.5 supports short labels, but ensure the meaning remains clear in both languages.
- **Skip/conditional:** don't move every action left merely to copy 00:28.5; maintain a consistent reading order and end alignment where the report or toolbar already works. No arbitrary slider for an exact SLA or recruitment score, app-wide full-width buttons, overlays for routine text, or removal of useful destinations to force a tab count.

#### Ranked transfer for iLD
1. First invalid field receives focus and a linked reason, with other values retained (#50 00:40.5; #51 00:14.5; #60 00:16.3).
2. Scan-friendly lists that keep status, date, source and a single primary next action; align rails/columns (#50 00:50.5 and 01:30.5; #53 00:06.5).
3. Short options visible when they will fit; searchable picker only for long/dynamic choices; keep input label and describe search scope (#54 00:04.5; #59 00:18.5).
4. Dark theme color/surface roles must work with actual contrast and text/icon cues; hyperlink affordance only for real actions (#54 00:30.5/00:40.5, #52).

### Wadhah visual source index, clips 61–72

Timestamps below are stable slide frames. The first/last views of identical title and promotional cards were checked but are not counted as UX guidance. This is a visual review; music/voice was not transcribed.

| Clip | Sequence and concrete examples | Transfer to iLD |
| --- | --- | --- |
| 61 | Palette gallery: 00:07 neutral canvases with different accents, 00:12 monochrome/red media UI, 00:17 colorful banking illustration beside quiet UI, 00:22 warm photo/near-black UI, 00:27 light surfaces with colored finance modules, 00:32 and 00:37 dark ops dashboards with selective neon, 00:42 cool event theme. No argument for the provided hex values. | Keep the warm Recognition palette local and semantic accents consistent. Do not import palettes or use neon/dark for ordinary admin data. |
| 62 | 00:06 persistent label vs placeholder; 00:10 remove redundant choice buckets; 00:14 disclosure for long prose; 00:18 one readable font; 00:22 softened colors; 00:26 icons paired with words; 00:30 consistent grid gaps; 00:34 subsections instead of a text wall; 00:38 style consistency; 00:42 subdued background. | Keep one portal UI family and use serif only as Recognition display type. Let low-priority recruiting facts be quiet text, not background pills. Do not truncate actionable titles or hide information needed to decide. |
| 63 | 00:06 fewer form fields; 00:10 lower saturation in dark mode; 00:14 Other option; 00:18 completion with next step; 00:22 label icons; 00:26 one primary button; 00:30 button inline padding; 00:34 action-specific copy; 00:38 honest progress; 00:42 link affordance. | Recognition uses actual count/40 and a single send action at each breakpoint. Keep controlled HR categories; do not add Other unless the workflow has a review path. No gamified progress on actions without real completion state. |
| 64 | 00:01.5 emphasize real KPI value, 00:02.5 put mobile action in reach, 00:03.5 readable fonts, 00:04.5 example 12/24/32 vs flat repeated 12 spacing, 00:05.5 visually bounded inputs, 00:06.5 familiar icons, 00:07.5 constrained palette, 00:08.5 single- vs multi-select semantics, 00:09.5 proximity, 00:10.5 primary vs secondary emphasis. | Frame actual filters, not metadata. Distinguish spacing within each mobile recruitment row from spacing between rows; keep a clear management hit target and leave workflow status labels visible. Values in clip illustrate hierarchy, not universal measurements. |
| 65 | 00:01.5 step long forms when stages are meaningful, 00:02.5 softened surfaces, 00:03.5 input affordance fits data type, 00:04.5 format hints/masks, 00:05.5 highlight the action, 00:06.5 trim verbs in established menu labels, 00:07.5 name consequential dialog buttons, 00:08.5 expose 2–3 short choices, 00:09.5 nested radii follow inset (24/16 example), 00:10.5 toggle tokens for multi-select. | Keep visible 3-status filters; do not force tags into the long department picker. Keep pasting dates/phone possible. No unnecessary onboarding or destructive implicit Yes/No. |
| 66 | 00:07 scoped search hint, 00:12 labels aligned with related controls, 00:17 reason beside invalid field, 00:22 skeletons for asynchronous layout, 00:27 recognizable destructive color, 00:32 touch-native interactions, 00:37 search/scroll for long choices, 00:42 ordinary copy, 00:47 smooth rather than harsh gradients, 00:52 optional onboarding skip. | Search mentions what can be matched, field label remains accessible. Do not add skeletons to already-instant routes or custom touch pickers where native controls work. Gradients are optional and never carry status. |
| 67 | 00:07.5 anatomy (container, active/inactive icon, label, home indicator); 00:12.5 example full 430dp width equal quarters, 56dp bar, 24dp icon, 12dp label, 2dp gap; 00:17.5 spacing; 00:22.5 3–5 tabs; 00:27.5 touch the full cell, not just icon; 00:32.5 active is visually distinct; 00:37.5 short labels; 00:42.5 familiar icons; 00:47.5 restrained color; 00:52.5 matching icon styles. | Equal tab targets and short VI/EN labels; keep active text/shape as well as color and leave safe-area space. Dimensions are an example, not CSS constants to copy. |
| 68 | 00:04.5 gaps in image/text grids, 00:07.5 constrained palette, 00:10.5 familiar readable type, 00:13.5 familiar icons, 00:16.5 restrained shadow or rule, 00:19.5 quiet background, 00:22.5 group avatar + matching content, 00:25.5 remove decorative blocks. | In Recognition use a warmer surface and a thin boundary instead of a wall of dark color/oversized shadow. Set hierarchy through spaces and type, not a border for every fact. |
| 69 | 00:03 event blue, 00:05 lime/black analytics, 00:07 green grocery, 00:09 dark work dashboard, 00:11 sky-blue flight, 00:13 fitness lime, 00:15 violet/orange book app, 00:17 moss/light travel. Examples include palette boards duplicated in #61/#70 or elsewhere; illustrative not measured. | Mood boards only. Do not spread recognition colors across operational surfaces or treat a loud campaign accent as a table accent. |
| 70 | Six two-swatch studies from 00:03–00:13: graphite/mint, paper/orbital blue, aurora mint/indigo, moss/cloud, near-black/neon green, ivory/gold. Reuses the examples in #04. | Separate surface and accent. Pale gold on warm white or a neon accent is not necessarily readable even if it looks attractive in the composition. |
| 71 | 00:01.5 icon libraries; 00:02.5 illustrations; 00:03.5 stock images; 00:04.5 devices/mockups; 00:05.5 animation tools; 00:06.5 accessibility inspection; 00:07.5 3D assets; 00:08.5 text plugins. Example resource cards include Stark/Able and Content Reel; these are recommendations by the creator, not integrated plugins. | Resource directory, not UI guidance; keep existing graphics and test the rendered portal instead. No install, asset copying or external upload. |
| 72 | From 00:02.5–00:09.5 the same pure-versus-tinted color lesson as #02, including black, blue, red, green, magenta and ivory alternatives. | Avoid saturated wall-sized backgrounds, but keep contrast at real text size. Treat the examples as preferences, not an instruction to replace white/black or relax contrast. |
