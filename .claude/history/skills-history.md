# skills history

Incident stories and provenance moved out of the skill and agent files on 2026-12-06; nothing here is an instruction.

## .claude/skills/gbp-platform-policy/SKILL.md

### Lines 23-26 (master 416fba1)

## Origin of this rule

In May 2026, Claude suggested GBP post copy with promotional language ("We handle installs, not just repairs") without checking Google's content policy. Two posts were rejected and the account received a content policy violation warning from Google ("your post violates Google's content policy", Routing ID DPNB). This caused real damage to the business's standing with Google.


### Lines 69-70 (master 416fba1)

**Partial re-verification 2026-08-19** (two pages only, everything else in this file still dates from 2026-07-30): `support.google.com/business/answer/7213077` still carries the phone-number ban verbatim and still limits its categorical promotions ban to hotels, incorporating Google's broader prohibited-content policies by reference — the GBP section above holds unchanged. `yelp.com/guidelines` has **tightened**: the AI clause now names revision explicitly, and the review-solicitation ban appears on that page in its own words. Both changes are folded into the Yelp bullets above. **Instagram was NOT re-checked on this date** — its help pages are JS-rendered and need a real browser, so the 5-hashtag cap and the caption limits still rest on the 2026-07-30 browser verification.


## .claude/skills/git-workflow/SKILL.md

### Lines 127-138 (master 416fba1)

### Two tools, and they are not interchangeable

Confusing these produced 15 PRs that claimed compliance with a gate nobody had run (P6-31). Name the one you actually ran, always.

| | `/impeccable critique` | `node .agents/skills/impeccable/scripts/detect.mjs` |
|---|---|---|
| What it is | The **gate**. An LLM-driven design review: two isolated assessments, Nielsen heuristics, cognitive load, persona red flags | A deterministic anti-pattern scanner. The same engine behind the per-edit hook |
| Output | A `??/40` score (10 heuristics × 4 points) plus FAIL / WARN / PASS findings | A findings list; exit 0 = clean, exit 2 = findings |
| Relationship | Runs the detector itself, as its **Assessment B** | **A component of critique, never a substitute for it** |

Reporting detector output under the word "critique" is under-running the gate, not satisfying it.


### Lines 147-158 (master 416fba1)

**The detector-only tier was removed on 2026-08-20 by owner decision**, after PR #759 tried to claim
it for a one-line `<link rel="preload">` added to `<head>`, arguing the tag has no rendered surface.
The reviewer blocked it, correctly: the old rule's bright line was "no new elements", and a `<link>`
is a new element. **The instructive part is not that the call was wrong, it is how it was wrong.**
The tool was named honestly; what got argued down was the *scope*, by quietly substituting a
plausible-sounding test ("does it render?") for the written one ("is it a new element?"). That lands
in the same place as P6-31's 15 mislabelled PRs — the required gate does not run — but behind a
sentence that reads as reasonable. A tier whose boundary has to be argued will be argued, and the
arguing reliably runs one direction: toward the cheaper tool. So the boundary is gone. There is one
tool, and you run it. (The 2026-11-03 review-count exception above is not a tier: it is a page-level
carve-out with a re-runnable test, and it never exempts a PR.)


### Lines 168-183 (master 416fba1)

**Never suppress the critique's sub-agents.** `.agents/skills/impeccable/reference/critique.md:8`
requires Assessment A and Assessment B to run as **two isolated sub-agents whenever a sub-agent/Task
tool is exposed**; running them inline is a **degraded** run and the report must carry a
`⚠️ DEGRADED: single-context` banner. (Cite the **committed** copy at `.agents/skills/…`, not the user-local `~/.claude/…` install: only the former reaches a clone or a cloud run. The two are different provider builds, but lines 8 and 35 are byte-identical in both, verified.) That file also defines the legitimate triggers, and there
are exactly two: no sub-agent/Task tool is exposed in the session, or — on harnesses that ask — the
user declined. Neither is a controller deciding not to spawn them. It says so in as many words:
*"It does not mean inconvenient."*

If you dispatch the critique to a sub-agent, **do not paste a no-subagents instruction into its
prompt.** That contract belongs to *implementer* agents (it exists to stop a worker buying a
duplicate review seat); pasted into a critique agent it forces a degraded run and the degradation is
yours, not the environment's. This happened on PR #759 and produced a degraded 32/40 on record.
**A degraded critique does not satisfy this gate.** If a report comes back with that banner, the
gate has not been run — re-run it undegraded, or say plainly in the PR that the score is degraded
and which of the two legitimate triggers actually applied.


## .claude/skills/mobile-design/SKILL.md

### Lines 67-68 (master 416fba1)

- **Hide the header `Request a Repair` button (`.nav-cta`) on mobile.** At `≤ 768px` the nav must set `.nav-cta { display: none; }` (alongside `.nav-links { display: none; }`). The header only has room for logo + phone + hamburger; leaving the Book button visible crams and overflows the header. On mobile, Book lives in the sticky bottom bar + the hamburger drawer, not the header.
  - **Article pages carry their own inline nav CSS** (they do NOT link `shared.css`), so this rule must be present in each article's own `<style>` `@media (max-width: 768px)` block. `shared.css` already does this for every hub/static page. (Fixed site-wide 2026-07-19, PR #610 — 46 legacy articles were missing it.)

## .claude/skills/seo-content/SKILL.md

### Lines 74-74 (master 416fba1)

Rule: never claim "factory authorized" or "certified" for a brand without proof. If unverifiable, write "we service" not "we are authorized for". (DCS — Dynamic Cooking Systems, Fisher & Paykel's professional cooking line — was added 2026-07-17 after a verified DCS range repair in Newport Beach; it is a serviced premium cooking brand, same tier as Wolf/Viking/Thermador/Dacor, not authorized.)

### Lines 250-250 (master 416fba1)

     **History:** Riverside County billed `$120` from 2026-07-10 until **2026-08-22**, when the owner collapsed every tier into a uniform `$99`. The retired rule said the `$120` tier was "intentional (do NOT reconcile it down to `$99`)" because it funded a dedicated Riverside technician and filtered low-budget jobs at distance. **That reasoning is retired and the instruction is now inverted: there is no `$120` tier and no distance premium anywhere.** A `$120` in a *company-fee* statement is now a defect. It remains valid inside a **repair cost estimate** ("$120 to $300 for a drain pump"); ~29 files legitimately contain it that way, and the CI check keys on the word "fee" precisely so those are untouched.

### Lines 252-252 (master 416fba1)

     **History:** a `$150` LA-premium tier was specified on 2026-07-30 and reversed by the owner the same day, before it ever shipped to production. Do not reintroduce it.

### Lines 254-254 (master 416fba1)

     **History:** until 2026-08-15 this rule said Riverside County was next-available-only "because it has no local technician". The owner corrected that on 2026-08-15: there are local technicians in both LA County and Riverside County, and a job is either dispatched to one of them or covered by our own technician. The old claim shipped on the homepage FAQ, the Corona hub (body copy, hero and CTA headlines, and its `description`/`og:description`/`twitter:description` meta tags), the Service Areas page and llms.txt, and was removed from all of them in the same pass. Note the meta tags specifically: they are what a search snippet renders, they are not checked for content accuracy by anything in `npm test`, and they were the last surface found. Do not reintroduce it. **Superseded again 2026-08-22, and the distinction matters:** WESTERN Riverside (Corona, Norco, Eastvale) is next-available by default once more, but for a different reason than the 2026-08-15 version gave. It is not that no Riverside technician exists; one does, and he covers the eastern half same-day. It is that his coverage of the western cities is an unresolved owner question. Do not collapse the two explanations together, and do not cite the old "no local technician" reasoning, which remains wrong. **Superseded again 2026-10-12:** the three western cities are parked and carry no scheduling copy at all (see the Riverside County paragraph above).

## .claude/skills/seo-content/references/schema-templates.md

### Lines 12-12 (master 416fba1)

**`<link rel="canonical">` is mandatory on every new HTML page.** Missing it caused a GSC "Duplicate without user-selected canonical" flag on 4 articles. The `/review` skill treats a missing canonical as a FAIL — same gate as the GA tag. Place it immediately after `<title>`.

### Lines 88-88 (master 416fba1)

- **One `LocalBusiness` node per page.** Attach reviews either inline via `LocalBusiness.review[]` or as a separate `ItemList` of `Review` with `itemReviewed: {"@id": ".../#business"}` — never a second `LocalBusiness` block (that was the Lake Forest bug fixed 2026-06-09).

## .claude/skills/testimonial-selection/SKILL.md

### Lines 59-67 (master 416fba1)

   a. **Photo + body ≥2 words** — the photo carries the specificity, so the body can be brief.
      (Lowered from ≥3 to ≥2 by owner decision, 2026-08-12, prompted by a 5-star review whose body
      was "Excellent service." and whose photo was a clear shot of the serviced appliance. The
      threshold's job is to keep a card from being nothing but a bare interjection when there is no
      photo doing the work; where a photo IS doing the work, 2 words versus 3 was an arbitrary line
      that would have discarded a usable review. Blast radius was checked before the change: across
      the 112-record pool, this reclassified exactly one review, because no other sub-floor
      complete-body record carries a photo. Photo-only and no-body records are still never quotable,
      per the closing paragraph of this section.)

### Lines 103-121 (master 416fba1)


**Two traps when adapting the 5-card block (both verified by measurement, 2026-07-28):**

1. **Place all five cards, not just 4 and 5.** An earlier version of this snippet used a 4-track
   `1fr 2fr 2fr 1fr` grid and placed only cards 4–5. Cards 1–3 then auto-flowed into tracks 1, 2
   and 3, so row 1 rendered **140 / 280 / 280 px** (first card half-width, fourth track empty)
   instead of equal thirds. The 6-track version above renders row 1 as 287 / 287 / 287 spanning
   the full grid width (0px dead space on either side), and row 2 as an equal 287 / 287 pair with
   matching side gaps, i.e. centered.

2. **The mobile reset must repeat the `:nth-child()` selectors.** A bare
   `…:has(…) .testimonial-card { grid-column: auto; }` inside a media query is *lower*
   specificity than `…:has(…) .testimonial-card:nth-child(N)` and silently loses, leaving the
   desktop 6-track placement active on phones (measured: 394px scrollWidth at a 375px viewport).
   Reset each `:nth-child(1)`–`:nth-child(5)` explicitly, and re-declare
   `grid-template-columns` on the `:has()` selector too, since it also outranks the plain
   `.testimonials-grid` rule.

Reference implementation: `pages/dryer-repair-orange-county.html`.

### Lines 131-137 (master 416fba1)

Owner decision, 2026-08-12. This section's other layout rules are for **curated hub grids** with a
fixed 3/4/5/6 count. The testimonials page is different: it is still hand-maintained and still a
curated subset of the pool (see AGENTS.md, "Data"), but unlike a hub it is a **near-complete** one,
carrying every review that clears the quality floor rather than a hand-picked 3 to 6. So its count
grows with almost every capture and lands off a multiple of 3 about two-thirds of the time. It is
**not** equal to the pool size: on 2026-08-12 the pool held 115 records against 108 cards, the
difference being the sub-floor and photo-only records that are deliberately never carded.

### Lines 232-240 (master 416fba1)


**No speed-claim filter applies, and the reason is worth recording.** A draft of this rule carried a
second condition barring reviews that mention how fast we arrived from Riverside hubs, on the premise
that Riverside was next-available-only for want of a local technician. **The owner corrected that
premise on 2026-08-15: there are local technicians in both LA County and Riverside County, and a
call is either dispatched to one of them or covered by our own technician, so same-day is not
off the table in either county.** The condition was removed rather than reworded, because with the
premise gone there is nothing left for it to protect against. Do not reintroduce it, and do not
"restore" it from the older wording still sitting in the gitignored plan files.

## .claude/skills/trusted-sources/SKILL.md

### Lines 71-74 (master 416fba1)

  (A concrete number rather than "a few years" is deliberate: this file is read by Codex, Cursor,
  Aider and Hermes as well as Claude Code, and an unquantified boundary gets interpreted differently
  by each. The repo's habit is to write a number and revise it explicitly, as with the 3-step plan
  threshold, the 2-hub testimonial cap and the $99/$120 fee tiers.)

### Lines 75-77 (master 416fba1)

- **State the vintage in the copy, not just in your notes.** A live page on this site states 2019/2020
  Housing Element figures in the present tense and is now ~3 points off ACS 2024. Writing "as of
  <year>" costs one clause and stops the page silently rotting.
