# UI review checklist

Use this for future local iLD revisions. The goal is a credible product demo:
a user should know what to do, see what actually happened, and recover from
errors. Do not add instructions, color, or motion merely to fill space.

| Check | Apply in iLD | Visual references reviewed |
|---|---|---|
| Give the main task priority | In HR, urgency is an exception signal, not a color on every row. Keep the title and ID scannable and bring the next action close to the relevant history. | Wadhah 53, 00:03; Charles Design 18/25, 00:02–00:13 |
| Put the error by its fix | In the News composer, keep draft values, reveal any collapsed field, show a short reason beside it, and focus it. Label the next action as a verb. | Wadhah 44, 01:44 and 02:19; 60, 00:16; 40, 00:40 |
| Use a choice control that fits the data | Show short, stable choices when space allows; use a native picker for a variable set. Add search only when it solves a real long-list problem. | Wadhah 03, 00:20; 16, 00:19 |
| Acknowledge actions, not invented stages | In Crema, show pending after send, one short gesture, and a real outcome. Use the same request on retry. Never treat no source as a verified answer. | Charles List UX 1, 00:22–00:24; List Motion 1, 00:16; Good UX 11/17 |
| Make links and exceptions readable without color | Preserve text, icons or a clear active marker; verify dark as well as light mode. Distinguish a genuinely empty queue from filtered results. | Wadhah 21, 00:28; 38, 00:12; Good UX 8 |

Reference scope: the [full Wadhah visual review](wadhah-visual-review.md)
covers all 72 clips and records each slide sequence and its useful takeaways.
This is a review of slides, not of each audio track. It supersedes the earlier
sample. Apply the typography, spacing, table and control checks before adding
surface effects. Palette collections are visual references, not specifications.

The desktop HR queue uses a full-width search, followed by a status dropdown
and an optional filter panel. Count only non-default secondary settings on
the panel trigger. Filtering updates the list and detail without remounting
the controls, and state dots reuse shared colors independently of SLA urgency.

## Before calling a revision done

- Test 1280, 1024, 768 and 390 px in relevant roles, with VI/EN, light/dark, and
  reduced motion. Include long titles and labels, empty and error states.
- Verify the real next action: e.g. send for review, open a citation, export CSV
  or retry. A correct screenshot is not proof an interaction works.
- Keep a quiet but visible focus indication. Check the weakest text pair
  against its actual local background, not just the theme's base color.
- Avoid decorative gradients as a workaround for hierarchy, looping motion,
  icon-only critical controls without a name, and multi-step forms without a
  concrete usability reason.
- Keep user data out of test fixtures and report any relevant coverage gaps.
