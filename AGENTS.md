## Operating Principles

Only the points not already covered elsewhere in this file (owner import, 2026-08-08).

- **Be candid, and challenge weak assumptions.** Distinguish what you have **verified** from what is
  merely plausible, in your own claims first. "Verified" means a command exited 0, a measurement was
  taken, or a primary source was read — not that it looks right and nothing contradicted it.
  Say "unconfirmed" rather than softening it into a confident sentence.
- **Ask only when a decision is materially ambiguous, risky, or requires approval.** Otherwise decide,
  act, and state the assumption you made. Blocking on a question you could have answered yourself is
  as much a failure as guessing on one you could not.
  This governs **execution-level** decisions, not the plan itself: "Plan Mode Default" and Task
  Management step 2 still require a check-in on the plan before implementing a non-trivial task.
  Agree the shape of the work once; do not then ask about every step inside it.
- **Preserve unrelated work.** Never take destructive, production, or external actions beyond what was
  authorized. Before any command that overwrites or discards (`git checkout -- .`, `git reset --hard`,
  force-push, overwriting a file you have not read), confirm what it would destroy. This applies to
  subagents, which share this working tree.

---

## Workflow Orchestration

### 1. Plan Mode Default
- Enter plan mode for ANY non-trivial task (3+ steps or architectural decisions)
- If something goes sideways, STOP and re-plan immediately
- Use plan mode for verification steps, not just building
- Write detailed specs upfront to reduce ambiguity

### 2. Subagent Strategy
- Use subagents liberally to keep main context window clean
- Offload research, exploration, and parallel analysis to subagents
- For complex problems, throw more compute at it via subagents
- One task per subagent for focused execution

### 3. Self-Improvement Loop
- After ANY correction from the user: update tasks/lessons.md with the pattern
- Write rules for yourself that prevent the same mistake
- Ruthlessly iterate on these lessons until mistake rate drops
- Review lessons at session start for relevant project

### 4. Verification Before Done
- Never mark a task complete without proving it works
- Diff behavior between main and your changes when relevant
- Ask yourself: "Would a staff engineer approve this?"
- Run tests, check logs, demonstrate correctness
- **Preserve the original goal and constraints, and finish authorized work end to end.** Scope that
  quietly narrows mid-task is an unreported failure. If part of the work turns out to be blocked,
  complete everything else and say explicitly what you left out and why

### 5. Demand Elegance (Balanced)
- For non-trivial changes: pause and ask "is there a more elegant way?"
- If a fix feels hacky: "Knowing everything I know now, implement the elegant solution"
- Skip this for simple, obvious fixes -- don't over-engineer
- Challenge your own work before presenting it

### 6. Autonomous Bug Fixing
- When given a bug report: just fix it. Don't ask for hand-holding
- Point at logs, errors, failing tests -- then resolve them
- Zero context switching required from the user
- Go fix failing CI tests without being told how

---

## Task Management

1. **Plan First:** Write plan to tasks/todo.md with checkable items
2. **Verify Plan:** Check in before starting implementation
3. **Track Progress:** Mark items complete as you go
4. **Explain Changes:** High-level summary at each step
5. **Document Results:** Add review section to tasks/todo.md
6. **Capture Lessons:** Update tasks/lessons.md after corrections

---

## Core Principles

- **Simplicity First:** Make every change as simple as possible. Impact minimal code.
- **No Laziness:** Find root causes. No temporary fixes. Senior developer standards.
- **Minimal Impact:** Only touch what's necessary. No side effects with new bugs. No unrelated edits,
  no unnecessary abstractions, and no low-signal tests that add runtime without adding confidence.

# Appliance Repair Website

Static HTML website for an appliance repair service. No framework and no CSS build for page styling — styles live in `shared.css` plus small per-page `<style>` blocks. Tailwind was removed in 2026-05; `npm test` fails on any mention of it in .html, .css or package.json.

**Production domain:** `https://fixappliancesfast.com/`
**Public business name:** Universal Appliances Repair
**Legal name:** Universal Appliances Repair Group Inc.

## Commands

Scripts are listed in `package.json`; `npm start` serves via `test/serve.js` (analytics off). Each drift check in `npm test` prints the command that fixes it. Job photos: `docs/job-photo-import.md`.

## Architecture

### Page types

| Type | Location | Purpose |
|------|----------|---------|
| Homepage | `index.html` | Main landing, conversion-focused |
| Static pages | `pages/about.html`, `pages/services.html`, etc. | Standard site pages |
| Per-appliance hub | `pages/<appliance>-repair-orange-county.html` | SEO hubs per appliance type |
| Per-brand hub | `pages/<brand>-appliance-repair-orange-county.html` | Luxury/premium brand hubs |
| Per-city hub | `pages/appliance-repair-<city>-ca.html` | Local SEO city landing pages |
| Blog listing | `pages/blog.html` (+ category pages under `pages/blog/`) | Article index with cards |
| Articles | `articles/article-*.html` | Individual SEO blog posts |

### Data

`data/testimonials.json` is the canonical source for all customer review TEXT. `pages/testimonials.html` is **hand-maintained, not generated**: the displayed review cards are a curated subset of the JSON pool (with per-card review photos and ordering not derivable from the JSON), so add or edit cards directly.

Review counters live in `_meta.sources.google` of `data/testimonials.json` (`totalReviewsOnListing`, `publishedCount`, `capturedCount`); the header of `scripts/build/sync-review-counts.js` defines them. The weekly publish batch procedure lives only in `tasks/runbook-weekly-review-batch.md` (gitignored): read it before running a batch and never archive it.

### Shared chrome (partials)

The site footer and nav are single-sourced as partials (`partials/footer.html`, `partials/nav-main.html` for root + `pages/` + `pages/blog/`, `partials/nav-article.html` for `articles/`) and stamped into every page at build time by `scripts/build/inject-partials.js` (depth-aware: `root → pages/`, `pages/ → ""`, `pages/blog/ → ../`, `articles/ → ../pages/`).

The shared **interaction JS** (nav drawer, nav dropdown, FAQ accordion, the capped job grid's "Show all" button) is single-sourced in `/site.js` — one defer-loaded file, feature-detected and idempotent, safe to load on every page. The FAQ accordion wires only `<button class="faq-q">` rows and deliberately leaves the static, always-open `<div class="faq-q">` lists in 17 older articles alone (no `aria-expanded`, no click handler). Page-specific singletons (blog search filter, testimonials filter) intentionally remain inline; so does the gallery's `?city=` filter on `pages/recent-repairs.html`, which has no chip row by design.

### Blog search (Pagefind)

`pages/blog.html` search is powered by **Pagefind** full-text search over article bodies (`pagefind/`, a committed static index). Do not simplify `scripts/build-search-index.js` into deleting `pagefind/` before the run: it builds in a temp directory and swaps it in only after pagefind exits 0. `pagefind/` is committed output (like `sitemap.xml`); `.nojekyll` at the repo root keeps GitHub Pages from touching it.

When copying a card onto `pages/blog/<cat>.html` (required by `build:blog-counts --check`), use `../../` paths.

### Scripts

- `scripts/oneoff/` — historical, already-run one-off scripts, kept for provenance (see its README). None are npm-wired.

Never baseline a new or redesigned hub in `test/hub-redesign-baseline.json` or `test/jobs-lead-baseline.json`; follow the rule. Both baselines may only shrink. `test/formspree-guard.js` fails any spec `test()` block that references the contact-form submit without first stubbing `**formspree.io/**` with `page.route`. It is a text scan, not a JS parser, so a selector assembled at runtime (string concatenation, template interpolation of a variable, or a helper function returning the selector) never appears as one contiguous quoted literal and is a stated, undetected gap. `CITY_HUBS` in `test/functional.spec.js` is derived from the filesystem with an anchored regex (luxury pages contain city names as substrings): do not reintroduce a literal list. `PREMIUM_HUBS` and `BRAND_HUBS` stay explicit lists on purpose — those pages take different assertions.

### External link check (monthly report, not a gate)

`test/links.js` checks internal links only and skips every `http(s)` href, so a dead outbound link (a manufacturer page, a cited source, a parts site) is invisible to `npm test`. `.github/workflows/link-rot.yml` runs lychee on outbound links monthly and on demand (config: `.github/lychee.toml`). **It is a report, never a merge gate for site changes**: other sites fail for reasons unrelated to a PR here, so do not add it to "Validate site" or make it a required check.

What it does not tell you, stated rather than implied: the site's own domain is excluded (internal targets are `test/links.js`'s job, and a PR's new pages are not live yet); the footer profile links (Google Maps, Yelp, Instagram) are excluded because those hosts refuse automated clients; and **403 and 429 are accepted, meaning "not reported", not "verified"**. A link that is gone answers 404, 410, a 5xx or fails to resolve, and those are reported. **Open a reported link in a browser before touching the article.** A 404 in the report is a lead, not a verdict. If a host answers the checker with a false 404, exclude it in `.github/lychee.toml` with the date and the run id.

## Critical technical patterns

**Content timestamps (ISO 8601 with offset)** — every Google-consumed *content* timestamp must be full ISO 8601 with a timezone offset, `YYYY-MM-DDT00:00:00+00:00` (UTC, not PDT `-07:00`). **Exception:** `Review.datePublished` is intentionally left as reduced-precision (`YYYY-MM`) — GBP only exposes "N months ago", so adding a fake day/time would fabricate precision; the CI check skips Review nodes. See also the "Article modified_time" standing rule.

**Business service area (`areaServed`)**: the shared LocalBusiness `areaServed` list is single-sourced from `pages/service-areas.html` (whose list check 22 ties to its city cards); `npm run build:area-served` stamps it onto every page and `npm test` fails on drift. Add a city by adding its card and list entry on service-areas.html, then run the build.

**Sitemap**: never hand-edit `sitemap.xml`; `npm run build:sitemap` regenerates it. `npm test` fails when a page is added, removed or renamed without a rebuild, but not on a hand-edited `<lastmod>`.

**Search index**: on any PR that adds, removes or renames an article, run `npm run build:search` and commit `pagefind/`; `npm test` fails only when the article count differs from the index. Never hand-edit anything under `pagefind/`. Because the build now replaces the directory wholesale, expect the diff to contain deletions as well as additions, and expect a rename or a content edit to churn chunks for articles you did not touch: the hashes are content-derived. Stage it with an explicit `git add pagefind`. **Verify a rebuild functionally, never by file count:** query 3-4 terms in the browser against `pages/blog.html` and confirm the results resolve to the right cards.

**Em dashes** are banned in all editorial copy (verbatim customer review text is exempt); `npm test` enforces it on HTML pages, partials and `llms.txt`. En dashes (Mon–Sat) are allowed.

**CSS background-image heroes** (hub pages) need a matching `<link rel="preload" as="image">` in `<head>`; `npm test` enforces it and `scripts/add-hero-preload.mjs` backfills.

**Mobile tap targets (44px)** — every discrete clickable control must be at least 44px tall on a phone. Enforced by the tap-target sweep in `test/functional.spec.js` (CI), ratcheted against `test/tap-target-baseline.json`, which may only shrink.

> **The tap-target gate is a browser measurement and must stay one.** Do not simplify it back into a static `npm test` check: rendered height depends on the cascade plus flex/grid layout.
>
> **`display: inline` links are exempt only in running text:** links in `.footer-links`, `.nav-links`, `.nav-drawer` and `.sticky-mobile-bar` are always measured; `.breadcrumb` links are exempt by name.
>
> **Known gaps, stated rather than implied:** `<a>` only — `<button>` is not covered, so `pages/testimonials.html`'s filter pills (P6-53) sit outside this gate; `display: inline` links are exempt per WCAG 2.5.8 and P6-50; and it checks height only, not WCAG 2.5.8's 24×24 both-axes rule.

**Accessibility (axe-core)**: the functional suite runs it on `AXE_PAGES` (`test/functional.spec.js`) and fails on serious or critical findings missing from `test/axe-baseline.json`, which may only shrink. Do not add an entry to silence a new failure; fix the markup. It covers what the contrast and tap-target gates cannot see: accessible names, roles, ARIA validity, labels, duplicate ids, image alternatives.

> **Known gaps, stated rather than implied:** it is a sample, so a defect on one un-sampled page is not caught (the bet is that chrome and card components are stamped or copied, so a template defect shows on its sample page); `moderate` and `minor` findings such as heading order and landmark rules are not reported; third-party frames are skipped; and axe reads the DOM as loaded, so open menus, the photo lightbox and form error states are not exercised. To add a page, append it to `AXE_PAGES` in `test/functional.spec.js`.

**Inline CTA paragraph links** — any `.inline-cta` block must define `.inline-cta p a` before `.inline-cta a` to prevent paragraph links from inheriting button styles.

## Rules (on-demand skills)

**Full discovery
table, per-skill trigger conditions, and the mandatory manual-read requirement for
non-Claude agents live in the "Workflow Library" section below (see its "Rule Skills"
subsection); read that section, not just this pointer.** A handful of the flat, highest-risk
prohibitions from these files were additionally promoted into `.claude/hooks/session-start.mjs`,
which loads automatically on every Claude Code session.

## Active plans (tasks/ — gitignored, local)
- `tasks/backlog.md` — single source of truth for all open work: exhaustive, so nothing is lost, but
  not prioritized and not re-verified. For *what to do next*, read `tasks/priorities.md`
  below, which is a re-measured subset of this file.
- `tasks/lessons.md` — patterns learned from corrections; review at session start
- `tasks/priorities.md`: owner-approved three-tier view of the backlog; read it before proposing work and reconcile any item against `git log` before starting it, since past rounds found it wrong.
- `tasks/todo.md` — the per-task working plan required by Task Management step 1. It is recreated per
  task; when its work is fully merged it moves to `tasks/archive/` under a distinguishing dated name,
  so a stale one never shadows the next task.
- Completed plans live in `tasks/archive/` (see its README).

## Search and analytics data sources

**This project uses no third-party SEO tool.** There are exactly two sources of truth for search and
traffic data, and both are read by a human from a browser UI:

| Data | Source |
|---|---|
| Impressions, clicks, CTR, position, queries, pages, device split, indexing status | **Google Search Console UI** |
| Sessions, events (`phone_click`, `contact_form_submit`, `book_repair_click`, ...), traffic sources | **Google Analytics 4 UI** |

Owner decision, 2026-08-20: do not use Ahrefs or any keyword-volume or backlink tool; both Ahrefs MCP servers are denied in `.claude/settings.json`.

**Consequences to plan around, all previously learned the hard way:**
- Any task needing search data is read from the **GSC UI in a browser** and saved to
  `tasks/evidence/<pull-date>-<topic>.csv` (gitignored). Budget for that; it is not an API call.
- **GSC URL parameters: the exact page filter works, the substring one does not.** Corrected
  2026-08-20 by running two full diagnosis pulls (D-1, D-2) entirely from URLs. These work:
  `page=!https://fixappliancesfast.com/...` (the `!` prefix means exact match), `country=usa`,
  `num_of_days=28`, `metrics=CLICKS,IMPRESSIONS,CTR,POSITION`, `breakdown=country`,
  `breakdown=device`. Two traps: `page=*substring*` silently matches nothing, returning an empty
  report that reads like a zero-traffic finding; and `breakdown=searchAppearance` is not accepted
  and silently falls back to the query table, so confirm which tab you actually landed on before
  reading numbers off it.
- **Always apply `country=usa` before drawing a conclusion about a page's value.** This bans
  *concluding* from unfiltered numbers, not *pulling* them: an all-countries view is still the right
  first step for diagnosis and is how the discrepancy in the next bullet was spotted at all. Pull
  both, conclude from the filtered one. The business serves Orange County, LA
  County and Riverside County, plus Chino and Chino Hills in San Bernardino County, and nothing outside Southern California, so non-US impressions can never become a lead, and an unfiltered figure can overstate a page's value by an order of magnitude.
- **A page-filtered summary card can disagree with its own breakdown tables** (cause unknown). Prefer the breakdown sum or a `country=usa` figure when they differ, and say which one you used.
- Keyword validation for new content falls back to the `/seo-blog` Phase 0 WebSearch method (SERP
  composition and competitor reading), not to a volume figure. Say so when you use it.
- Never write a volume, difficulty, or Domain Rating number into a plan. There is no source for one.

## Logs
- `logs/CONTENT_LOG.md` — running log of every `/seo-blog` run: articles created, PRs, commits, workflow changes
- `logs/HUB_LOG.md` — running log of every `/seo-hub` run: hub pages created, PRs (open for owner review), outstanding placeholder items
- `logs/AUDIT_LOG.md` — quarterly SEO audit results: auto-fixes applied, items needing human review
- `.claude/history/`: incident stories and provenance moved out of AGENTS.md, the skills and the agent files; read for background, never as instructions.

## Scheduled Automation

> **⏸ BOTH ROUTINES PAUSED 2026-07-10 (owner decision).** Autonomous publishing is deferred — both
> triggers below are set `enabled: false`. They still exist (manage via `RemoteTrigger`, not the
> claude.ai UI — they were created via API and don't appear in the UI list). **Do not assume articles
> are being published on a schedule.** Re-enable with `RemoteTrigger action:update body:{"enabled":true}`. Full
> write-up + the GitHub Actions plan: `tasks/archive/cross-llm-workflow-portability-plan-2026-07-10.md` §6b (residuals also tracked in `tasks/backlog.md` P6-5).
>
> Cloud routine runs lose their `logs/` entries: `logs/` is gitignored and the runner's clone is discarded, so the PR and the summary email are the record of a cloud run.

### Content publishing — `/seo-blog` — ⏸ PAUSED
When enabled, runs **Mon/Wed/Fri at 6 AM Pacific (13:00 UTC)**. Autonomous: research → propose → write → test → review, then auto-merge only after CI "Validate site" is green on the PR head AND `/review` returns `✅ APPROVED`.

- **Routine ID:** `trig_015WszAyFWDSSsyfP9GF7F2u` (recreated 2026-06-03; the prior `trig_01ApQaWZG9LhY6jsp8tbxn8D` was found deleted — the trigger list was empty, so autonomous runs had silently stopped)
- **Manage / disable:** https://claude.ai/code/routines/trig_015WszAyFWDSSsyfP9GF7F2u
- **What it does:** Phase 0 web research, auto-selects topic 1, creates 1 article per run, runs tests, reviews, **merges only after CI "Validate site" is green on the PR head and `/review` returned `✅ APPROVED`**, logs in `CONTENT_LOG.md` (lost on cloud runs, see above)
- **Config:** model `claude-sonnet-4-6`; Gmail connector attached (Phase 12 summary email). If autonomous runs stop again, first check the routine still exists via `RemoteTrigger {action:"list"}` — a 404/empty list means it was deleted.
- **DST note:** cron is fixed in UTC (13:00 UTC = 6 AM PDT, 5 AM PST); adjust it on re-enable if the local hour matters.

### Quarterly SEO audit — `/seo-audit` — ⏸ PAUSED
When enabled, runs **1st of Jan, Apr, Jul, Oct at 6 AM Pacific (13:00 UTC)**. Audits all articles, auto-fixes schema/meta gaps, opens a PR with a report of flagged items.

- **Routine ID:** `trig_01ACtLHhzTt8XnwP5udBX3Fv` (recreated 2026-06-03; prior `trig_01Sh3FPw2RJwrnSPXG3KjnrD` was deleted alongside the content routine)
- **Manage / disable:** https://claude.ai/code/routines/trig_01ACtLHhzTt8XnwP5udBX3Fv
- **What it does:** scans all `article-*.html` for schema, OG tags, image dimensions, content quality; auto-fixes with `scripts/add-seo-improvements.js`; opens a PR with audit report — **does not merge** (needs owner review of flagged items)
- **Audit log:** `logs/AUDIT_LOG.md`

## Standing Rule — Impeccable for UI/UX Work

Any PR touching `.html` or `.css` files **must** run the impeccable gate — the full `/impeccable critique` — on every changed page before the PR is created. Fix all FAIL items. State the critique's `??/40` score in the PR description, and say so if the run was degraded.

**Never run two `test/serve.js` processes on port 8788 at once.** For ad-hoc measurements use `PORT=<n> node test/serve.js`; if a functional run fails with `net::ERR_CONNECTION_REFUSED`, check for a competing 8788 process.

**Preview the site only through `test/serve.js` (`npm start`).** Any other static server reports views and clicks to production GA4 as `localhost`; `serve.js` sets `ga-disable-G-TSFHKJ6ZEK`.

**`/impeccable critique` and `detect.mjs` are not the same thing and must never be reported as if they were.** `critique` is the gate: an LLM-driven review that emits the `??/40` score (10 Nielsen heuristics × 4 points) the PR template asks for, and which runs `detect.mjs` internally as its Assessment B. `detect.mjs` is that deterministic scanner alone — the same engine behind the per-edit hook. The detector is a *component* of the gate, not a substitute for it.

**Every such PR runs the full `critique`. There is no lighter tier** (owner decision, 2026-08-20). The former "`detect.mjs` alone is enough for a copy-only diff" exemption is **retired** — do not reinstate it, and do not reason your way back to it for a diff that looks too small or too invisible to matter. The exact wording to put in the PR is in `.claude/skills/git-workflow/SKILL.md` ("UI/UX Development Requirement").

**One owner-defined page-level exception (2026-11-03, PR #940): pages changed only by the review-count sync.** It narrows the "every PR, no exceptions" wording around it to exactly this case. A changed page needs no critique of its own only when both tests pass, and the reviewer re-runs them rather than taking the PR's word: (1) `node scripts/build/sync-review-counts.js --check` exits 0 on the branch (it also runs inside `npm test`); (2) `git diff -U0 master...HEAD -- <page>` shows nothing but a review-count number changing, on a surface `scripts/build/sync-review-counts.js` writes, to the value of `_meta.sources.google.publishedCount` in `data/testimonials.json`. Any other changed character on the page, including a word, punctuation, markup or the sentence around the number, puts that page back in scope. The PR must still critique every page with any other change, plus **one representative count-only page from the same diff** (`index.html` by default), run after the last edit, and its description must name the exemption, the sample and the sample's score. It exempts pages, never a PR: a review batch still runs the full critique. Nothing else qualifies, however small, apart from the other owner-defined exceptions below (button-label rename, `sameAs` profile URL, `areaServed` sync).

**Second owner-defined page-level exception (2026-11-11, PR #967): pages changed only by a scripted button-label rename.** PR #967 renamed booking button and link labels from "Book ..." to "Request ..." on 177 pages, one word per changed line. A changed page needs no critique of its own only when both tests pass, and the reviewer re-runs them rather than taking the PR's word: (1) `git diff --numstat master...HEAD -- <page>` shows equal insertions and deletions; (2) `git diff -U0 master...HEAD -- <page>` shows nothing but the text of an existing button, link or step-heading label changing, with no markup, attribute, class, sentence, title, meta or schema change. Any other changed character puts that page back in scope. The PR must critique **one page per template the label sits in, four at minimum (the homepage, one service hub, one city hub, one article)**, run after the last edit, and its description must name the exemption, the sample and each sample score. Like the review-count exception it exempts pages, never a PR, and it does not cover a label that is new, moved, restyled or resized by anything other than its own text.

**Third owner-defined page-level exception (2026-12-15, the YouTube `sameAs` PR): pages changed only by adding the YouTube channel to the Organization `sameAs` list.** The `sameAs` block is hand-written on every page (171 tracked pages on 2026-12-15), so adding a profile URL touches every page without changing anything a visitor sees. A changed page needs no critique of its own only when both tests pass, and the reviewer re-runs them rather than taking the PR's word: (1) `git diff --numstat master...HEAD -- <page>` shows 2 insertions and 1 deletion; (2) `git diff -U0 master...HEAD -- <page>` shows nothing but the existing last `sameAs` entry gaining a trailing comma and one new `sameAs` URL line after it, inside a JSON-LD block. Any other changed character puts that page back in scope. The PR must critique **one page per template the block sits in (the homepage, one service hub, one city hub, one article)**, run after the last edit, and its description must name the exemption, the sample and each sample score. It exempts pages, never a PR, and covers only a profile URL for an account the business owns.

**Fourth owner-defined page-level exception (2026-12-16, the areaServed unification PR): pages changed only by `scripts/build/sync-area-served.js`.** The shared LocalBusiness `areaServed` list is hand-copied on every page, so re-stamping it touches every page without changing anything a visitor sees. A changed page needs no critique of its own only when both tests pass, and the reviewer re-runs them rather than taking the PR's word: (1) `node scripts/build/sync-area-served.js --check` exits 0 on the branch; (2) `git diff -U0 master...HEAD -- <page>` shows nothing but lines inside the LocalBusiness `areaServed` array of a JSON-LD block. Any other changed character puts that page back in scope. The PR must critique **one page per template the list sits in (the homepage, one service hub, one city hub, one article)**, run after the last edit, and its description must name the exemption, the sample and each sample score. It exempts pages, never a PR.

**A degraded critique does not satisfy this gate.** `.agents/skills/impeccable/reference/critique.md` (the committed copy — cite that one, not `~/.claude/…`, so the rule is verifiable from a clone; lines 8 and 35 were checked to be byte-identical in both builds) requires Assessment A and B to run as two isolated sub-agents whenever a sub-agent tool is exposed, and requires a `⚠️ DEGRADED: single-context` banner otherwise. The legitimate triggers are exactly two, both from that file: no sub-agent/Task tool is exposed in the session, or — on harnesses that ask — the user declined. Neither describes a controller choosing not to spawn them; the file says outright, *"It does not mean inconvenient."* When dispatching the critique to a sub-agent, never paste a no-subagents instruction into its prompt: that contract belongs to *implementer* agents, and pasted into a critique agent it manufactures the degradation itself. Report a degraded score as degraded, or re-run it properly.

The impeccable design system is in `.agents/skills/impeccable/`. Context (brand, colors, typography) is in `PRODUCT.md` and `DESIGN.md` at the project root.

- The detector's `em-dash-overuse` rule fires only at 5 or more em dashes, but `npm test` (`test/html-integrity.js`) fails on any em dash in an HTML page, partial or `llms.txt` (review quotes exempt), so no manual grep is needed.

**Keeping impeccable current (check periodically, ~monthly).** The skill is committed here (a clone-based runner / CI / a fresh machine has no access to a machine-global `~/.claude/skills/` copy, so committing it is deliberate — same portability reasoning as the `.claude/commands` library). It is a published package that ships new versions, so it drifts. To check + update:
- **Check for updates:** `npx impeccable check` — but run it from a **neutral directory** (e.g. your home folder), NOT inside this repo. The `check`/`update`/`install` commands scan for and prefer an existing project copy, so run inside the repo they target `.agents/skills/impeccable/` (which is fine for `update`, wrong for a global install).
- **Update the committed copy:** run `npx impeccable update` **inside the repo** (it bumps `.agents/skills/impeccable/`), then commit the skill dir. Note: `update` may rewrite the committed per-edit hook configs (`.codex/hooks.json`, `.claude/settings.json`) — keep OUR versions, which invoke the hook via the relative path `.agents/skills/impeccable/scripts/hook.mjs` (portable). If `update` swaps in a machine-global absolute path, restore the relative one. Land it as its own PR.
- A machine-global install (`npx impeccable install --global --providers=.claude`, run from a neutral dir) is for auditing **other** projects.
- Where the committed copy sits and how `/impeccable` resolves: (a) The committed copy is at `.agents/skills/impeccable/`, which Claude Code does not scan, so it is not a project *skill* at all: it is reachable only by explicit file path, from the `settings.json` PostToolUse hook and from the `node .agents/skills/impeccable/scripts/*.mjs` calls in the PR gate. What makes `/impeccable` resolve as a slash command is a **separate user-global install** at `~/.claude/skills/impeccable/`. (b) The precedence is backwards: `code.claude.com/docs/en/skills` states enterprise overrides personal and **personal overrides project**, so even a properly-placed project copy would lose to the global one.
  - **Consequences to plan around.** On a fresh clone or a cloud/routine run with no global install, the impeccable *scripts* still work and the *slash command does not exist*. And the two copies on this machine are **different provider builds at the same version 3.9.1**: the committed one is the Codex/GPT variant (it reads "GPT is capable of extraordinary work" and uses the `$impeccable` prefix), the global one is the Claude variant, and every SKILL.md, reference and script file differs between them. A `/impeccable critique` run on this machine therefore reads Claude reference files while executing Codex scripts.
  - **Unresolved:** whether to commit the Claude variant, move it under `.claude/skills/`, or accept the split. Decide before relying on `/impeccable` in a cloud run.

## Standing Rule — PR on Every Change
Any request that results in a code or file change must go through the full workflow:
branch → commit → PR → **all three tests** → review → merge. No exceptions, even for small edits. Workflow phases that need a local artifact, such as the demo screenshots in /seo-blog and /seo-hub, may run that one command; the merge evidence is still the CI run.

**Three required tests — all must pass before merge.** CI runs them: the "Validate site" job (`.github/workflows/deploy.yml`) runs all three on every PR into master and again on master before deploy. **Owner rule (2026-11-04): do not run them locally when CI runs them.** Push, open the PR, wait for "Validate site" on the PR's head commit, and cite that run (URL or id plus the head SHA) in the test checklist; after a fix commit, the new CI run on the new head is the re-run. Local runs are for targeted checks while developing (one `--grep` subset for a new test, say) or for when CI is unavailable:
```
npm test                 # static checks (package.json lists them)
npm run screenshot       # Playwright batch screenshots
npm run test:functional  # Playwright functional suite
```

## Standing Rule — Article modified_time on Every Edit

Whenever any file in `articles/` is edited — content, meta tags, images, links, or schema — update **both** of these fields to today's UTC date timestamp before committing:

1. `<meta property="article:modified_time" content="YYYY-MM-DDT00:00:00+00:00" />`
2. `"dateModified": "YYYY-MM-DDT00:00:00+00:00"` in the JSON-LD Article schema block

Both must match exactly, including the `T00:00:00+00:00` UTC offset. Applies to every edit, even one-liners. Do NOT change `article:published_time` or `datePublished`.

When the content change is substantive (not just metadata), also update the matching blog card date in `pages/blog.html` to `Updated [Month YYYY]`.

**The article's visible hero byline is derived from its BLOG CARD, not from `dateModified`.** Six articles carry an `Originally published … · Updated [Month Year] by the Universal Appliances Repair Team` line in the hero. Do NOT edit it by hand: run `npm run build:article-bylines`, which sets the "Updated" half from that article's `.blog-date` / `.featured-date` on `pages/blog.html` (and the "Originally published" half from JSON-LD `datePublished`, which never moves). `npm test` runs `sync-article-bylines --check` and fails on drift.

⚠️ **Do not "simplify" the byline syncer to read `dateModified`:** it also bumps on schema, meta and chrome edits, so byline and card deliberately differ (see the header of `sync-article-bylines.js`).

The card on `pages/blog.html` remains the hand-maintained source of truth, per the line above; the byline follows it. **This is a proxy, not a proof.** Nothing verifies the card itself against an article's real edit history, so freshness still rests on a human judging "substantive" correctly at edit time. The syncer closes the byline-vs-card gap; it does not make freshness self-verifying.

**Exception — cosmetic href-target changes.** A change that swaps only the target of an `<a href="…">` to an equivalent canonical URL (e.g., `/index.html` → `/`) and does not alter any rendered DOM, text, image, or schema field is exempt. Such PRs MUST state the exemption in the description. Precedent: the internal-link-canonicalization PR, 2026-05-25.

**Exception — site-wide chrome / template rollouts.** A change that only restamps shared chrome on every page (the injected footer / nav / head partials via `scripts/build/inject-partials.js`, or the shared interaction JS via `scripts/build/inject-site-js.js`) does **not** bump article `modified_time` / `dateModified`, even though it alters the rendered footer/nav DOM or removes inline scripts. `modified_time` signals *article content* freshness; marking dozens of articles "modified today" for a global chrome/infra change is a misleading freshness signal to search engines. Such PRs MUST state this exemption in the description and link to this rule. Owner-confirmed precedents: PR-5 footer partial injection (#457, 2026-05-31); PR-9 site.js interaction-JS extraction (#461, 2026-06-01); the article in-text link colour rollout (2026-10-04), a single colour-only CSS rule (plus a comment) added to 46 articles' inline styles that turned browser-default blue body links brand ember with no content change. The owner extended the exemption to that styling-only template change explicitly; it covers inline-CSS rollouts that change no text, link, image or schema, not any other article edit. A further owner-confirmed precedent (2026-10-06, PR #865) extends it to accessibility-only changes to shared chrome: `role`/`aria-*` attributes and an `aria-hidden` wrapper on the sticky Call/Book bar, with no visible text, link, image or schema change. Owner-confirmed 2026-10-25 (PR #904): invisible accessibility markup outside the chrome partials is covered too, namely wrapping existing article content in a `<main id="main" tabindex="-1">` landmark plus inline focus and skip-link CSS, alongside a skip link added through the nav partial. The test is unchanged: nothing a reader sees in the article body, no link destination, image or schema changes. Owner-confirmed 2026-11-11 (the "Book" to "Request" wording change): renaming booking button and link labels, including the call-to-action buttons inside article bodies, from "Book ..." to "Request ..." does not bump article dates either. It changes a button label on every page at once and updates no article content; sentences, titles, meta descriptions and schema were deliberately left alone. Since that change the standard labels are "Request a Repair" (header, drawer, footer, page buttons) and "Request Repair" (sticky mobile bar); do not reintroduce "Book a Repair", "Book Online" or "Book Now" as a button label. Owner-confirmed 2026-12-15 (the YouTube `sameAs` PR): adding a business-owned profile URL to the Organization `sameAs` list on every page, articles included, does not bump article dates; it is a hidden publisher-schema line repeated site-wide, not article content. Owner-confirmed 2026-12-16 (the areaServed unification PR): re-stamping the shared LocalBusiness `areaServed` list on every page, articles included, does not bump article dates; it is hidden business schema repeated site-wide, not article content. PRs #900 (button font) and #903 (FAQ focus ring) declared this exemption themselves and are not owner-confirmed precedents. (Distinct from the cosmetic-href exemption, which requires zero DOM change; this one explicitly permits the chrome DOM change.)

**Exception — related-card thumbnail sync.** Swapping a `.related-card` thumbnail to match the target article's upgraded real-photo hero, or correcting a related-card thumbnail's `alt` text alone (for example fixing a city misattribution), is a cross-linking-module change, NOT an article-content edit, provided nothing else on the host article changes. It does NOT bump `article:modified_time` or `dateModified` on the host article. Rationale: marking dozens of host articles as "modified today" because a card linking to a different article now shows a better photo, or now names the right city, is a misleading freshness signal to search engines, the same spirit as the chrome-rollout exemption. This exception covers only the related-card thumbnail itself (its image and its alt text); it does NOT cover the article's own hero image, captions, or schema, all of which still bump both timestamps. PRs in this sweep must state the exemption and cite this rule. Owner-confirmed precedents: thumbnail image swap, 2026-07-09; alt-text-only city-misattribution fix, PR #849 (2026-09-30, San Clemente oven photo).

## Standing Rule — UTF-8 Without BOM

All HTML files must be plain UTF-8, no BOM. When writing files programmatically on Windows:
- When using PowerShell 5.1, `[System.Text.Encoding]::UTF8` with `WriteAllText` adds a BOM — use `[System.IO.File]::WriteAllBytes` with bytes from `[System.Text.Encoding]::UTF8.GetBytes($content)` instead.
- After writing, verify first 3 bytes are not `EF BB BF`.

## Site-wide required files
`/robots.txt`, `/sitemap.xml` and `/llms.txt` (plain-text business summary for AI crawlers) must exist and be tracked; `test/policy-guards.js` (`required-files`) fails otherwise.

## Required on every new HTML page
Every new `.html` page needs the `G-TSFHKJ6ZEK` gtag loader as the first child of `<head>`, once; copy the block from `index.html`. The `ga-tag` check in `test/content-integrity.js` fails any nav-bearing page that breaks this.

## Skills (slash commands)
- `/seo-blog`: full SEO blog workflow for articles: research → propose → create → test → demo → iterate → PR → review → merge. Scheduled mode (Mon/Wed/Fri) auto-merges only after CI "Validate site" is green on the PR head AND `/review` returns `✅ APPROVED`.
- `/seo-hub` — full hub-page workflow for service and city landing pages. Same shape as `/seo-blog` but **interactive-only and never auto-merges** — hub pages always wait for owner review. Use this for the per-service and per-city hubs in `tasks/backlog.md`.
- `/seo-audit` — quarterly SEO audit: scan all articles, auto-fix schema/meta gaps, open PR with report
- `/pr` — generate and create a pull request for the current branch
- `/review` — review changed files before merging. **Must flag as FAIL if CI "Validate site" (which runs `npm run test:functional`) is not confirmed green on the PR's head commit; checks CI instead of re-running it. Must run the full `/impeccable critique` on any changed HTML/CSS page (no detector-only tier exists; pages covered by an owner-defined page-level exception (review-count sync, button-label rename, `sameAs` URL, `areaServed` sync) are checked through their critiqued samples, see the Impeccable standing rule), flag impeccable FAILs as merge blockers, and FAIL any PR that names a tool the author did not run or reports a degraded score as a clean one.**
- `/test`: the three test commands: `npm test` + `npm run screenshot` + `npm run test:functional`. Run it only when CI is unavailable or for a targeted local check, not to repeat a CI run; the merge evidence is CI "Validate site" green on the PR's head commit.
- `/impeccable` — design quality tool. Required before any PR that touches HTML or CSS. Fix all FAIL items before opening the PR. See `.agents/skills/impeccable/` for full documentation.
- `/visual-review` — Playwright MCP-driven deep visual check at desktop + mobile viewports, scoped to touched pages by default. Use after `/test` for any visual/CSS work; auto-invoked by `/seo-hub` Phase 5.
- `/social-post`: publish live job photos as posts, one job per morning at 8:00 AM Pacific: GBP (scheduled, Learn more with a GA4 tracking tag), Instagram (scheduled) and Yelp (photo with caption). Runs only when the owner asks, and publishes only after the owner approves the batch table. Platform rules: `.claude/skills/gbp-platform-policy/SKILL.md`.
- `/new-content` — lightweight scaffolder for a single article, hub page, or static page (no research, no test loop — use when you just need a stub)

### Workflow Library — cross-agent portability

The workflow definitions live as committed markdown in **`.claude/commands/*.md`**, and the rule content they follow in **`.claude/skills/*/SKILL.md`**. This file (`AGENTS.md`) is the tool-neutral hub; it is read natively by Codex, GitHub Copilot, Cursor, and Hermes, and is bridged into Claude Code via the root `CLAUDE.md` `@AGENTS.md` import.

**How each agent runs a workflow (e.g. the SEO blog workflow in `.claude/commands/seo-blog.md`):**

| Agent | How to invoke |
|-------|---------------|
| **Claude Code** | `/seo-blog` (native slash command; reads `.claude/commands/seo-blog.md`) |
| **OpenAI Codex** | Reads `AGENTS.md` natively. Prompt: *"Follow the workflow in `.claude/commands/seo-blog.md`."* |
| **Hermes** (Nous) | Reads `AGENTS.md` + `.hermes/` natively. Prompt: *"Execute `.claude/commands/seo-blog.md`."* |
| **Cursor** | Reads `AGENTS.md` natively. Reference `.claude/commands/seo-blog.md` in chat. |
| **Aider** | Start with `aider --read AGENTS.md`, then reference the command file. |

No tool-specific adapter files are required — every supported agent reaches the same committed
workflow + rule files through `AGENTS.md`.

#### Rule Skills (`.claude/skills/`): mandatory manual read for non-Claude agents

The six rule files (git-workflow, seo-content, mobile-design, testimonial-selection, gbp-platform-policy, trusted-sources) live as skills; Claude Code's Skill tool loads each on demand by matching its `description:` to the task.

They live under `.claude/skills/` because that is one of the few directories Claude Code scans (`code.claude.com/docs/en/skills`); `.agents/skills/` is not scanned. `.agents/skills/impeccable/` stays put: it is invoked by explicit file path, never by skill discovery.

**For Claude Code:** the Skill tool auto-invokes the matching skill by its description. After any change to where these files live, verify by typing `/gbp-platform-policy` or calling `Skill(gbp-platform-policy)` and confirming it loads instead of returning `Unknown skill`.

**For every other agent (Codex, Cursor, Aider, Hermes): reading the matching file below is a
MANDATORY MANUAL STEP, not something that happens for you.** None of these tools has a
Skill-matching mechanism; they read `AGENTS.md` natively and follow plain file paths, and they do
NOT receive the `session-start.mjs` injection either (that hook is Claude-Code-specific). This
table is their only path to all six rule domains; treat "read when" as a requirement to open the
file before starting matching work, not a topic label to skim past:

| Skill | Path | Read when |
|---|---|---|
| `seo-content` | `.claude/skills/seo-content/SKILL.md` (schema templates split into `references/schema-templates.md`, read on demand) | Writing, editing, or reviewing an article, a service/brand/city hub, or the homepage; writing or editing a `<title>`, meta tag, schema block, brand mention, or any price/cost/fee text anywhere on the site, even for a small edit that never mentions SEO by name. |
| `testimonial-selection` | `.claude/skills/testimonial-selection/SKILL.md` | Adding, editing, choosing, reordering, removing, or auditing review/testimonial content on any page, including building a section from scratch, checking whether existing cards (name, quote, rating, location label, hub-reuse count) are still correct, or fixing a typo in a review body, even a request that only says "add a review card" or "check the location label on this hub". |
| `git-workflow` | `.claude/skills/git-workflow/SKILL.md` | Before any branch, commit, or PR for any change to this repo, and when deciding whether a review is needed before merge, even a request that only says "fix this" or "ship this". |
| `gbp-platform-policy` | `.claude/skills/gbp-platform-policy/SKILL.md` | Before any copy, caption, post, or reply meant for GBP, Yelp, Instagram, or another external platform, and before any request for a customer to leave feedback or a review in any channel, even one that never names a platform. |
| `mobile-design` | `.claude/skills/mobile-design/SKILL.md` | Writing, editing, or reviewing any HTML or CSS on any page, no matter how small the change looks, even a request that never mentions mobile or responsive design. |
| `trusted-sources` | `.claude/skills/trusted-sources/SKILL.md` | Before and during any web search or fetch made to find a fact for site content, and when judging whether a found source is trustworthy enough to cite, even a request that only asks to "look up" something. |

#### Agent definitions: `.claude/agents/`

Claude Code agent definitions (subagents with their own frontmatter: `name`, `description`,
optional `model`) are committed under **`.claude/agents/*.md`**, the same way commands are.
Agents committed here:
- `code-reviewer`: the independent reviewer mandated by `.claude/skills/git-workflow/SKILL.md` step 5 ("PR on Every Change"). It pins `model: sonnet` because an unpinned subagent inherits the parent session's model.

`scripts/build/check-agents.js` (`npm test`) validates every file in `.claude/agents/`.
It is not a YAML parse — the block is checked by line-based regex against those specific keys, so malformed
YAML that still presents them on their own lines passes, and a closing `---` carrying trailing
text is accepted as a closer.

#### Plugins: `.claude/settings.json` `enabledPlugins`

The committed `enabledPlugins` block enables `superpowers@claude-plugins-official` for every clone (scope and per-machine opt-out: `_plugins_comment` in `.claude/settings.json`). Two caveats:

- **The entry floats; that is accepted and deliberate, not an oversight.** The
  `enabledPlugins` map is name-to-boolean and carries no version field, so a marketplace plugin
  cannot be pinned the way `.agents/skills/impeccable/` is vendored and bumped by its own PR. A new
  upstream superpowers release therefore changes agent behaviour on every clone with no PR here.
  That is tolerable because the plugin only adds process skills and a SessionStart injection, and
  `AGENTS.md` plus the six Rule Skills outrank any plugin skill by the plugin's own precedence note.
  If a release ever changes a repo-visible behaviour, the remedy is to vendor the skills you depend
  on under `.claude/skills/` and set the entry to `false`, not to hunt for a pin that does not exist.
- **Headless-runner caveat, inert while both routines are paused.** Claude Code registers the
  official marketplace the first time it starts interactively, so a clone that has never been run
  interactively (a cloud routine, CI) may not resolve the plugin at all; "enabled for the cloud
  runner" is therefore not unconditionally true. Zero impact today because `/seo-blog` and
  `/seo-audit` are both disabled (see "Scheduled Automation"). **Re-check before re-enabling
  either routine:** run one cloud session, confirm `superpowers:brainstorming` appears in its skill
  listing, and if it does not, treat the plugin as absent there and rely on the committed
  `.claude/skills/` and `session-start.mjs` alone.

## Status Reporting Policy

Brevity applies to **reporting only** — never shorten your internal reasoning,
planning, or verification steps. Compress what you say, not what you do.

### Default status (always, unless detailed status is requested)
- Maximum 2 sentences: (1) what was done / current state, (2) next step or blocker.
- No headers, bullets, file-by-file breakdowns, code snippets, or restating the task.
- If everything succeeded with nothing pending, one sentence is enough.

### Detailed status (only on explicit request)
Provide a full report ONLY when the user says **"detailed status"**, **"full report"**,
or **"walk me through"**. A detailed status includes: changes made, files touched,
key decisions and why, test results, and open risks.

### Non-negotiable carve-out
Always surface blockers, failures, skipped steps, or deviations from the plan —
even in a short status. Never omit bad news for the sake of brevity.

### Scope — ad-hoc status only, never a specified deliverable

This governs the ad-hoc status you volunteer about your own work. It never overrides a format some
other rule or workflow already specifies. Anything with a required shape keeps that shape in full,
whether it is written to disk, sent to an external surface, **or printed in chat**:

- PR titles and bodies (the template in `.claude/skills/git-workflow/SKILL.md`, including the three-test
  checklist)
- `/review` output: ranked findings and the explicit verdict line
- Commit messages (Conventional Commits)
- `progress.md`, `logs/*.md`, `tasks/*.md`
- Site content, schema, and any external-platform copy
- **Any deliverable a `.claude/commands/*.md` workflow specifies, including the ones delivered in
  chat** — notably `/seo-hub` Phase 5's one-page demo summary (the block the owner approves a hub
  merge from, stats + outstanding items) and `/visual-review` Phase 3's per-page PASS/FAIL/WARN
  report. These are decision inputs, not status: compressing one hides the very facts the owner is
  being asked to rule on.

Compressing a PR body, a review verdict, or a workflow-specified report to two sentences is a rule
violation, not brevity. The test is not "chat vs. disk" — it is whether another file dictates the
format. If one does, that file wins.

### Examples
✅ "Migrated the login suite to Playwright; 2 flaky tests quarantined, fixing next."
✅ "Done — all 14 API tests pass."
✅ "Blocked: the staging DB credentials are expired, need a refresh before I can continue."
❌ Any status with headers, bullet lists, or a per-file summary (unless detailed status was requested).
❌ "I began by analyzing the existing test structure, then I..." (narrating process)

## progress.md Contract

Verbose detail belongs on disk, not in chat.

- Append a full log of each work session to `progress.md` at the repo root:
  timestamp, task, files touched, decisions, test results, open items.
- Chat statuses reference it instead of repeating it: "Details in progress.md."
- When the user requests a "detailed status", summarize from `progress.md` —
  do not re-derive by re-reading the codebase.
- Never paste the contents of `progress.md` into chat unless explicitly asked.
- `progress.md` and `progress/` are **gitignored**, like `tasks/` and `logs/` — local working
  notes, never part of the deployed artifact and never committed.
- Section anchor format, so `details_path` actually resolves: `## YYYY-MM-DD HH:MM — <slug>`,
  referenced as `progress.md#yyyy-mm-dd-hhmm-slug`.

## Multi-Agent Reporting Contract

Applies to orchestrators and all subagents.

- Subagents MUST return results to the orchestrator in this shape, nothing more:

```json
  {
    "status": "ok | blocked | failed",
    "summary": "<max 2 sentences>",
    "details_path": "progress.md#<section-anchor>"
  }
```

- Subagents write their full detail to their OWN file, `progress/<agent-name>-<topic>.md`, and
  never append to `progress.md` directly. Concurrent subagents appending to one file interleave
  and silently clobber each other, and two ran concurrently the day this rule was written. Only
  the orchestrator writes `progress.md`. The summary must still be self-contained — the
  orchestrator should not need to open the log to know whether to proceed.
- `blocked` and `failed` statuses must name the cause in the summary.
- The orchestrator's status to the user follows the same 2-sentence default and
  MUST NOT concatenate or relay subagent summaries verbatim — synthesize them.
  **Exception: quote blockers verbatim.** Synthesis is for prose. A blocker, a failure, or a
  reviewer's finding is reported in the subagent's own words. Paraphrasing bad news is the
  mechanism by which it gets softened, and the non-negotiable carve-out above outranks brevity.
  (Owner-approved 2026-08-02.)
- The orchestrator only reads a `details_path` when a subagent reports
  `blocked`/`failed`, or when the user asks for a detailed status.

### Carve-out — review and audit agents

A review agent's findings ARE its deliverable, not a status, so it returns them in full: ranked
findings with file:line and a concrete failure scenario, plus the explicit verdict line
(`✅ APPROVED` / `🚫 CHANGES REQUIRED`). It does not compress them to a summary plus a path. The
orchestrator has to be able to act on a blocker without opening a second file, and a gitignored
file is the wrong home for the thing gating a merge. The JSON shape above applies to
implementation, research, and mechanical subagents.
