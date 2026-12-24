#!/usr/bin/env node
/*
 * sync-review-counts.js: derive every site-wide Google-review COUNT surface from
 * data/testimonials.json so they can never drift the way they did for ~65 files at a
 * time before this existed (see the "why" section of
 * tasks/plan-2026-08-15-weekly-review-batch-cadence.md).
 *
 * SOURCE OF TRUTH: `_meta.sources.google.publishedCount`, NEVER `capturedCount` and
 * NEVER `totalReviewsOnListing` directly. As of 2026-08-15 there are three distinct
 * counters under `_meta.sources.google`, added by the weekly review-batch cadence plan
 * so daily capture and weekly publishing can move independently:
 *
 *   - `totalReviewsOnListing`: the live GBP listing total. Free to move daily as
 *     reviews are captured. May move DOWN if Google filters a review.
 *   - `publishedCount`: what the website currently claims. Moves ONLY during a
 *     weekly publish batch (via `--publish`, below). This is the number every surface
 *     in this file must equal, and what `test/content-integrity.js`'s `review-count`
 *     check validates against.
 *   - `capturedCount`: how many reviews are transcribed into the pool.
 *     Internal only, never rendered on any page.
 *
 * Using `capturedCount` here would write a value that fails `review-count` whenever it
 * diverges from what's published (e.g. a review counted on the listing but not yet
 * transcribed). Using `totalReviewsOnListing` directly would make every daily capture
 * bump immediately rewrite the whole site ahead of the weekly batch, defeating the
 * entire point of the cadence split (and risking publishing MORE reviews than the
 * listing shows if Google later filters one). Keep this pointed at `publishedCount`.
 *
 * SURFACES KEPT IN SYNC (site-wide, every .html file that carries them):
 *   - AggregateRating "reviewCount" in JSON-LD
 *   - "N Google reviews" everywhere it appears: the v2 hub/city "From our N Google
 *     reviews" heading line, the "N Google reviews, rated 5.0" prose where no rating
 *     pill sits nearby (7 older-template "From our" lines, "Backed by N Google reviews,
 *     rated 5.0." on three brand hubs, the homepage reviews link, the testimonials-page
 *     meta description / og:description / twitter:description), the testimonials hero,
 *     and the hero-rating copy AND the matching aria-label
 *     (aria-label="5.0, N Google reviews, rated 5 out of 5"; it starts with the
 *     visible "5.0 · N Google reviews" text so the accessible name contains the label)
 *     The v2 hub template (`<main class="v2">`) is covered by these same two regexes:
 *     its hero `a.v2-rating` (aria-label="5.0, N Google reviews, rated 5 out of 5" and
 *     `<span>5.0 &middot; N Google reviews</span>`), the `a.v2-rating` under the reviews
 *     (aria-label ending ". Opens Google", same span) and the "From our N Google
 *     reviews" heading line. Verified by corrupting each one on
 *     pages/freezer-repair-orange-county.html: --check named it, apply restored it.
 *     v2 pages carry no "Read all N reviews" link.
 *   - "Read all N reviews" link text
 *   - the testimonials-page "Google Reviews" stat number (labelled "Verified Google
 *     Reviews" until 2026-12-05)
 *
 * RATING GUARD (owner decision 2026-12-05, P6-69): the site states the Google rating
 * as "5.0" (AggregateRating "ratingValue", the hero "5.0 &middot; N Google reviews"
 * span and its "5.0, N Google reviews" aria-label, the "N Google reviews, rated
 * 5.0" prose, the about page's "5.0 ★★★★★ · N Google reviews" line, the "5.0-rated"
 * meta descriptions, and the testimonials page's "Google Rating" stat, labelled "Average Google Rating" until 2026-12-15). Linda Warren (2026-12-04) is the first 4-star Google review in the
 * pool, so the true mean is no longer exactly 5; it is 4.994, which still rounds to
 * 5.0 at one decimal, as Google's own listing displays it. The guard computes the mean
 * of every Google rating in the pool, rounds it to one decimal, and fails (in every
 * mode, before anything is written) if any of those surfaces states a different
 * value. It never rewrites a rating: the day the mean rounds to 4.9, the wording and
 * the schema need an owner decision, not a silent edit. The pool is the proxy for the
 * listing (capturedCount equals totalReviewsOnListing whenever a batch is current).
 * It also fails on the retired phrase "verified 5-star Google reviews", which became
 * false once a 4-star review existed.
 *
 * EXPLICITLY OUT OF SCOPE: the "All (N)" filter pill on pages/testimonials.html. That
 * counts DISPLAYED CARDS on the curated page, not the GBP total, and is enforced
 * separately by the `testimonial-pill-count` check in test/content-integrity.js. This
 * script asserts on every run (see assertPillsUnchanged below) that no "All (N)" pill
 * substring anywhere in the site was touched: a hard failure, not just a lint warning,
 * because a syncer silently touching the wrong count is exactly the failure mode this
 * whole script exists to prevent.
 *
 * IMPORTANT: pages/testimonials.html is otherwise hand-maintained (see AGENTS.md
 * "Data" and the retirement note below): the displayed review CARDS are a hand-curated
 * subset (the JSON pool is a superset of what is shown), with per-card review photos,
 * ordering, and copy that are not derivable from the JSON alone; the nav (including the
 * dropdown hover JS), footer, hero, and styles are the site's current hand-crafted
 * design. The previous generative build script (scripts/build-testimonials-html.js)
 * rendered an outdated design and silently dropped the dropdown JS and the
 * review-photo images on quote cards, so it was retired (2026-05-31) in favor of this
 * surgical count-syncer, which was itself extended site-wide (2026-08-15) as part of
 * the weekly review-batch cadence plan. Previously it rewrote only
 * pages/testimonials.html, leaving ~65 other pages carrying the same surfaces to be
 * updated by hand or ad-hoc sed on every pass.
 *
 * Usage:
 *   node scripts/build/sync-review-counts.js            # rewrite (apply), idempotent
 *   node scripts/build/sync-review-counts.js --check     # verify only (exit 1 on drift),
 *                                                          used by `npm test`
 *   node scripts/build/sync-review-counts.js --publish   # weekly Track B promotion step:
 *                                                          sets publishedCount =
 *                                                          totalReviewsOnListing (warns
 *                                                          loudly on a decrease, but
 *                                                          allows it, since Google can
 *                                                          filter reviews and the site
 *                                                          must follow the listing down),
 *                                                          then performs the full sync.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..', '..');
const CHECK = process.argv.includes('--check');
const PUBLISH = process.argv.includes('--publish');

const SKIP_DIRS = new Set(['node_modules', 'test-results', '.staging', 'pagefind', '.git', '.claude']);

function collectHtmlFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      results.push(...collectHtmlFiles(path.join(dir, entry.name)));
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      results.push(path.join(dir, entry.name));
    }
  }
  return results;
}

// Each surface's regex captures the target digits as group 1. Replacement is done by
// swapping that exact captured substring inside the full match, so every surface below
// shares one apply/detect code path.
const SURFACES = [
  {
    name: 'AggregateRating reviewCount',
    regex: /"reviewCount"\s*:\s*"(\d+)"/g,
  },
  {
    name: 'N Google reviews (rated-5.0 prose, meta descriptions, hero-rating copy + aria-label)',
    regex: /\b(\d+) Google reviews\b/g,
  },
  {
    name: 'Read all N reviews (link text)',
    regex: /Read all (\d+) reviews/g,
  },
  {
    name: 'testimonials-page "Google Reviews" stat number',
    regex: /id="google-review-total"[^>]*>(\d+)</g,
  },
];

// The "All (N)" pill counts DISPLAYED CARDS, not the GBP total: it must never move as
// a side effect of this script. This is the regression guard called out in the plan.
const PILL_REGEX = /All \(\d+\)/g;

function extractPills(content) {
  return content.match(PILL_REGEX) || [];
}

function assertPillsUnchanged(filePath, before, after) {
  const beforePills = extractPills(before);
  const afterPills = extractPills(after);
  if (JSON.stringify(beforePills) !== JSON.stringify(afterPills)) {
    throw new Error(
      `sync-review-counts: REGRESSION - the "All (N)" filter pill in ${path.relative(repoRoot, filePath)} ` +
      `changed from ${JSON.stringify(beforePills)} to ${JSON.stringify(afterPills)}. That pill counts displayed ` +
      `cards, not the GBP total, and must never be touched by this script. Aborting without writing anything.`
    );
  }
}

// Rating guard (see the docblock). Each pattern captures a stated one-decimal rating as
// group 1; every one must equal the pool mean rounded to one decimal.
const RATING_SURFACES = [
  { name: 'AggregateRating ratingValue', regex: /\{[^{}]*"AggregateRating"[^{}]*\}/g, inner: /"ratingValue"\s*:\s*("[^"]*"|[^,}\s]+)/ },
  { name: 'hero "R &middot; N Google reviews" span', regex: /(\d\.\d) &middot; \d+ Google reviews/g },
  { name: 'hero "R, N Google reviews" aria-label', regex: /(\d\.\d), \d+ Google reviews/g },
  { name: '"N Google reviews, rated R" prose', regex: /\d+ Google reviews[^<."]{0,60}?, rated (\d\.\d)/g },
  { name: 'about-page "R ★★★★★ · N Google reviews" line', regex: /(\d\.\d) ★+ · \d+ Google reviews/g },
  // Meta tags only, so an article sentence such as "a 4.5-rated model" can never trip it.
  { name: '"R-rated" meta description', regex: /<meta\s[^>]*?content="[^"]*?\b(\d\.\d)-rated\b/g },
  { name: 'testimonials-page "Google Rating" stat', regex: /&#9733;(?:<\/span>)?\s*(\d\.\d)<\/div>\s*<div[^>]*>\s*Google Rating<\/div>/g },
];
const RETIRED_PHRASE = /verified 5-star Google reviews/gi;

// The two testimonials-page stats exist once each, so a markup change that stops a regex
// from matching must fail here. It happened: a redesign turned the "Google Reviews" label
// into a link, and the stat stayed at 171 while every other surface moved to 173.
function assertStatsReadable() {
  const page = fs.readFileSync(path.join(repoRoot, 'pages', 'testimonials.html'), 'utf8');
  for (const s of [...SURFACES, ...RATING_SURFACES].filter((x) => x.name.startsWith('testimonials-page'))) {
    const n = [...page.matchAll(s.regex)].length;
    if (n !== 1) throw new Error(`sync-review-counts: expected one ${s.name} on pages/testimonials.html, the regex matched ${n}`);
  }
}

function googleMeanRounded(pool) {
  const ratings = pool.reviews
    .filter((r) => r.source === 'google' && typeof r.rating === 'number')
    .map((r) => r.rating);
  if (!ratings.length) throw new Error('sync-review-counts: no Google ratings in data/testimonials.json');
  const mean = ratings.reduce((a, b) => a + b, 0) / ratings.length;
  return { mean, count: ratings.length, shown: mean.toFixed(1) };
}

function findRatingIssues(content, shown) {
  const issues = [];
  for (const s of RATING_SURFACES) {
    for (const m of content.matchAll(s.regex)) {
      if (s.inner) {
        // JSON-LD: read the value as written. A quoted string is compared without its
        // quotes; an unquoted number (5 or 5.0) or a missing key is reported as such,
        // never as "undefined" (it still fails: schema here always quotes the rating).
        const raw = (m[0].match(s.inner) || [])[1];
        if (raw === undefined) { issues.push(`AggregateRating block has no ratingValue, pool mean rounds to "${shown}"`); continue; }
        if (!raw.startsWith('"')) { issues.push(`${s.name} states unquoted ${raw}; write it as the string "${shown}" (pool mean)`); continue; }
        const value = raw.slice(1, -1);
        if (value !== shown) issues.push(`${s.name} states "${value}", pool mean rounds to "${shown}"`);
        continue;
      }
      const value = m[1];
      if (value !== shown) issues.push(`${s.name} states "${value}", pool mean rounds to "${shown}"`);
    }
  }
  // An AggregateRating the object regex cannot read (e.g. one holding a nested object)
  // must fail loudly rather than be skipped.
  const aggregateTotal = (content.match(/"AggregateRating"/g) || []).length;
  const aggregateRead = (content.match(RATING_SURFACES[0].regex) || []).length;
  if (aggregateRead !== aggregateTotal) {
    issues.push(`${aggregateTotal - aggregateRead} AggregateRating block(s) the guard cannot read; keep each one a flat object`);
  }
  const retired = content.match(RETIRED_PHRASE);
  if (retired) issues.push(`retired phrase "verified 5-star Google reviews" x${retired.length}`);
  return issues;
}

// Applies every surface's substitution to `content`, returning the new content plus the
// set of surface names that actually changed (for reporting).
function syncContent(content, N) {
  let next = content;
  const changedSurfaces = new Set();
  for (const surface of SURFACES) {
    next = next.replace(surface.regex, (fullMatch, digits) => {
      if (digits === N) return fullMatch;
      changedSurfaces.add(surface.name);
      return fullMatch.replace(digits, N);
    });
  }
  return { next, changedSurfaces };
}

// For --check: find drift without writing, reporting the actual (wrong) value found.
function findDrift(content, N) {
  const drift = [];
  for (const surface of SURFACES) {
    for (const m of content.matchAll(surface.regex)) {
      if (m[1] !== N) {
        drift.push({ surface: surface.name, found: m[1] });
      }
    }
  }
  return drift;
}

function main() {
  const dataPath = path.join(repoRoot, 'data', 'testimonials.json');
  const pool = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const google = pool._meta.sources.google;

  assertStatsReadable();

  // Rating guard first, in every mode, so nothing is written while a stated rating is wrong.
  const rating = googleMeanRounded(pool);
  const ratingIssues = [];
  // Tracked files only: gitignored previews and critique scratch copies (.audits/,
  // progress/) keep old wording and must not fail a local run.
  const trackedHtml = require('child_process')
    .execFileSync('git', ['ls-files', '-z', '--', '*.html'], { cwd: repoRoot })
    .toString().split('\0').filter(Boolean).map((f) => path.join(repoRoot, f));
  for (const filePath of trackedHtml) {
    for (const issue of findRatingIssues(fs.readFileSync(filePath, 'utf8'), rating.shown)) {
      ratingIssues.push(`  - ${path.relative(repoRoot, filePath).split(path.sep).join('/')}: ${issue}`);
    }
  }
  if (ratingIssues.length) {
    console.error(`sync-review-counts: stated Google rating does not match the pool (mean of ${rating.count} Google ratings = ${rating.mean.toFixed(3)}, rounds to ${rating.shown}):`);
    ratingIssues.forEach((line) => console.error(line));
    console.error('Ratings are never rewritten by this script. If the mean has moved, the "5.0" wording and schema need an owner decision (P6-69, 2026-12-05).');
    process.exit(1);
  }

  if (PUBLISH) {
    const oldPublished = google.publishedCount;
    const newPublished = google.totalReviewsOnListing;
    if (typeof newPublished !== 'number' || !Number.isInteger(newPublished) || newPublished <= 0) {
      console.error(`sync-review-counts --publish: totalReviewsOnListing is missing or invalid (got: ${JSON.stringify(newPublished)}). Refusing to publish.`);
      process.exit(1);
    }
    if (newPublished !== oldPublished) {
      if (newPublished < oldPublished) {
        console.warn('');
        console.warn('*************************************************************************');
        console.warn(`*  WARNING: publishedCount is DECREASING (${oldPublished} -> ${newPublished}).`);
        console.warn('*  Google appears to have filtered one or more reviews from the live');
        console.warn('*  listing since the last publish. The site is following the listing');
        console.warn('*  down, per the weekly review-batch cadence plan. This is expected');
        console.warn('*  behavior, not an error, but confirm it against the owner-supplied');
        console.warn('*  GBP screenshot before committing.');
        console.warn('*************************************************************************');
        console.warn('');
      } else {
        console.log(`sync-review-counts --publish: publishedCount increasing ${oldPublished} -> ${newPublished}.`);
      }
      google.publishedCount = newPublished;
      fs.writeFileSync(dataPath, JSON.stringify(pool, null, 2) + '\n', 'utf8');
    } else {
      console.log(`sync-review-counts --publish: publishedCount already matches totalReviewsOnListing (${newPublished}). No JSON change.`);
    }
  }

  const publishedCount = google.publishedCount;
  if (!Number.isInteger(publishedCount) || publishedCount <= 0) {
    console.error(`sync-review-counts: _meta.sources.google.publishedCount is missing or not a positive integer (got: ${JSON.stringify(publishedCount)}). Refusing to sync against an invalid value.`);
    process.exit(1);
  }
  const N = String(publishedCount);

  const htmlFiles = collectHtmlFiles(repoRoot);

  if (CHECK) {
    const driftByFile = [];
    for (const filePath of htmlFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      const drift = findDrift(content, N);
      if (drift.length) {
        driftByFile.push({ file: path.relative(repoRoot, filePath).split(path.sep).join('/'), drift });
      }
      // Run the pill guard in --check too: it should never fire (the regexes above
      // never touch the pill), but if a future surface regex ever does, --check must
      // catch it before anyone runs the apply mode.
      const { next } = syncContent(content, N);
      assertPillsUnchanged(filePath, content, next);
    }

    if (driftByFile.length) {
      console.error(`sync-review-counts --check: stale review counts on ${driftByFile.length} file(s) (expected publishedCount=${N}):`);
      for (const { file, drift } of driftByFile) {
        for (const d of drift) {
          console.error(`  - ${file}: ${d.surface} - found "${d.found}", expected "${N}"`);
        }
      }
      console.error('Run `npm run build:review-counts` and commit the result.');
      process.exit(1);
    }
    console.log(`sync-review-counts --check: all review-count surfaces match publishedCount (${N}). OK`);
    return;
  }

  // Apply mode.
  let filesChanged = 0;
  const changedSummary = [];
  for (const filePath of htmlFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const { next, changedSurfaces } = syncContent(content, N);
    if (next === content) continue;
    assertPillsUnchanged(filePath, content, next);
    fs.writeFileSync(filePath, next, 'utf8');
    filesChanged++;
    changedSummary.push(`${path.relative(repoRoot, filePath).split(path.sep).join('/')} (${[...changedSurfaces].join(', ')})`);
  }

  if (filesChanged === 0) {
    console.log(`sync-review-counts: already in sync at ${N} reviews. No changes.`);
  } else {
    console.log(`sync-review-counts: synced ${filesChanged} file(s) to ${N} reviews:`);
    changedSummary.forEach((line) => console.log(`  - ${line}`));
  }
}

main();
