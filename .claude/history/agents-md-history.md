# AGENTS.md history

Incident stories and provenance moved out of AGENTS.md on 2026-12-06; nothing here is an instruction.

## Rules (converted to on-demand Skills, 2026-08-18; moved to a directory that actually works, 2026-08-19)

**Why, precisely:** in one live Claude Code session, all six appeared in the opening
context block as project instructions before any tool call (roughly 82,000 chars combined).
That is a direct observation, re-checkable by opening a fresh Claude Code session in this
repo and inspecting whether the six appear before any tool call; it is not a proven harness
mechanism, and it is not established to hold for every agent, harness, or configuration.
`progress/agents-md-trim-audit.md` §1 searched the repo for a forcing mechanism (an `@`
import, a hook, a settings entry) and correctly found none; that finding stands for what it
examined, since a repo-level search cannot see a harness-level runtime behavior, so the two
accounts do not actually conflict. Nothing was deleted; every word moved.

> ⚠️ **The 2026-08-18 conversion shipped to the wrong directory and was inert for a day.** It put
> the six in `.agents/skills/`, which **Claude Code does not scan**, so the Skill tool could not
> load them at all. Not on demand; never. `Skill(gbp-platform-policy)` returned `Unknown skill`,
> and none of the six appeared in any session's skill listing. The net effect was the opposite of
> the intent: they went from always-loading to never-loading, leaving only the flattened
> prohibitions in `session-start.mjs` covering anything automatically. Fixed 2026-08-19 by moving
> them to `.claude/skills/`, which `code.claude.com/docs/en/skills` names as the project skills
> location (alongside `~/.claude/skills/`, `--add-dir` directories, plugins, and enterprise;
> `.agents/skills/` appears in none of them). Verified by invoking `Skill(gbp-platform-policy)`
> straight after the move and watching it load from `.claude/skills/gbp-platform-policy`, the
> identical call that had failed an hour earlier. No restart was needed: Claude Code picked the
> new directory up mid-session.
>
> **The lesson is not "we picked the wrong folder".** It is that the conversion's success was
> never tested. `check-agents.js` check 1b was added by that same change and passed the entire
> time, because it asserts a file *exists* at a path, which is not the same as the harness
> *reading* it. A gate that cannot fail when the mechanism is dead is not a gate. Check 1b now
> pins the discoverable location specifically, and the cheapest real test remains the one that
> was skipped: invoke one skill by name once and see whether it resolves.

## Active plans (tasks/ — gitignored, local)

(Includes the Months 2–3 themes; the May 11–Jun 7
  4-week schedule completed and was retired 2026-06-08.)

- `tasks/priorities.md`: the owner-approved three-tier view (high / medium / low-or-owner-blocked)
  of the backlog, consolidated 2026-09-02 against master 7d2ec1e. Supersedes `tasks/top_3_tasks_priority.md`
  (archived) for "what to do next". Read it before proposing work, and **reconcile any item you
  intend to start against `git log` first**: four consecutive rounds have found the source documents
  wrong, including one item marked queued whose shipping commit was already the HEAD of master.

- Completed plans live in `tasks/archive/` (see its README) — e.g. the P0–P3 architecture/refactor roadmap and the GSC deep-dive action plan, both fully shipped and archived 2026-07-05.

## Search and analytics data sources

Owner decision, 2026-08-20: **do not use Ahrefs**, and do not call any Ahrefs MCP tool, even though
the connector may be attached to the session. The free tier returns no data this project can act on
(`Insufficient plan` on every GSC, Keywords Explorer and Site Explorer endpoint that was tried), so
a "result" from it is either empty or an error dressed up as a finding. Every historical reference
to it was removed from the plans on 2026-08-20. The same applies to any other keyword-volume or
backlink tool: none is licensed here.

  County and Riverside County, plus Chino and Chino Hills in San Bernardino County, and nothing outside Southern California, so non-US impressions can never become a lead, and the split is
  not a rounding error: `article-appliance-lifespan-data-2026` measured 8,440 impressions
  all-countries against **607** in the US on the same 28-day window. An unfiltered figure will
  overstate a page's value by an order of magnitude and has already done so in this repo's records.

- **A page-filtered summary card can disagree with its own breakdown tables.** On that same page and
  filter state, the card read 8,440 impressions / 37 clicks while the sum of every dimension table
  (queries, countries, devices) was 991 / 7. Adding `country=usa` made the two agree exactly. Cause
  unknown, recorded as observed. Prefer the breakdown sum, or a country-filtered figure, when the
  two disagree, and say which one you used.

## Scheduled Automation

Background: even after the `/seo-blog` skill was committed
> (#575), the 2026-07-10 cloud run still produced nothing, and the run transcript isn't reachable, so
> autonomous publishing was paused pending a move to an observable scheduler (GitHub Actions is the
> documented option).

(Q3 2026 audit shipped 2026-07-10 via PR #572 before the pause.)

## Standing Rule — Impeccable for UI/UX Work

**Preview the site only through `test/serve.js` (`npm start`, or the port forms above).** Every page
carries the real Google tag, so a page opened from `npx serve`, `python -m http.server` or any other
plain static server reports page views and clicks to the production GA4 property under the hostname
`localhost`: 62 sessions and 281 page views between October 1 and 26, 2026 came from test runs and
previews. `test/serve.js` inserts Google's `ga-disable-G-TSFHKJ6ZEK` flag ahead of the tag in every
HTML response (the files on disk are untouched), and `test/screenshot.js`, which loads `file://`
pages, blocks the Google hosts instead. A browser pointed at the live site still counts as a visitor.

> **Why the tier was removed.** PR #759 claimed it for a single `<link rel="preload">` added to `<head>`, on the reasoning that the tag has no rendered surface. The reviewer blocked it: the rule's bright line was "no new elements", and a `<link>` is one. What makes this worth recording is not that the call was wrong but *how* — the tool was named honestly, and the **scope** was argued down by swapping the written test ("is it a new element?") for a plausible-sounding one ("does it render?"). That reaches P6-31's destination, a required gate not running, by a route that reads as reasonable. A boundary that must be argued gets argued, and always toward the cheaper tool. So there is no boundary now. (The 2026-11-03 review-count exception above is not a tier: it is a page-level carve-out with a re-runnable test, and it never exempts a PR.)

This is not hypothetical — it is exactly how PR #759's 32/40 came to be degraded.

> **Why this is spelled out.** 15 PRs reported `detect.mjs` output under the name `/impeccable critique`, so the gate the rule requires was never actually run on any of them while every description claimed it had been (P6-31). No design regression shipped — the detector returned 0 FAILs each time — but the compliance claim was false. A gate trusted beyond what it asserts is worse than no gate.

   - **Follow-up to re-enable the 3 suppressed rules + silence the "refresh sidecar" nag:** run the full `impeccable document` workflow to regenerate `.impeccable/design.json` from the current `DESIGN.md`, then drop those entries from `.impeccable/config.json`. Until then the design-system-drift rules live only in the PR-gate critique (with human judgment), not the per-edit hook.

Last bumped to v3.9.1 on 2026-07-10.

- ⚠️ **This bullet used to claim "this repo always uses its own committed copy (project skills take precedence over global)". Both halves were wrong**, corrected 2026-08-19.

## Standing Rule — Article modified_time on Every Edit

This closes **P6-23**.

⚠️ **Do not "simplify" the syncer to read `dateModified`.** That is the obvious-looking design and it is wrong: `dateModified` bumps on schema, meta and chrome-only edits, whereas the byline and the card both mean *when the content last changed*, so the two are deliberately allowed to differ. P6-23 states it outright. The first draft of the syncer made exactly this mistake and rewrote two articles from "May 2026" to "August 2026" whose `dateModified` had moved only for a `<title>`/meta rewrite (#669) and a FAQPage schema pass (#666) — introducing the very card-vs-byline contradiction #673 had fixed by hand. Caught in review before merge.

## Skills (slash commands)

(GitHub Copilot is not currently wired; its stale agent
port was removed on 2026-07-10.)

Flagged by Copilot on PR #664 and stated here rather than implied.

The pause itself was caused by a different
  invisible-to-the-cloud-clone bug (gitignored `.claude/`, fixed in #575), so this failure shape has
  already bitten this repo once.

## Workflow Library — cross-agent portability

The workflow definitions live as committed markdown in **`.claude/commands/*.md`**, and the detailed
rule content they follow lives in **`.claude/skills/*/SKILL.md`** (moved from
`.claude/rules/*.md` on 2026-08-18, then out of the unscanned `.agents/skills/` on 2026-08-19, see
"Rule Skills" below; both trees are committed since the
cross-LLM-portability PR, 2026-07-10 — they were previously gitignored, which made them invisible to
every non-local tool and broke the cloud cron, since the runner clones only committed files). This
file (`AGENTS.md`) is the tool-neutral hub; it is read natively by Codex, GitHub Copilot, Cursor, and
Hermes, and is bridged into Claude Code via the root `CLAUDE.md` `@AGENTS.md` import.

## Rule Skills (`.claude/skills/`): mandatory manual read for non-Claude agents

The six former `.claude/rules/*.md` files (git-workflow, seo-content, mobile-design,
testimonial-selection, gbp-platform-policy, trusted-sources) were converted to skills on
2026-08-18 so Claude Code's Skill tool loads each one on
demand, matching its `description:` frontmatter against the current task, instead of always
loading (see the "## Rules" section above for exactly what was observed versus confirmed
about the prior always-loading behavior). Nothing was deleted; every word moved verbatim.

**They live under `.claude/skills/` because that is one of the few directories Claude Code
actually scans**, per `code.claude.com/docs/en/skills`. The 2026-08-18 conversion put them in
`.agents/skills/` on the reasoning that a vendor-neutral directory is friendlier to Codex, Cursor,
Aider and Hermes. That reasoning does not survive contact with what this repo already does: those
same agents are already instructed, in the table above, to open `.claude/commands/seo-blog.md` and
friends. A vendor-prefixed path was already the established cross-agent pattern here, non-Claude
agents follow whatever path this file names either way, and the aesthetic win cost Claude Code the
entire mechanism. `.agents/skills/impeccable/` stays where it is: it is a third-party package
invoked by explicit file path from the `settings.json` hook and from `node …/scripts/*.mjs`, never
by skill discovery, so the scanned-directory rule does not apply to it.

**For Claude Code:** no action needed beyond trusting the mechanism; the Skill tool auto-invokes
the matching skill when its description matches the task. **Verify it rather than trusting it
after any change to where these files live**, because the 2026-08-18 conversion looked correct,
passed CI, and loaded nothing. Two equivalent ways to check, and either resolving is the proof:
a human types `/gbp-platform-policy` (the directory name becomes the slash command, per
`code.claude.com/docs/en/skills`), and an agent calls `Skill(gbp-platform-policy)`. Confirm it
loads instead of returning `Unknown skill`. Note that these six are also *auto*-invoked by
description match without anyone typing anything, which is the mode that actually matters day to
day and the one that was silently dead from 2026-08-18 to 2026-08-19; the explicit invocation is
just the cheapest way to prove the wiring is live.

## Agent definitions: `.claude/agents/`

- `code-reviewer`: the independent reviewer mandated by `.claude/skills/git-workflow/SKILL.md` step 5
  ("PR on Every Change"). It pins `model: sonnet` deliberately: without an explicit pin, a
  subagent silently inherits whatever model the parent session happens to be running, which let
  one review run 128 turns on a heavier model than intended purely by inheritance. Pinning the
  model in the committed definition makes the choice explicit and portable, instead of an accident
  of which session launched the review.

## Plugins: `.claude/settings.json` `enabledPlugins`

The committed `enabledPlugins` block enables `superpowers@claude-plugins-official` for every clone
(owner-approved 2026-08-09, PR #707; the `_plugins_comment` next to it records the scope and the
per-machine opt-out). Two caveats the #707 review raised, decided 2026-09-04:

## Multi-Agent Reporting Contract

(Owner-approved 2026-08-02.)

## Appliance Repair Website

(Tailwind, previously loaded via CDN and a compiled `tailwind.css`, was removed in 2026-05; do not reintroduce it.)

## Data

(The former `build-testimonials-html.js` generator was retired on 2026-05-31: it rendered an outdated page design and silently dropped the dropdown-nav JS and the review-photo images on quote cards.)

`_meta.sources.google` on that file carries three distinct review counters, split 2026-08-15 by the weekly review-batch cadence (`tasks/runbook-weekly-review-batch.md`, gitignored, renamed from `plan-2026-08-15-weekly-review-batch-cadence.md` on 2026-08-16 because it is a standing runbook rather than a plan that finishes; **the week-by-week procedure lives only in that file**, so read it before running a batch and never archive it): `totalReviewsOnListing` is the live GBP listing total, free to move daily as new reviews are captured, and may move DOWN if Google filters one; `publishedCount` is what the site currently claims, and moves only during a weekly publish batch (`npm run build:review-counts -- --publish` sets it to `totalReviewsOnListing`, warning loudly on any decrease); `capturedCount` is how many reviews are transcribed into the pool, internal only, never rendered.

This closes the gap several `captureHistory` notes flagged: before this split, the sync script only rewrote `pages/testimonials.html`, leaving roughly 65 other pages carrying the same surfaces to be updated by hand or ad-hoc `sed` on every pass.

## Shared chrome (partials)

It is included at the correct depth on every nav page by `scripts/build/inject-site-js.js`; `npm test` runs `inject-site-js --check` and fails if a page reintroduces inline interaction JS or drops the include, or if `analytics.js` mentions `nav-dropdown` (until 2026-09-30 it carried a second, conflicting dropdown keyboard handler that made Enter close a menu opened by keyboard focus).

## Blog search (Pagefind)

**The build is a full rebuild, not an update.** Pagefind content-hashes every chunk it emits and never deletes a superseded one, so a script that ran it in place made `pagefind/` grow with every run: by 2026-08-21 it held 222 `.pf_fragment` files for 75 live articles, 313 `.pf_index` files against 13, thirty `pagefind.en_*.pf_meta` files where there should be one, and 12 MB in place of 1.6 MB. None of it was ever served (`pagefind-entry.json` and the live `.pf_meta` reference only current chunks), which is why it went unnoticed for so long: it is invisible to the reader and to every gate. Fixed in PR #769 (P6-38) by building into a temp directory and swapping it in only after pagefind exits 0, so a failed build cannot destroy the committed index.

This retired the recurring count-drift bug (PRs #537, #539).

Since 2026-10-04 it also fails when a `blog.html` card with `data-category="<cat>"` is missing from `pages/blog/<cat>.html` (that card must be copied by hand, with `../../` paths); deliberate curation goes in the script's `LANDER_EXCLUSIONS` with a reason.

Nine articles had silently never reached any category page before this check existed.

## Scripts

- `scripts/` — active automation: `build-sitemap.js`, `add-seo-improvements.js` (quarterly-audit SEO fixer), `add-hero-preload.mjs`, `add-nav-link.js`, `add-article-hamburger.js`, image/favicon helpers, `check-ngram-overlap.js` (manual anti-doorway diagnostic: measures word 8-gram containment, not Jaccard, between two or more pages' stripped body text against a 12.8% ceiling, not wired into `npm test`). Run these explicitly; none are wired to pre-commit hooks. (`sync-testimonials-count.js` moved to `scripts/build/sync-review-counts.js` 2026-08-15, alongside the other derived-surface syncers, when it was extended site-wide.)

The `hub-redesign` check in `content-integrity.js` fails any tracked page with `class="hub-hero"` but no `class="expect-strip"` unless `hub-redesign-baseline.json` lists it (path to reason); the list can only shrink, so a redesigned or deleted page must be removed from it, and a new hub must copy a redesigned one instead of being baselined. The `jobs-lead` check (added 2026-12-01, PR #1019) holds the optional lead `<p>` under every `<h2 id="jobs-title">` on a tracked `pages/` page to at most 60 words, no "latest", "newest", "this week/month/year" or "this <month>" wording, and at most 3 `recent-repairs.html#<id>` links, each of which must exist on `pages/recent-repairs.html` and be one of the page's own `a.v2-link` tiles; the link rules have no exceptions, while length and wording are ratcheted by `jobs-lead-baseline.json` (path to reason; it can only shrink, so a converted page must be removed from it, and a new or redesigned hub must follow the rule instead of being baselined).

`formspree-guard.js` scans every `test/**/*.spec.js` `test()` block and fails if its body (never its title string) references a submit-candidate token for the contact form (a quote-anchored `#form-submit` or `#contact-form` selector literal, backtick, single, or double quotes; the word `formspree` inside any quoted string; or `Send Message` inside any quoted string), which together also catch `page.locator('#form-submit').click()`, a variable-assigned locator clicked later, `page.press(...)`, `.evaluate()`/`.dispatchEvent('submit')`, an alternate CSS selector built off the form's `action` attribute, and `page.getByRole('button', { name: 'Send Message' })`, without that reference being preceded, in the same block, by a `page.route('**formspree.io/**', ...)` stub: the enforced version of the discipline `functional.spec.js` already follows by hand, so a future test (or a subagent) can no longer submit the live contact form for real (P6-47).

`functional.spec.js` derives `CITY_HUBS` from the filesystem (`fs.readdirSync` over `pages/`, anchored `^appliance-repair-.*-ca\.html$`) rather than a hand-maintained array, so a new city hub is covered the moment its file exists — **do not reintroduce a literal list.**

The hand-maintained version had drifted to 21 entries against 32 files, and that gap already shipped a bug: `appliance-repair-long-beach-ca` went out with 3 dead `tel:` links partly because it sat outside the list, so the suite's own phone-consistency test never ran against it.

## External link check (monthly report, not a gate)

On the first run 30 of 32 failures were 403s from sites that block any non-browser client, so reporting them would bury the real ones.

**Open a reported link in a browser before touching the article.** A 404 in the report is a lead, not a verdict: the first two runs reported two fda.gov pages as 404 that open normally for a reader (fda.gov answers the checker with 404), and those two working sources were nearly replaced.

## Critical technical patterns

The old per-page inline dropdown/drawer/FAQ scripts and the `<!-- DROPDOWN_JS_INJECTED -->` sentinel were retired in PR-9 (#461).

The script also skips every gitignored file (`git check-ignore`): before that, gitignored scratch previews under `.audits/redesign-preview/` were published as two live sitemap URLs by the #1016 rebuild and Google reported them as 404.

**Verify a rebuild functionally, never by file count.** A `.pf_fragment` is compressed binary and greps as noise, which produced a false "not indexed" reading during PR #699; query 3-4 terms in the browser against `pages/blog.html` and confirm the results resolve to the right cards.

Until then the rule was documented but unchecked, and `pages/services.html` had quietly regressed: its hero loaded `hero-homepage.webp` while its only preload was for `shared.css`. Live coverage: 69 pages.

Live coverage: ~4,900 anchors across 173 pages, **0** baselined debt classes: P6-62 paid ten down on 2026-08-21 and P6-50 (PR #811, 2026-09-04) the last two (`.hero-rating`, `.brand-pill`), so the sweep now runs with an empty baseline. The sweep is ~11s.

> ⚠️ **It is a browser measurement, and it must stay one.** This gate was first written as a static `content-integrity` check that parsed each page's CSS and computed `padding + border + line-box`. It was wrong in both directions at once. It reported **61 broken pages where the browser found 5**, because `.hub-cta-row` is a flex container whose default `align-items: stretch` was silently pulling the short `.btn-outline-white` up to the height of its sibling `.btn-white`, which does carry `min-height: 44px`. At the same time it was blind to `.hub-link`, `.blog-link`, `.job-card-link`, the Leaflet map controls and 574 unclassed anchors — most of the real debt — because it only understood bare single-class selectors. Rendered height depends on the whole cascade plus flex/grid layout, and no text scan resolves that. **Do not "simplify" this back into `npm test`.** The same conclusion is already recorded twice in this repo: the mobile-occlusion suite's own comment ("The behaviour is what matters, so measure the behaviour, everywhere") and the `contrast-aa` docblock, which defers its unresolvable `var()`/`rgba()` cases to in-browser probes in exactly this spec.

> **Measure after fonts load.** Inter loads late and fallback metrics are shorter, so a control near the boundary reads short before the swap and fine after. `404.html`'s button measures 43px pre-swap and 45px post-swap; without the `document.fonts.ready` wait the P6-61 proof run reported 11 findings on the first pass and 10 on the retry, from that one button.

> **It measures the HIT AREA, not the box.** Three card patterns here put the tap target on the card rather than the label, via `::after { position: absolute; inset: 0 }` over a positioned card: `.blog-link`, `.job-card-link`, `.read-more`. Their own boxes are 15–35px while the real target is 327×498, 311×378 and 327×704. The sweep walks to the positioned ancestor — and still **fails when that ancestor is missing or too small**, rather than exempting the class outright. That distinction is load-bearing: it is what caught the 7 `pages/blog/*.html` category pages, which had copied the card markup without `position: relative` or the overlay, leaving identical-looking cards card-clickable on the blog index and a 15px text link everywhere else (P6-62).

> **`display: inline` does NOT blanket-exempt.** It exempts a link in a run of text (WCAG 2.5.8), except for known discrete controls (`.footer-links`, `.nav-links`, `.nav-drawer`, `.sticky-mobile-bar`). The blanket version shipped a false negative: `.footer-links a` on all 75 articles rendered 15px AND `display: inline`, and the gate called them clean. Breadcrumbs are exempted by name, because `.breadcrumb` is a flex container and its links therefore never compute as inline.

**Accessibility rules (axe-core), sampled pages** — since 2026-11-22 the functional suite (`npm run test:functional`) runs the axe-core rules engine through `@axe-core/playwright` (a devDependency, MPL-2.0) on eight pages, one per template: the homepage, a service hub, a brand hub, a city hub, an article, the blog index, the testimonials page and the contact page, each at 1440x900 and 375x812. It reuses the Chromium the suite already has, so CI needs no extra install step; the eight tests take about 4 seconds each and run in parallel. It fails on any `serious` or `critical` violation not listed in `test/axe-baseline.json`, which is a ratchet keyed by page and rule id (never by element count, so a new review or blog card does not move it): an entry the page no longer violates also fails, so the file can only shrink.

On the day it was added seven of the eight pages were clean and the baseline held one entry (`label-content-name-mismatch` on the blog "Load more" button). That entry was fixed and removed on 2026-11-23, so the baseline is empty.

## Article date exemption precedents (moved 2026-12-16)

Original full text of the AGENTS.md "Exception — site-wide chrome / template rollouts" paragraph, kept verbatim for the precedent record. The operative rule stays in AGENTS.md.

**Exception — site-wide chrome / template rollouts.** A change that only restamps shared chrome on every page (the injected footer / nav / head partials via `scripts/build/inject-partials.js`, or the shared interaction JS via `scripts/build/inject-site-js.js`) does **not** bump article `modified_time` / `dateModified`, even though it alters the rendered footer/nav DOM or removes inline scripts. `modified_time` signals *article content* freshness; marking dozens of articles "modified today" for a global chrome/infra change is a misleading freshness signal to search engines. Such PRs MUST state this exemption in the description and link to this rule. Owner-confirmed precedents: PR-5 footer partial injection (#457, 2026-05-31); PR-9 site.js interaction-JS extraction (#461, 2026-06-01); the article in-text link colour rollout (2026-10-04), a single colour-only CSS rule (plus a comment) added to 46 articles' inline styles that turned browser-default blue body links brand ember with no content change. The owner extended the exemption to that styling-only template change explicitly; it covers inline-CSS rollouts that change no text, link, image or schema, not any other article edit. A further owner-confirmed precedent (2026-10-06, PR #865) extends it to accessibility-only changes to shared chrome: `role`/`aria-*` attributes and an `aria-hidden` wrapper on the sticky Call/Book bar, with no visible text, link, image or schema change. Owner-confirmed 2026-10-25 (PR #904): invisible accessibility markup outside the chrome partials is covered too, namely wrapping existing article content in a `<main id="main" tabindex="-1">` landmark plus inline focus and skip-link CSS, alongside a skip link added through the nav partial. The test is unchanged: nothing a reader sees in the article body, no link destination, image or schema changes. Owner-confirmed 2026-11-11 (the "Book" to "Request" wording change): renaming booking button and link labels, including the call-to-action buttons inside article bodies, from "Book ..." to "Request ..." does not bump article dates either. It changes a button label on every page at once and updates no article content; sentences, titles, meta descriptions and schema were deliberately left alone. Since that change the standard labels are "Request a Repair" (header, drawer, footer, page buttons) and "Request Repair" (sticky mobile bar); do not reintroduce "Book a Repair", "Book Online" or "Book Now" as a button label. Owner-confirmed 2026-12-15 (the YouTube `sameAs` PR): adding a business-owned profile URL to the Organization `sameAs` list on every page, articles included, does not bump article dates; it is a hidden publisher-schema line repeated site-wide, not article content. Owner-confirmed 2026-12-16 (the areaServed unification PR): re-stamping the shared LocalBusiness `areaServed` list on every page, articles included, does not bump article dates; it is hidden business schema repeated site-wide, not article content. Owner-confirmed 2026-12-17 (the T2 article colour rollout PR): renaming the answer-box label "Quick answer for AI search:" to "Short answer:" on the 19 articles that carried it does not bump article dates; the label was crawler-aimed meta-copy and the answer text is unchanged. PRs #900 (button font) and #903 (FAQ focus ring) declared this exemption themselves and are not owner-confirmed precedents. (Distinct from the cosmetic-href exemption, which requires zero DOM change; this one explicitly permits the chrome DOM change.)
