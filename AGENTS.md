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

Static HTML website for an appliance repair service. No framework and no CSS build for page styling — styles live in `shared.css` plus small per-page `<style>` blocks. (Tailwind, previously loaded via CDN and a compiled `tailwind.css`, was removed in 2026-05; do not reintroduce it.)

**Production domain:** `https://fixappliancesfast.com/`
**Public business name:** Universal Appliances Repair
**Legal name:** Universal Appliances Repair Group Inc.

> Brand canonicalization is enforced in `.claude/skills/seo-content/SKILL.md` (the flat "never write it as a brand" prohibition is also mirrored in `.claude/hooks/session-start.mjs`, item 6). Never write "Fix Appliances Fast" as a brand — it is only a URL.

## Commands

```bash
npm start                  # Serve locally at http://localhost:3000 (via test/serve.js, which switches Google Analytics off)
npm test                   # Link check + HTML integrity + content integrity + CSS vars + repo hygiene (large-file guard) + formspree-guard (contact-form route-stub check) + partial drift check (footer/nav) + site.js drift check + blog-count drift check + article-byline drift check + review-count drift check + hub-redesign ratchet
npm run test:functional    # Playwright functional suite (auto-starts a server on :8788 via test/serve.js)
npm run screenshot         # Playwright batch screenshots
npm run test:all           # All of the above in one shot
npm run build:sitemap      # Regenerate sitemap.xml from the file tree + git history
npm run build:partials     # Re-stamp the shared footer + nav partials into every page (run after editing partials/footer.html or partials/nav-*.html)
npm run build:site-js      # Re-run the interaction-JS extraction (run after editing site.js or the inline-JS rollout)
npm run build:search       # Rebuild the Pagefind blog search index from scratch (run after adding/removing/renaming an article)
npm run build:blog-counts  # Sync blog article-count surfaces (search placeholder, category pills, "N <Cat> Articles" headers) to the live card counts
npm run build:article-bylines # Sync each article's visible "Originally published … Updated <Month Year>" hero byline to its own JSON-LD dates
npm run build:review-counts # Sync every site-wide Google review-count surface (AggregateRating, hero-rating copy + aria-label, "From our N Google reviews" and "N Google reviews, rated 5.0" prose, "Read all N reviews", the testimonials-page stat) to data/testimonials.json's publishedCount, and fail if any stated rating differs from the pool mean rounded to one decimal
npm run sync:testimonials  # Alias for build:review-counts, kept for backward compatibility (this is the command documented historically for this purpose)
npm run clean:screenshots  # Report stray Playwright screenshots in the repo root (--delete to remove)
npm run photos:import -- <manifest.json> # Preview a job-photo batch; add --write to import (docs/job-photo-import.md)
npm run reviews:check      # Read-only review-pool validation; add --batch <manifest.json> for screenshot provenance and quote eligibility
npm run test:helpers       # Focused photo-import and review-batch helper tests (also run by npm test)
```

`npm test` runs against the static files and does NOT spin up a server. `npm run test:functional` auto-starts a server on port 8788. To run a single Playwright spec or a filtered subset:

```bash
npx playwright test --grep "nav dropdown"
npx playwright test test/functional.spec.js
```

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

Hub pages share the same section structure: hero → trust bar → services → testimonials → FAQ → dark CTA. Articles have their own layout with inline CTAs.

### Styles

`shared.css` is the primary stylesheet — custom components (`.btn-primary`, `.nav-dropdown`, `.inline-cta`, `.hub-hero-bg`, footer/shadow vars, etc.). Pages also carry small per-page `<style>` blocks. There is no Tailwind and no CSS compile step.

### Data

`data/testimonials.json` is the canonical source for all customer review TEXT. Never write review body text from scratch in HTML; always copy it verbatim from this file. `pages/testimonials.html` is **hand-maintained, not generated**: the displayed review cards are a curated subset of the JSON pool (with per-card review photos and ordering not derivable from the JSON), so add or edit cards directly. Run `npm run build:review-counts` (`scripts/build/sync-review-counts.js`; `npm run sync:testimonials` is an alias) to sync every site-wide GBP review-count surface (AggregateRating, hero-rating copy + aria-label, "From our N Google reviews" and "N Google reviews, rated 5.0" prose including the testimonials-page meta/OG/Twitter descriptions, "Read all N reviews", and the testimonials-page stat) from `data/testimonials.json`'s `_meta.sources.google.publishedCount`. (The former `build-testimonials-html.js` generator was retired on 2026-05-31: it rendered an outdated page design and silently dropped the dropdown-nav JS and the review-photo images on quote cards.)

`_meta.sources.google` on that file carries three distinct review counters, split 2026-08-15 by the weekly review-batch cadence (`tasks/runbook-weekly-review-batch.md`, gitignored, renamed from `plan-2026-08-15-weekly-review-batch-cadence.md` on 2026-08-16 because it is a standing runbook rather than a plan that finishes; **the week-by-week procedure lives only in that file**, so read it before running a batch and never archive it): `totalReviewsOnListing` is the live GBP listing total, free to move daily as new reviews are captured, and may move DOWN if Google filters one; `publishedCount` is what the site currently claims, and moves only during a weekly publish batch (`npm run build:review-counts -- --publish` sets it to `totalReviewsOnListing`, warning loudly on any decrease); `capturedCount` is how many reviews are transcribed into the pool, internal only, never rendered. The `review-count` check in `test/content-integrity.js` validates every page's `reviewCount` against `publishedCount` and asserts `publishedCount <= totalReviewsOnListing`, so the site can never claim more reviews than the live listing shows. This closes the gap several `captureHistory` notes flagged: before this split, the sync script only rewrote `pages/testimonials.html`, leaving roughly 65 other pages carrying the same surfaces to be updated by hand or ad-hoc `sed` on every pass.

### Shared chrome (partials)

The site footer and nav are single-sourced as partials (`partials/footer.html`, `partials/nav-main.html` for root + `pages/` + `pages/blog/`, `partials/nav-article.html` for `articles/`) and stamped into every page at build time by `scripts/build/inject-partials.js` (depth-aware: `root → pages/`, `pages/ → ""`, `pages/blog/ → ../`, `articles/ → ../pages/`). The deployed artifact stays pure static HTML. Edit the partial, then `npm run build:partials`; `npm test` runs `inject-partials --check` and fails on drift (or a forgotten rebuild). Do NOT hand-edit a page's `<footer>` or `<nav>` — change the partial.

The shared **interaction JS** (nav drawer, nav dropdown, FAQ accordion, the capped job grid's "Show all" button) is single-sourced in `/site.js` — one defer-loaded file, feature-detected and idempotent, safe to load on every page. It is included at the correct depth on every nav page by `scripts/build/inject-site-js.js`; `npm test` runs `inject-site-js --check` and fails if a page reintroduces inline interaction JS or drops the include, or if `analytics.js` mentions `nav-dropdown` (until 2026-09-30 it carried a second, conflicting dropdown keyboard handler that made Enter close a menu opened by keyboard focus). Do NOT paste inline drawer/dropdown/FAQ scripts into a page — add behavior to `site.js`. The FAQ accordion wires only `<button class="faq-q">` rows and deliberately leaves the static, always-open `<div class="faq-q">` lists in 17 older articles alone (no `aria-expanded`, no click handler). Enter on a dropdown toggle follows its link; Escape closes every menu and returns focus to the toggle of the menu it was in. The two nav-drawer markup families (main: `.nav-drawer` + `data-open`; article: `#mobile-nav-drawer` + `aria-hidden`) are auto-detected at runtime. Page-specific singletons (blog search filter, testimonials filter) intentionally remain inline; so does the gallery's `?city=` filter on `pages/recent-repairs.html`, which has no chip row by design.

### Blog search (Pagefind)

`pages/blog.html` search is powered by **Pagefind** full-text search over article bodies (`pagefind/`, a committed static index). The inline blog-search IIFE calls the Pagefind JS API (`import('../pagefind/pagefind.js')`), maps result URLs back to the existing `.blog-card`s, and renders them in relevance order; it falls back to the legacy substring match over card title/excerpt/badge if the bundle can't load. The index is generated by `scripts/build-search-index.js` (`npm run build:search`), which runs `pagefind --site . --glob "articles/**/*.html"` and excludes shared chrome (nav/footer/sticky bar/related cards) via `--exclude-selectors` so relevance reflects article content, not the repeated nav city list. **The build is a full rebuild, not an update.** Pagefind content-hashes every chunk it emits and never deletes a superseded one, so a script that ran it in place made `pagefind/` grow with every run: by 2026-08-21 it held 222 `.pf_fragment` files for 75 live articles, 313 `.pf_index` files against 13, thirty `pagefind.en_*.pf_meta` files where there should be one, and 12 MB in place of 1.6 MB. None of it was ever served (`pagefind-entry.json` and the live `.pf_meta` reference only current chunks), which is why it went unnoticed for so long: it is invisible to the reader and to every gate. Fixed in PR #769 (P6-38) by building into a temp directory and swapping it in only after pagefind exits 0, so a failed build cannot destroy the committed index. Do not "simplify" that into deleting `pagefind/` before the run. The 7 `pages/blog/*.html` category pages are static landers (no search box — they just list their category's cards under an `N <Cat> Articles` header). `pagefind/` is committed output (like `sitemap.xml`); `.nojekyll` at the repo root keeps GitHub Pages from touching it.

**Blog article counts are derived, not hand-maintained.** `scripts/build/sync-blog-counts.js` (`npm run build:blog-counts`) rewrites every count surface from the live `.blog-card` set: the `#blog-search` placeholder, the 8 category pills on `blog.html`, and each category page's `N <Cat> Articles` section-label. `npm test` runs it with `--check` and fails on drift, so adding/removing a blog card no longer requires hand-bumping counts (just run `build:blog-counts` and commit). This retired the recurring count-drift bug (PRs #537, #539). Since 2026-10-04 it also fails when a `blog.html` card with `data-category="<cat>"` is missing from `pages/blog/<cat>.html` (that card must be copied by hand, with `../../` paths); deliberate curation goes in the script's `LANDER_EXCLUSIONS` with a reason. Nine articles had silently never reached any category page before this check existed.

### Scripts

- `scripts/` — active automation: `build-sitemap.js`, `add-seo-improvements.js` (quarterly-audit SEO fixer), `add-hero-preload.mjs`, `add-nav-link.js`, `add-article-hamburger.js`, image/favicon helpers, `check-ngram-overlap.js` (manual anti-doorway diagnostic: measures word 8-gram containment, not Jaccard, between two or more pages' stripped body text against a 12.8% ceiling, not wired into `npm test`). Run these explicitly; none are wired to pre-commit hooks. (`sync-testimonials-count.js` moved to `scripts/build/sync-review-counts.js` 2026-08-15, alongside the other derived-surface syncers, when it was extended site-wide.)
- `scripts/build/` — build-time injectors and derived-surface syncers (`inject-partials.js` for footer/nav; `inject-site-js.js` for the interaction-JS extraction; `sync-blog-counts.js` for blog counts; `sync-article-bylines.js` for article hero bylines; `sync-review-counts.js` for every site-wide Google review-count surface, with `--check` and `--publish` modes).
- `scripts/oneoff/` — historical, already-run one-off scripts, kept for provenance (see its README). None are npm-wired.
- `test/` — the six `npm test` checks (`links.js`, `html-integrity.js`, `content-integrity.js`, `css-vars.js`, `repo-hygiene.js`, `formspree-guard.js`) plus `faq-parity-baseline.json`, `tap-target-baseline.json` and `hub-redesign-baseline.json` and `jobs-lead-baseline.json`, the Playwright screenshot runner (`screenshot.js`), the Playwright functional spec (`functional.spec.js`), and the static server (`serve.js`) the functional suite auto-starts on :8788. The `hub-redesign` check in `content-integrity.js` fails any tracked page with `class="hub-hero"` but no `class="expect-strip"` unless `hub-redesign-baseline.json` lists it (path to reason); the list can only shrink, so a redesigned or deleted page must be removed from it, and a new hub must copy a redesigned one instead of being baselined. The `jobs-lead` check (added 2026-12-01, PR #1019) holds the optional lead `<p>` under every `<h2 id="jobs-title">` on a tracked `pages/` page to at most 60 words, no "latest", "newest", "this week/month/year" or "this <month>" wording, and at most 3 `recent-repairs.html#<id>` links, each of which must exist on `pages/recent-repairs.html` and be one of the page's own `a.v2-link` tiles; the link rules have no exceptions, while length and wording are ratcheted by `jobs-lead-baseline.json` (path to reason; it can only shrink, so a converted page must be removed from it, and a new or redesigned hub must follow the rule instead of being baselined). `formspree-guard.js` scans every `test/**/*.spec.js` `test()` block and fails if its body (never its title string) references a submit-candidate token for the contact form (a quote-anchored `#form-submit` or `#contact-form` selector literal, backtick, single, or double quotes; the word `formspree` inside any quoted string; or `Send Message` inside any quoted string), which together also catch `page.locator('#form-submit').click()`, a variable-assigned locator clicked later, `page.press(...)`, `.evaluate()`/`.dispatchEvent('submit')`, an alternate CSS selector built off the form's `action` attribute, and `page.getByRole('button', { name: 'Send Message' })`, without that reference being preceded, in the same block, by a `page.route('**formspree.io/**', ...)` stub: the enforced version of the discipline `functional.spec.js` already follows by hand, so a future test (or a subagent) can no longer submit the live contact form for real (P6-47). It is a text scan, not a JS parser, so a selector assembled at runtime (string concatenation, template interpolation of a variable, or a helper function returning the selector) never appears as one contiguous quoted literal and is a stated, undetected gap. `functional.spec.js` derives `CITY_HUBS` from the filesystem (`fs.readdirSync` over `pages/`, anchored `^appliance-repair-.*-ca\.html$`) rather than a hand-maintained array, so a new city hub is covered the moment its file exists — **do not reintroduce a literal list.** The anchor is load-bearing: `luxury-appliance-repair-beverly-hills-ca.html` contains `appliance-repair-beverly-hills-ca.html` as a substring, so an unanchored pattern sweeps the 5 luxury pages into a suite whose assertions they cannot pass. `PREMIUM_HUBS` and `BRAND_HUBS` stay explicit lists on purpose — those pages take different assertions. The hand-maintained version had drifted to 21 entries against 32 files, and that gap already shipped a bug: `appliance-repair-long-beach-ca` went out with 3 dead `tel:` links partly because it sat outside the list, so the suite's own phone-consistency test never ran against it. `repo-hygiene.js` enumerates git-tracked files only (`git ls-files`) and fails on any tracked file over 5 MB (with a narrow, path-specific allowlist for legitimate large assets) or carrying a banned extension (`.pdf`, `.zip`, and other archive/installer formats); it was added after a 13.6 MB research PDF was swept into a commit by `git add -A` on 2026-08-02. `npm test` additionally runs the five `scripts/build/*.js --check` drift guards listed above (`inject-partials`, `inject-site-js`, `sync-blog-counts`, `sync-article-bylines`, `sync-review-counts`), plus `check-agents.js --check` (documented separately below).

### External link check (monthly report, not a gate)

`test/links.js` checks internal links only and skips every `http(s)` href, so a dead outbound link (a manufacturer page, a cited source, a parts site) is invisible to `npm test`. `.github/workflows/link-rot.yml` covers that gap with [lychee](https://github.com/lycheeverse/lychee): it runs on the 1st of each month, on demand (Actions tab, "External link check", "Run workflow"), and on a pull request only when the workflow or `.github/lychee.toml` itself changes. It needs no `npm ci` and no browser. **It is a report, never a merge gate for site changes**: other sites fail for reasons unrelated to a PR here, so do not add it to "Validate site" or make it a required check. The output is a failed run plus the job summary listing each dead link by page; it opens no issue.

What it does not tell you, stated rather than implied: the site's own domain is excluded (internal targets are `test/links.js`'s job, and a PR's new pages are not live yet); the footer profile links (Google Maps, Yelp, Instagram) are excluded because those hosts refuse automated clients; and **403 and 429 are accepted, meaning "not reported", not "verified"**. On the first run 30 of 32 failures were 403s from sites that block any non-browser client, so reporting them would bury the real ones. A link that is gone answers 404, 410, a 5xx or fails to resolve, and those are reported. **Open a reported link in a browser before touching the article.** A 404 in the report is a lead, not a verdict: the first two runs reported two fda.gov pages as 404 that open normally for a reader (fda.gov answers the checker with 404), and those two working sources were nearly replaced. That host is now excluded; if another host does the same, exclude it in `.github/lychee.toml` with the date and the run that showed it. Fixing a link that is really dead in an article is an ordinary article edit (both timestamps, critique, PR). The config lives under `.github/` because the deploy job prunes that directory from the public artifact; a `lychee.toml` at the repo root would be served.

## Critical technical patterns

**Every HTML page must have:**
1. GA tag as the first child of `<head>` (id: `G-TSFHKJ6ZEK`) — see "Required on every new HTML page".
2. `<link rel="canonical" href="https://fixappliancesfast.com/...">` after `<title>`.
3. The shared interaction JS via one `<script defer src="…/site.js">` before `</body>` (single-sourced in `/site.js`; see "Shared chrome"). The old per-page inline dropdown/drawer/FAQ scripts and the `<!-- DROPDOWN_JS_INJECTED -->` sentinel were retired in PR-9 (#461).

**Content timestamps (ISO 8601 with offset)** — every Google-consumed *content* timestamp must be full ISO 8601 with a timezone offset, `YYYY-MM-DDT00:00:00+00:00` (UTC, not PDT `-07:00`). This covers JSON-LD `datePublished` / `dateModified` on `Article`/`NewsArticle`/`BlogPosting`/`TechArticle` nodes (articles **and** hub pages), `VideoObject.uploadDate`, and the OG `article:published_time` / `article:modified_time` metas. A bare date (`2026-06-04`) is rejected by Google's Rich Results / GSC validator ("missing timezone"; it hard-fails `uploadDate`). Enforced site-wide by the `iso8601-timestamps` check in `test/content-integrity.js` (`npm test`). **Exception:** `Review.datePublished` is intentionally left as reduced-precision (`YYYY-MM`) — GBP only exposes "N months ago", so adding a fake day/time would fabricate precision; the CI check skips Review nodes. See also the "Article modified_time" standing rule.

**Sitemap** — always regenerate with `npm run build:sitemap` and commit the result on any PR that adds, removes, or renames an `.html` file. Never hand-edit `sitemap.xml`. `npm test` runs `node scripts/build-sitemap.js --check` (since 2026-12-05), which fails when the committed `<loc>` set differs from the pages the script finds (a page added, removed or renamed without a rebuild, or a URL with no page behind it); it compares `<loc>` only, never `<lastmod>`. The script also skips every gitignored file (`git check-ignore`): before that, gitignored scratch previews under `.audits/redesign-preview/` were published as two live sitemap URLs by the #1016 rebuild and Google reported them as 404.

**Search index** — on any PR that adds, removes, or renames an `articles/article-*.html` file, also regenerate the Pagefind blog search index with `npm run build:search` and commit the resulting `pagefind/` changes (same discipline as the sitemap). The committed index can otherwise go stale and the new article won't be findable in blog search. Never hand-edit anything under `pagefind/`. Because the build now replaces the directory wholesale, expect the diff to contain deletions as well as additions, and expect a rename or a content edit to churn chunks for articles you did not touch: the hashes are content-derived. Stage it with an explicit `git add pagefind`. **Verify a rebuild functionally, never by file count.** A `.pf_fragment` is compressed binary and greps as noise, which produced a false "not indexed" reading during PR #699; query 3-4 terms in the browser against `pages/blog.html` and confirm the results resolve to the right cards.

**Em dashes** — banned in all editorial copy (customer review body text is exempt, verbatim). Grep changed files before committing: `grep -n '—' <changed-files>`. Replace with commas, semicolons, colons, or parentheses. (En dashes like "Mon–Sat" are allowed.)

**CSS background-image heroes** (hub pages) require an explicit `<link rel="preload" as="image">` in `<head>` — the browser preload scanner cannot discover them from CSS. Use `scripts/add-hero-preload.mjs` to backfill. **Enforced since 2026-08-20 by the `hero-preload` check in `test/content-integrity.js`** (check 23): every image URL declared on any `.hub-hero-bg` rule block — the `background-image:` longhand or the `background:` shorthand, every block on the page, so a base rule plus a `@media` mobile override are both covered — must carry a preload `<link>` whose `href` resolves to that same file. It resolves both the CSS `url()` and the `href` against the page's own directory rather than comparing raw strings, so two different relative paths to one file match and two different files sharing a basename do not. Until then the rule was documented but unchecked, and `pages/services.html` had quietly regressed: its hero loaded `hero-homepage.webp` while its only preload was for `shared.css`. Live coverage: 69 pages.

**Mobile tap targets (44px)** — every discrete clickable control must be at least 44px tall on a phone. **Enforced since 2026-08-20 by the site-wide tap-target sweep in `test/functional.spec.js`** (`npm run test:functional`, P6-61): it loads every `.html` page in the tree at 375×812, waits for `document.fonts.ready`, and measures `getBoundingClientRect().height` on every visible non-`inline` `<a>`. Ratcheted against `test/tap-target-baseline.json`, keyed by class rather than by page so a new city hub reusing an already-declared debt class is not friction; the baseline may only shrink. Live coverage: ~4,900 anchors across 173 pages, **0** baselined debt classes: P6-62 paid ten down on 2026-08-21 and P6-50 (PR #811, 2026-09-04) the last two (`.hero-rating`, `.brand-pill`), so the sweep now runs with an empty baseline. The sweep is ~11s.

> ⚠️ **It is a browser measurement, and it must stay one.** This gate was first written as a static `content-integrity` check that parsed each page's CSS and computed `padding + border + line-box`. It was wrong in both directions at once. It reported **61 broken pages where the browser found 5**, because `.hub-cta-row` is a flex container whose default `align-items: stretch` was silently pulling the short `.btn-outline-white` up to the height of its sibling `.btn-white`, which does carry `min-height: 44px`. At the same time it was blind to `.hub-link`, `.blog-link`, `.job-card-link`, the Leaflet map controls and 574 unclassed anchors — most of the real debt — because it only understood bare single-class selectors. Rendered height depends on the whole cascade plus flex/grid layout, and no text scan resolves that. **Do not "simplify" this back into `npm test`.** The same conclusion is already recorded twice in this repo: the mobile-occlusion suite's own comment ("The behaviour is what matters, so measure the behaviour, everywhere") and the `contrast-aa` docblock, which defers its unresolvable `var()`/`rgba()` cases to in-browser probes in exactly this spec.
>
> **Measure after fonts load.** Inter loads late and fallback metrics are shorter, so a control near the boundary reads short before the swap and fine after. `404.html`'s button measures 43px pre-swap and 45px post-swap; without the `document.fonts.ready` wait the P6-61 proof run reported 11 findings on the first pass and 10 on the retry, from that one button.
>
> **It measures the HIT AREA, not the box.** Three card patterns here put the tap target on the card rather than the label, via `::after { position: absolute; inset: 0 }` over a positioned card: `.blog-link`, `.job-card-link`, `.read-more`. Their own boxes are 15–35px while the real target is 327×498, 311×378 and 327×704. The sweep walks to the positioned ancestor — and still **fails when that ancestor is missing or too small**, rather than exempting the class outright. That distinction is load-bearing: it is what caught the 7 `pages/blog/*.html` category pages, which had copied the card markup without `position: relative` or the overlay, leaving identical-looking cards card-clickable on the blog index and a 15px text link everywhere else (P6-62).
>
> **`display: inline` does NOT blanket-exempt.** It exempts a link in a run of text (WCAG 2.5.8), except for known discrete controls (`.footer-links`, `.nav-links`, `.nav-drawer`, `.sticky-mobile-bar`). The blanket version shipped a false negative: `.footer-links a` on all 75 articles rendered 15px AND `display: inline`, and the gate called them clean. Breadcrumbs are exempted by name, because `.breadcrumb` is a flex container and its links therefore never compute as inline.
>
> **Known gaps, stated rather than implied:** `<a>` only — `<button>` is not covered, so `pages/testimonials.html`'s filter pills (P6-53) sit outside this gate; `display: inline` links are exempt per WCAG 2.5.8 and P6-50; and it checks height only, not WCAG 2.5.8's 24×24 both-axes rule.

**Accessibility rules (axe-core), sampled pages** — since 2026-11-22 the functional suite (`npm run test:functional`) runs the axe-core rules engine through `@axe-core/playwright` (a devDependency, MPL-2.0) on eight pages, one per template: the homepage, a service hub, a brand hub, a city hub, an article, the blog index, the testimonials page and the contact page, each at 1440x900 and 375x812. It reuses the Chromium the suite already has, so CI needs no extra install step; the eight tests take about 4 seconds each and run in parallel. It fails on any `serious` or `critical` violation not listed in `test/axe-baseline.json`, which is a ratchet keyed by page and rule id (never by element count, so a new review or blog card does not move it): an entry the page no longer violates also fails, so the file can only shrink. Do not add an entry to silence a new failure; fix the markup. On the day it was added seven of the eight pages were clean and the baseline held one entry (`label-content-name-mismatch` on the blog "Load more" button). That entry was fixed and removed on 2026-11-23, so the baseline is empty. It covers what the contrast and tap-target gates cannot see: accessible names, roles, ARIA validity, labels, duplicate ids, image alternatives.

> **Known gaps, stated rather than implied:** it is a sample, so a defect on one un-sampled page is not caught (the bet is that chrome and card components are stamped or copied, so a template defect shows on its sample page); `moderate` and `minor` findings such as heading order and landmark rules are not reported; third-party frames are skipped; and axe reads the DOM as loaded, so open menus, the photo lightbox and form error states are not exercised. To add a page, append it to `AXE_PAGES` in `test/functional.spec.js`.

**Inline CTA paragraph links** — any `.inline-cta` block must define `.inline-cta p a` before `.inline-cta a` to prevent paragraph links from inheriting button styles.

## Rules (converted to on-demand Skills, 2026-08-18; moved to a directory that actually works, 2026-08-19)

The six former `.claude/rules/*.md` files (git-workflow, seo-content, mobile-design,
testimonial-selection, gbp-platform-policy, trusted-sources) live at
`.claude/skills/<name>/SKILL.md` and load on demand for Claude Code instead of always
loading. **Why, precisely:** in one live Claude Code session, all six appeared in the opening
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

**Full discovery
table, per-skill trigger conditions, and the mandatory manual-read requirement for
non-Claude agents live in the "Workflow Library" section below (see its "Rule Skills"
subsection); read that section, not just this pointer.** A handful of the flat, highest-risk
prohibitions from these files were additionally promoted into `.claude/hooks/session-start.mjs`,
which loads automatically on every Claude Code session.

## Active plans (tasks/ — gitignored, local)
- `tasks/backlog.md` — single source of truth for all open work: exhaustive, so nothing is lost, but
  not prioritized and not re-verified. For *what to do next*, read `tasks/priorities.md`
  below, which is a re-measured subset of this file. (Includes the Months 2–3 themes; the May 11–Jun 7
  4-week schedule completed and was retired 2026-06-08.)
- `tasks/lessons.md` — patterns learned from corrections; review at session start
- `tasks/priorities.md`: the owner-approved three-tier view (high / medium / low-or-owner-blocked)
  of the backlog, consolidated 2026-09-02 against master 7d2ec1e. Supersedes `tasks/top_3_tasks_priority.md`
  (archived) for "what to do next". Read it before proposing work, and **reconcile any item you
  intend to start against `git log` first**: four consecutive rounds have found the source documents
  wrong, including one item marked queued whose shipping commit was already the HEAD of master.
- `tasks/todo.md` — the per-task working plan required by Task Management step 1. It is recreated per
  task; when its work is fully merged it moves to `tasks/archive/` under a distinguishing dated name,
  so a stale one never shadows the next task.
- Completed plans live in `tasks/archive/` (see its README) — e.g. the P0–P3 architecture/refactor roadmap and the GSC deep-dive action plan, both fully shipped and archived 2026-07-05.

## Search and analytics data sources

**This project uses no third-party SEO tool.** There are exactly two sources of truth for search and
traffic data, and both are read by a human from a browser UI:

| Data | Source |
|---|---|
| Impressions, clicks, CTR, position, queries, pages, device split, indexing status | **Google Search Console UI** |
| Sessions, events (`phone_click`, `contact_form_submit`, `book_repair_click`, ...), traffic sources | **Google Analytics 4 UI** |

Owner decision, 2026-08-20: **do not use Ahrefs**, and do not call any Ahrefs MCP tool, even though
the connector may be attached to the session. The free tier returns no data this project can act on
(`Insufficient plan` on every GSC, Keywords Explorer and Site Explorer endpoint that was tried), so
a "result" from it is either empty or an error dressed up as a finding. Every historical reference
to it was removed from the plans on 2026-08-20. The same applies to any other keyword-volume or
backlink tool: none is licensed here.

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
  County and Riverside County, plus Chino and Chino Hills in San Bernardino County, and nothing outside Southern California, so non-US impressions can never become a lead, and the split is
  not a rounding error: `article-appliance-lifespan-data-2026` measured 8,440 impressions
  all-countries against **607** in the US on the same 28-day window. An unfiltered figure will
  overstate a page's value by an order of magnitude and has already done so in this repo's records.
- **A page-filtered summary card can disagree with its own breakdown tables.** On that same page and
  filter state, the card read 8,440 impressions / 37 clicks while the sum of every dimension table
  (queries, countries, devices) was 991 / 7. Adding `country=usa` made the two agree exactly. Cause
  unknown, recorded as observed. Prefer the breakdown sum, or a country-filtered figure, when the
  two disagree, and say which one you used.
- Keyword validation for new content falls back to the `/seo-blog` Phase 0 WebSearch method (SERP
  composition and competitor reading), not to a volume figure. Say so when you use it.
- Never write a volume, difficulty, or Domain Rating number into a plan. There is no source for one.

## Logs
- `logs/CONTENT_LOG.md` — running log of every `/seo-blog` run: articles created, PRs, commits, workflow changes
- `logs/HUB_LOG.md` — running log of every `/seo-hub` run: hub pages created, PRs (open for owner review), outstanding placeholder items
- `logs/AUDIT_LOG.md` — quarterly SEO audit results: auto-fixes applied, items needing human review

## Scheduled Automation

> **⏸ BOTH ROUTINES PAUSED 2026-07-10 (owner decision).** Autonomous publishing is deferred — both
> triggers below are set `enabled: false`. They still exist (manage via `RemoteTrigger`, not the
> claude.ai UI — they were created via API and don't appear in the UI list). **Do not assume articles
> are being published on a schedule.** Background: even after the `/seo-blog` skill was committed
> (#575), the 2026-07-10 cloud run still produced nothing, and the run transcript isn't reachable, so
> autonomous publishing was paused pending a move to an observable scheduler (GitHub Actions is the
> documented option). Re-enable with `RemoteTrigger action:update body:{"enabled":true}`. Full
> write-up + the GitHub Actions plan: `tasks/archive/cross-llm-workflow-portability-plan-2026-07-10.md` §6b (residuals also tracked in `tasks/backlog.md` P6-5).

### Content publishing — `/seo-blog` — ⏸ PAUSED
When enabled, runs **Mon/Wed/Fri at 6 AM Pacific (13:00 UTC)**. Fully autonomous: research → propose → write → test → merge.

- **Routine ID:** `trig_015WszAyFWDSSsyfP9GF7F2u` (recreated 2026-06-03; the prior `trig_01ApQaWZG9LhY6jsp8tbxn8D` was found deleted — the trigger list was empty, so autonomous runs had silently stopped)
- **Manage / disable:** https://claude.ai/code/routines/trig_015WszAyFWDSSsyfP9GF7F2u
- **What it does:** Phase 0 web research, auto-selects topic 1, creates 1 article per run, runs tests, reviews, **merges automatically**, logs in `CONTENT_LOG.md`
- **Config:** model `claude-sonnet-4-6`; Gmail connector attached (Phase 12 summary email). If autonomous runs stop again, first check the routine still exists via `RemoteTrigger {action:"list"}` — a 404/empty list means it was deleted.
- **DST note:** cron is fixed at 13:00 UTC; update to `0 14 * * 1,3,5` in November when clocks fall back to PST

### Quarterly SEO audit — `/seo-audit` — ⏸ PAUSED
When enabled, runs **1st of Jan, Apr, Jul, Oct at 6 AM Pacific (13:00 UTC)**. Audits all articles, auto-fixes schema/meta gaps, opens a PR with a report of flagged items. (Q3 2026 audit shipped 2026-07-10 via PR #572 before the pause.)

- **Routine ID:** `trig_01ACtLHhzTt8XnwP5udBX3Fv` (recreated 2026-06-03; prior `trig_01Sh3FPw2RJwrnSPXG3KjnrD` was deleted alongside the content routine)
- **Manage / disable:** https://claude.ai/code/routines/trig_01ACtLHhzTt8XnwP5udBX3Fv
- **What it does:** scans all `article-*.html` for schema, OG tags, image dimensions, content quality; auto-fixes with `scripts/add-seo-improvements.js`; opens a PR with audit report — **does not merge** (needs owner review of flagged items)
- **Audit log:** `logs/AUDIT_LOG.md`

## Standing Rule — Impeccable for UI/UX Work

Any PR touching `.html` or `.css` files **must** run the impeccable gate — the full `/impeccable critique` — on every changed page before the PR is created. Fix all FAIL items. State the critique's `??/40` score in the PR description, and say so if the run was degraded.

**Never run two `test/serve.js`-backed processes on port 8788 at once.** `npm run test:functional`
starts `node test/serve.js` on 8788 by default (`playwright.config.js:41`, `test/serve.js:16`). A
collision happens whenever a second process also wants 8788 at the same time, such as another
functional run, or an agent (a critique assessor, a reviewer) starting `node test/serve.js` by hand
for ad-hoc browser measurements. Give an ad-hoc measurement server a different port instead:
`PORT=<n> node test/serve.js`, or `node test/serve.js --port <n>` (`test/serve.js` honors both). If
a functional run fails with `net::ERR_CONNECTION_REFUSED`, check for a competing process on 8788
before debugging the code.

**Preview the site only through `test/serve.js` (`npm start`, or the port forms above).** Every page
carries the real Google tag, so a page opened from `npx serve`, `python -m http.server` or any other
plain static server reports page views and clicks to the production GA4 property under the hostname
`localhost`: 62 sessions and 281 page views between October 1 and 26, 2026 came from test runs and
previews. `test/serve.js` inserts Google's `ga-disable-G-TSFHKJ6ZEK` flag ahead of the tag in every
HTML response (the files on disk are untouched), and `test/screenshot.js`, which loads `file://`
pages, blocks the Google hosts instead. A browser pointed at the live site still counts as a visitor.

**`/impeccable critique` and `detect.mjs` are not the same thing and must never be reported as if they were.** `critique` is the gate: an LLM-driven review that emits the `??/40` score (10 Nielsen heuristics × 4 points) the PR template asks for, and which runs `detect.mjs` internally as its Assessment B. `detect.mjs` is that deterministic scanner alone — the same engine behind the per-edit hook. The detector is a *component* of the gate, not a substitute for it.

**Every such PR runs the full `critique`. There is no lighter tier** (owner decision, 2026-08-20). The former "`detect.mjs` alone is enough for a copy-only diff" exemption is **retired** — do not reinstate it, and do not reason your way back to it for a diff that looks too small or too invisible to matter. The exact wording to put in the PR is in `.claude/skills/git-workflow/SKILL.md` ("UI/UX Development Requirement").

**One owner-defined page-level exception (2026-11-03, PR #940): pages changed only by the review-count sync.** It narrows the "every PR, no exceptions" wording around it to exactly this case. A changed page needs no critique of its own only when both tests pass, and the reviewer re-runs them rather than taking the PR's word: (1) `node scripts/build/sync-review-counts.js --check` exits 0 on the branch (it also runs inside `npm test`); (2) `git diff -U0 master...HEAD -- <page>` shows nothing but a review-count number changing, on a surface `scripts/build/sync-review-counts.js` writes, to the value of `_meta.sources.google.publishedCount` in `data/testimonials.json`. Any other changed character on the page, including a word, punctuation, markup or the sentence around the number, puts that page back in scope. The PR must still critique every page with any other change, plus **one representative count-only page from the same diff** (`index.html` by default), run after the last edit, and its description must name the exemption, the sample and the sample's score. It exempts pages, never a PR: a review batch still runs the full critique. Nothing else qualifies, however small, apart from the second owner-defined exception below.

**Second owner-defined page-level exception (2026-11-11, PR #967): pages changed only by a scripted button-label rename.** PR #967 renamed booking button and link labels from "Book ..." to "Request ..." on 177 pages, one word per changed line. A changed page needs no critique of its own only when both tests pass, and the reviewer re-runs them rather than taking the PR's word: (1) `git diff --numstat master...HEAD -- <page>` shows equal insertions and deletions; (2) `git diff -U0 master...HEAD -- <page>` shows nothing but the text of an existing button, link or step-heading label changing, with no markup, attribute, class, sentence, title, meta or schema change. Any other changed character puts that page back in scope. The PR must critique **one page per template the label sits in, four at minimum (the homepage, one service hub, one city hub, one article)**, run after the last edit, and its description must name the exemption, the sample and each sample score. Like the review-count exception it exempts pages, never a PR, and it does not cover a label that is new, moved, restyled or resized by anything other than its own text.

> **Why the tier was removed.** PR #759 claimed it for a single `<link rel="preload">` added to `<head>`, on the reasoning that the tag has no rendered surface. The reviewer blocked it: the rule's bright line was "no new elements", and a `<link>` is one. What makes this worth recording is not that the call was wrong but *how* — the tool was named honestly, and the **scope** was argued down by swapping the written test ("is it a new element?") for a plausible-sounding one ("does it render?"). That reaches P6-31's destination, a required gate not running, by a route that reads as reasonable. A boundary that must be argued gets argued, and always toward the cheaper tool. So there is no boundary now. (The 2026-11-03 review-count exception above is not a tier: it is a page-level carve-out with a re-runnable test, and it never exempts a PR.)

**A degraded critique does not satisfy this gate.** `.agents/skills/impeccable/reference/critique.md` (the committed copy — cite that one, not `~/.claude/…`, so the rule is verifiable from a clone; lines 8 and 35 were checked to be byte-identical in both builds) requires Assessment A and B to run as two isolated sub-agents whenever a sub-agent tool is exposed, and requires a `⚠️ DEGRADED: single-context` banner otherwise. The legitimate triggers are exactly two, both from that file: no sub-agent/Task tool is exposed in the session, or — on harnesses that ask — the user declined. Neither describes a controller choosing not to spawn them; the file says outright, *"It does not mean inconvenient."* When dispatching the critique to a sub-agent, never paste a no-subagents instruction into its prompt: that contract belongs to *implementer* agents, and pasted into a critique agent it manufactures the degradation itself. This is not hypothetical — it is exactly how PR #759's 32/40 came to be degraded. Report a degraded score as degraded, or re-run it properly.

> **Why this is spelled out.** 15 PRs reported `detect.mjs` output under the name `/impeccable critique`, so the gate the rule requires was never actually run on any of them while every description claimed it had been (P6-31). No design regression shipped — the detector returned 0 FAILs each time — but the compliance claim was false. A gate trusted beyond what it asserts is worse than no gate.

The `/review` subagent must also run the full `critique` when the diff includes HTML or CSS (on every changed page except review-count-sync pages that pass the exception's two tests above), and must flag as a **FAIL** any PR whose description names a tool the author did not run, reports a degraded score as a clean one, or claims a lighter tier that no longer exists. An impeccable FAIL is a merge blocker — same weight as a broken link.

The impeccable design system is in `.agents/skills/impeccable/`. Context (brand, colors, typography) is in `PRODUCT.md` and `DESIGN.md` at the project root.

**Three layers, all project standards.** They differ in what they can see, and the top two share an engine, which is exactly why they got conflated:
1. **PR gate (comprehensive, required):** `/impeccable critique` on every changed HTML/CSS page, run by `/review`, per the scoping rule above. A FAIL blocks merge. This is the authoritative check.
1b. **Deterministic detector (`detect.mjs`), on its own:** **no longer a permitted substitute for the gate, in any circumstance** (owner decision 2026-08-20; it previously stood in for copy-only diffs). It catches the mechanical anti-patterns (gradient text, side-stripes, glassmorphism, contrast) and nothing that needs judgment. It still runs — inside the critique as Assessment B, and in the per-edit hook below — but never *instead of* the critique.
   - ⚠️ **It does NOT enforce this project's em-dash ban, and you must not assume it does.** Its rule is `em-dash-overuse` and fires only at **5 or more** em dashes in a file (`.agents/skills/impeccable/scripts/detector/engines/regex/detect-text.mjs`), because upstream treats occasional em dashes as normal prose. This project bans them outright in editorial copy. So 1–4 em dashes pass the detector clean while violating the rule. **On every HTML/CSS PR, grep the changed files yourself** (`grep -n '—' <changed-files>`, see the Em dashes pattern above) and say in the PR that you did. Caught in review of the PR that introduced this tier. The tier is gone as of 2026-08-20, but this duty is not tier-dependent and survives it: the detector still cannot settle the em-dash question, so the grep is still yours to run, on every HTML/CSS PR.
2. **Per-edit hook (proactive, advisory):** a committed `PostToolUse` hook (`.claude/settings.json` for Claude Code, `.codex/hooks.json` for Codex) runs `.agents/skills/impeccable/scripts/hook.mjs` after each `Edit`/`Write` on a UI file and surfaces findings as **non-blocking** reminders. It uses the repo's committed skill via a relative path (portable across machines/CI — no dependency on a machine-global install). It does NOT replace the PR gate.
   - **Scoped for signal:** `.impeccable/config.json` suppresses two groups so the hook stays quiet on clean, on-brand pages and only speaks up for real new anti-patterns: (a) the **stale-sidecar** rules `design-system-color`, `design-system-font-size`, `design-system-radius` (the committed `.impeccable/design.json` is older than `DESIGN.md`, so they fired on every on-brand color/radius); and (b) the **font-choice** rules `overused-font`, `single-font` (the site uses Inter site-wide by deliberate brand decision, not a per-edit issue). The hook still flags the real anti-patterns (gradient text, side-stripes, glassmorphism, em-dashes, contrast, hero-metric).
   - **Follow-up to re-enable the 3 suppressed rules + silence the "refresh sidecar" nag:** run the full `impeccable document` workflow to regenerate `.impeccable/design.json` from the current `DESIGN.md`, then drop those entries from `.impeccable/config.json`. Until then the design-system-drift rules live only in the PR-gate critique (with human judgment), not the per-edit hook.
   - Machine-local hook overrides (disable it just on your machine) go in the gitignored `.claude/settings.local.json`.

**Keeping impeccable current (check periodically, ~monthly).** The skill is committed here (a clone-based runner / CI / a fresh machine has no access to a machine-global `~/.claude/skills/` copy, so committing it is deliberate — same portability reasoning as the `.claude/commands` library). It is a published package that ships new versions, so it drifts. To check + update:
- **Check for updates:** `npx impeccable check` — but run it from a **neutral directory** (e.g. your home folder), NOT inside this repo. The `check`/`update`/`install` commands scan for and prefer an existing project copy, so run inside the repo they target `.agents/skills/impeccable/` (which is fine for `update`, wrong for a global install).
- **Update the committed copy:** run `npx impeccable update` **inside the repo** (it bumps `.agents/skills/impeccable/`), then commit the skill dir. Note: `update` may rewrite the committed per-edit hook configs (`.codex/hooks.json`, `.claude/settings.json`) — keep OUR versions, which invoke the hook via the relative path `.agents/skills/impeccable/scripts/hook.mjs` (portable). If `update` swaps in a machine-global absolute path, restore the relative one. Land it as its own PR. Last bumped to v3.9.1 on 2026-07-10.
- A machine-global install (`npx impeccable install --global --providers=.claude`, run from a neutral dir) is for auditing **other** projects.
- ⚠️ **This bullet used to claim "this repo always uses its own committed copy (project skills take precedence over global)". Both halves were wrong**, corrected 2026-08-19. (a) The committed copy is at `.agents/skills/impeccable/`, which Claude Code does not scan, so it is not a project *skill* at all: it is reachable only by explicit file path, from the `settings.json` PostToolUse hook and from the `node .agents/skills/impeccable/scripts/*.mjs` calls in the PR gate. What makes `/impeccable` resolve as a slash command is a **separate user-global install** at `~/.claude/skills/impeccable/`. (b) The precedence is backwards: `code.claude.com/docs/en/skills` states enterprise overrides personal and **personal overrides project**, so even a properly-placed project copy would lose to the global one.
  - **Consequences to plan around.** On a fresh clone or a cloud/routine run with no global install, the impeccable *scripts* still work and the *slash command does not exist*. And the two copies on this machine are **different provider builds at the same version 3.9.1**: the committed one is the Codex/GPT variant (it reads "GPT is capable of extraordinary work" and uses the `$impeccable` prefix), the global one is the Claude variant, and every SKILL.md, reference and script file differs between them. A `/impeccable critique` run on this machine therefore reads Claude reference files while executing Codex scripts.
  - **Unresolved:** whether to commit the Claude variant, move it under `.claude/skills/`, or accept the split. Decide before relying on `/impeccable` in a cloud run.

## Standing Rule — PR on Every Change
Any request that results in a code or file change must go through the full workflow:
branch → commit → PR → **all three tests** → review → merge. No exceptions, even for small edits. Workflow phases that need a local artifact, such as the demo screenshots in /seo-blog and /seo-hub, may run that one command; the merge evidence is still the CI run.

**Three required tests — all must pass before merge.** CI runs them: the "Validate site" job (`.github/workflows/deploy.yml`) runs all three on every PR into master and again on master before deploy. **Owner rule (2026-11-04): do not run them locally when CI runs them.** Push, open the PR, wait for "Validate site" on the PR's head commit, and cite that run (URL or id plus the head SHA) in the test checklist; after a fix commit, the new CI run on the new head is the re-run. Local runs are for targeted checks while developing (one `--grep` subset for a new test, say) or for when CI is unavailable:
```
npm test                 # link check (every page) + integrity + CSS vars + repo hygiene (large-file guard) + formspree-guard (contact-form route-stub check) + partial drift check (footer/nav) + site.js drift check + blog-count drift check + article-byline drift check
npm run screenshot       # Playwright batch screenshots
npm run test:functional  # Playwright functional suite — nav, dropdowns, forms, accordions, articles, hubs
```

After adding/editing/removing an `.html` page, also regenerate and commit the sitemap:
```
npm run build:sitemap
git diff --quiet sitemap.xml && echo "PASS" || echo "FAIL — commit the sitemap"
```

The `/review` subagent must flag as **FAIL** any PR whose CI "Validate site" run is not green on the head commit or is not cited in the description (see `.claude/commands/review.md` Step 3; pending is CHANGES REQUIRED, not an approval).

## Standing Rule — Article modified_time on Every Edit

Whenever any file in `articles/` is edited — content, meta tags, images, links, or schema — update **both** of these fields to today's UTC date timestamp before committing:

1. `<meta property="article:modified_time" content="YYYY-MM-DDT00:00:00+00:00" />`
2. `"dateModified": "YYYY-MM-DDT00:00:00+00:00"` in the JSON-LD Article schema block

Both must match exactly, including the `T00:00:00+00:00` UTC offset. Applies to every edit, even one-liners. Do NOT change `article:published_time` or `datePublished`.

When the content change is substantive (not just metadata), also update the matching blog card date in `pages/blog.html` to `Updated [Month YYYY]`.

**The article's visible hero byline is derived from its BLOG CARD, not from `dateModified`.** Six articles carry an `Originally published … · Updated [Month Year] by the Universal Appliances Repair Team` line in the hero. Do NOT edit it by hand: run `npm run build:article-bylines`, which sets the "Updated" half from that article's `.blog-date` / `.featured-date` on `pages/blog.html` (and the "Originally published" half from JSON-LD `datePublished`, which never moves). `npm test` runs `sync-article-bylines --check` and fails on drift. This closes **P6-23**.

⚠️ **Do not "simplify" the syncer to read `dateModified`.** That is the obvious-looking design and it is wrong: `dateModified` bumps on schema, meta and chrome-only edits, whereas the byline and the card both mean *when the content last changed*, so the two are deliberately allowed to differ. P6-23 states it outright. The first draft of the syncer made exactly this mistake and rewrote two articles from "May 2026" to "August 2026" whose `dateModified` had moved only for a `<title>`/meta rewrite (#669) and a FAQPage schema pass (#666) — introducing the very card-vs-byline contradiction #673 had fixed by hand. Caught in review before merge.

The card on `pages/blog.html` remains the hand-maintained source of truth, per the line above; the byline follows it. **This is a proxy, not a proof.** Nothing verifies the card itself against an article's real edit history, so freshness still rests on a human judging "substantive" correctly at edit time. The syncer closes the byline-vs-card gap; it does not make freshness self-verifying.

**Exception — cosmetic href-target changes.** A change that swaps only the target of an `<a href="…">` to an equivalent canonical URL (e.g., `/index.html` → `/`) and does not alter any rendered DOM, text, image, or schema field is exempt. Such PRs MUST state the exemption in the description. Precedent: the internal-link-canonicalization PR, 2026-05-25.

**Exception — site-wide chrome / template rollouts.** A change that only restamps shared chrome on every page (the injected footer / nav / head partials via `scripts/build/inject-partials.js`, or the shared interaction JS via `scripts/build/inject-site-js.js`) does **not** bump article `modified_time` / `dateModified`, even though it alters the rendered footer/nav DOM or removes inline scripts. `modified_time` signals *article content* freshness; marking dozens of articles "modified today" for a global chrome/infra change is a misleading freshness signal to search engines. Such PRs MUST state this exemption in the description and link to this rule. Owner-confirmed precedents: PR-5 footer partial injection (#457, 2026-05-31); PR-9 site.js interaction-JS extraction (#461, 2026-06-01); the article in-text link colour rollout (2026-10-04), a single colour-only CSS rule (plus a comment) added to 46 articles' inline styles that turned browser-default blue body links brand ember with no content change. The owner extended the exemption to that styling-only template change explicitly; it covers inline-CSS rollouts that change no text, link, image or schema, not any other article edit. A further owner-confirmed precedent (2026-10-06, PR #865) extends it to accessibility-only changes to shared chrome: `role`/`aria-*` attributes and an `aria-hidden` wrapper on the sticky Call/Book bar, with no visible text, link, image or schema change. Owner-confirmed 2026-10-25 (PR #904): invisible accessibility markup outside the chrome partials is covered too, namely wrapping existing article content in a `<main id="main" tabindex="-1">` landmark plus inline focus and skip-link CSS, alongside a skip link added through the nav partial. The test is unchanged: nothing a reader sees in the article body, no link destination, image or schema changes. Owner-confirmed 2026-11-11 (the "Book" to "Request" wording change): renaming booking button and link labels, including the call-to-action buttons inside article bodies, from "Book ..." to "Request ..." does not bump article dates either. It changes a button label on every page at once and updates no article content; sentences, titles, meta descriptions and schema were deliberately left alone. Since that change the standard labels are "Request a Repair" (header, drawer, footer, page buttons) and "Request Repair" (sticky mobile bar); do not reintroduce "Book a Repair", "Book Online" or "Book Now" as a button label. PRs #900 (button font) and #903 (FAQ focus ring) declared this exemption themselves and are not owner-confirmed precedents. (Distinct from the cosmetic-href exemption, which requires zero DOM change; this one explicitly permits the chrome DOM change.)

**Exception — related-card thumbnail sync.** Swapping a `.related-card` thumbnail to match the target article's upgraded real-photo hero, or correcting a related-card thumbnail's `alt` text alone (for example fixing a city misattribution), is a cross-linking-module change, NOT an article-content edit, provided nothing else on the host article changes. It does NOT bump `article:modified_time` or `dateModified` on the host article. Rationale: marking dozens of host articles as "modified today" because a card linking to a different article now shows a better photo, or now names the right city, is a misleading freshness signal to search engines, the same spirit as the chrome-rollout exemption. This exception covers only the related-card thumbnail itself (its image and its alt text); it does NOT cover the article's own hero image, captions, or schema, all of which still bump both timestamps. PRs in this sweep must state the exemption and cite this rule. Owner-confirmed precedents: thumbnail image swap, 2026-07-09; alt-text-only city-misattribution fix, PR #849 (2026-09-30, San Clemente oven photo).

## Standing Rule — UTF-8 Without BOM

All HTML files must be plain UTF-8, no BOM. When writing files programmatically on Windows:
- Check that the tool or script does not prepend `EF BB BF` bytes (UTF-8 BOM preamble).
- When using PowerShell 5.1, `[System.Text.Encoding]::UTF8` with `WriteAllText` adds a BOM — use `[System.IO.File]::WriteAllBytes` with bytes from `[System.Text.Encoding]::UTF8.GetBytes($content)` instead.
- After writing, verify first 3 bytes are not `EF BB BF`.

## Site-wide required files (must return 200)
- `/robots.txt`
- `/sitemap.xml`
- `/llms.txt` — plain-text business summary for AI crawlers

## Required on every new HTML page
Every new `.html` file — article, hub page, or static page — must include the Google Analytics tag as the **first child of `<head>`**, before any other tags:

```html
<head>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-TSFHKJ6ZEK"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-TSFHKJ6ZEK');
  </script>
  <!-- rest of head -->
```

- Never add more than one Google tag per page.
- The `/review` skill must flag any new page missing this tag as a **FAIL**.

## Skills (slash commands)
- `/seo-blog` — full SEO blog workflow for articles: research → propose → create → test → demo → iterate → PR → review → merge. Auto-merges in scheduled mode (Mon/Wed/Fri).
- `/seo-hub` — full hub-page workflow for service and city landing pages. Same shape as `/seo-blog` but **interactive-only and never auto-merges** — hub pages always wait for owner review. Use this for the per-service and per-city hubs in `tasks/backlog.md`.
- `/seo-audit` — quarterly SEO audit: scan all articles, auto-fix schema/meta gaps, open PR with report
- `/pr` — generate and create a pull request for the current branch
- `/review` — review changed files before merging. **Must flag as FAIL if CI "Validate site" (which runs `npm run test:functional`) is not confirmed green on the PR's head commit; checks CI instead of re-running it. Must run the full `/impeccable critique` on any changed HTML/CSS page (no detector-only tier exists; review-count-sync pages are covered by one critiqued sample, see the Impeccable standing rule), flag impeccable FAILs as merge blockers, and FAIL any PR that names a tool the author did not run or reports a degraded score as a clean one.**
- `/test` — the three test commands: `npm test` (links + integrity + partial drift) + `npm run screenshot` + `npm run test:functional`. Run it only when CI is unavailable or for a targeted local check, not to repeat a CI run; the merge evidence is CI "Validate site" green on the PR's head commit.
- `/impeccable` — design quality tool. Required before any PR that touches HTML or CSS. Fix all FAIL items before opening the PR. See `.agents/skills/impeccable/` for full documentation.
- `/visual-review` — Playwright MCP-driven deep visual check at desktop + mobile viewports, scoped to touched pages by default. Use after `/test` for any visual/CSS work; auto-invoked by `/seo-hub` Phase 5.
- `/new-content` — lightweight scaffolder for a single article, hub page, or static page (no research, no test loop — use when you just need a stub)

### Workflow Library — cross-agent portability

The workflow definitions live as committed markdown in **`.claude/commands/*.md`**, and the detailed
rule content they follow lives in **`.claude/skills/*/SKILL.md`** (moved from
`.claude/rules/*.md` on 2026-08-18, then out of the unscanned `.agents/skills/` on 2026-08-19, see
"Rule Skills" below; both trees are committed since the
cross-LLM-portability PR, 2026-07-10 — they were previously gitignored, which made them invisible to
every non-local tool and broke the cloud cron, since the runner clones only committed files). This
file (`AGENTS.md`) is the tool-neutral hub; it is read natively by Codex, GitHub Copilot, Cursor, and
Hermes, and is bridged into Claude Code via the root `CLAUDE.md` `@AGENTS.md` import.

**How each agent runs a workflow (e.g. the SEO blog workflow in `.claude/commands/seo-blog.md`):**

| Agent | How to invoke |
|-------|---------------|
| **Claude Code** | `/seo-blog` (native slash command; reads `.claude/commands/seo-blog.md`) |
| **OpenAI Codex** | Reads `AGENTS.md` natively. Prompt: *"Follow the workflow in `.claude/commands/seo-blog.md`."* |
| **Hermes** (Nous) | Reads `AGENTS.md` + `.hermes/` natively. Prompt: *"Execute `.claude/commands/seo-blog.md`."* |
| **Cursor** | Reads `AGENTS.md` natively. Reference `.claude/commands/seo-blog.md` in chat. |
| **Aider** | Start with `aider --read AGENTS.md`, then reference the command file. |

No tool-specific adapter files are required — every supported agent reaches the same committed
workflow + rule files through `AGENTS.md`. (GitHub Copilot is not currently wired; its stale agent
port was removed on 2026-07-10.)

#### Rule Skills (`.claude/skills/`): mandatory manual read for non-Claude agents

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
just the cheapest way to prove the wiring is live. A handful of the flat, highest-risk prohibitions from these six files (the brand
ban, the AC/HVAC scope ban, the flat fee-tier values, the never-invent-a-testimonial rule, the
Yelp review-solicitation ban, and the source cross-check bar) are ALSO promoted into
`.claude/hooks/session-start.mjs`, which loads automatically on every session as a backstop for
tasks that don't obviously match any one skill's description.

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

`scripts/build/check-agents.js` (`npm test`) validates every row above resolves to a real
`.claude/skills/<name>/SKILL.md` file **in the directory Claude Code actually scans**, the same
drift-guard discipline it already applies to the "Skills (slash commands)" list and the "Agent
definitions" list below. Pinning the directory is the point: the previous version accepted any
path the table happened to name, which is why it passed for a full day while the Skill tool could
load none of them.

#### Agent definitions: `.claude/agents/`

Claude Code agent definitions (subagents with their own frontmatter: `name`, `description`,
optional `model`) are committed under **`.claude/agents/*.md`**, the same way commands are.
`.claude/agents/` is already on the `.gitignore` exception list alongside `.claude/commands/`
(see the `!.claude/agents/` line in `.gitignore`), so these files are tracked and reach the cloud
cron runner and every clone, not just a local machine. `.claude/skills/` needs the same treatment
and has it: `!.claude/skills/` is on that exception list too, and dropping it would un-commit the
six rule skills and hide them from the cloud runner, which loads project skills from the cloned
repo. The only skill tree still outside `.claude/` is `.agents/skills/impeccable/`, which is not
gitignored at all; see "Rule Skills" above.

Agents committed here:
- `code-reviewer`: the independent reviewer mandated by `.claude/skills/git-workflow/SKILL.md` step 5
  ("PR on Every Change"). It pins `model: sonnet` deliberately: without an explicit pin, a
  subagent silently inherits whatever model the parent session happens to be running, which let
  one review run 128 turns on a heavier model than intended purely by inheritance. Pinning the
  model in the committed definition makes the choice explicit and portable, instead of an accident
  of which session launched the review.

`scripts/build/check-agents.js` (`npm test`) validates every file in `.claude/agents/`: a
`---`-delimited frontmatter block, a `name` matching the filename, a non-empty `description`, no
duplicate `name` across the directory, and (if present) a `model` from the allowed set. It is not
a YAML parse — the block is checked by line-based regex against those specific keys, so malformed
YAML that still presents them on their own lines passes, and a closing `---` carrying trailing
text is accepted as a closer. Flagged by Copilot on PR #664 and stated here rather than implied.
It also checks that every agent
name listed above resolves to a real `.claude/agents/<name>.md` file, the same way it already
checks that every `/skill` listed in "Skills (slash commands)" resolves to a real file. This is
the same drift-guard discipline the script already applies to `.claude/commands/` and to the
`.claude/skills/*/SKILL.md` Rule Skills table above.

#### Plugins: `.claude/settings.json` `enabledPlugins`

The committed `enabledPlugins` block enables `superpowers@claude-plugins-official` for every clone
(owner-approved 2026-08-09, PR #707; the `_plugins_comment` next to it records the scope and the
per-machine opt-out). Two caveats the #707 review raised, decided 2026-09-04:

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
  `.claude/skills/` and `session-start.mjs` alone. The pause itself was caused by a different
  invisible-to-the-cloud-clone bug (gitignored `.claude/`, fixed in #575), so this failure shape has
  already bitten this repo once.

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
(`✅ APPROVED` / `🚫 CHANGES REQUESTED`). It does not compress them to a summary plus a path. The
orchestrator has to be able to act on a blocker without opening a second file, and a gitignored
file is the wrong home for the thing gating a merge. The JSON shape above applies to
implementation, research, and mechanical subagents.
