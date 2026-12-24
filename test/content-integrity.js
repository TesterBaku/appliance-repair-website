/**
 * content-integrity.js — content/SEO regression guards
 *
 * Thirty-two enforced checks (EXIT 1 on any failure) plus one informational report
 * (title-length, never fails). Each enforced check exists because a real bug
 * shipped before it was added:
 *
 *   review-count   — every page with a JSON-LD `AggregateRating.reviewCount` must match
 *                    `data/testimonials.json` `_meta.sources.google.publishedCount`
 *                    (what the site currently claims). This check parses only that one
 *                    JSON-LD field; it does NOT touch the prose count surfaces (the
 *                    "N Google reviews, rated 5.0" copy, "Read all N reviews",
 *                    hero-rating text/aria-label, the testimonials stat, or the
 *                    meta/og/twitter descriptions) — those are enforced separately by
 *                    `scripts/build/sync-review-counts.js --check`, which rewrites them
 *                    from the same `publishedCount` field. There are three counters
 *                    under `_meta.sources.google`, split 2026-08-15 by the weekly
 *                    review-batch cadence plan so daily capture and weekly
 *                    publishing can move independently:
 *                      - `totalReviewsOnListing` — the live GBP listing total,
 *                        free to move daily as reviews are captured, and may move
 *                        DOWN if Google filters a review.
 *                      - `publishedCount` — what the website currently claims.
 *                        Moves only during a weekly publish batch. This is what
 *                        `AggregateRating.reviewCount` and every visible count
 *                        surface must equal, and what this check validates against.
 *                      - `capturedCount` — how many reviews are transcribed into
 *                        the pool. Internal only, never rendered on any page.
 *                    This check also asserts `publishedCount <= totalReviewsOnListing`
 *                    (the site must never claim more reviews than the live listing
 *                    shows) and that both `publishedCount` and `totalReviewsOnListing`
 *                    are present and positive integers (a missing or garbled field on
 *                    either side fails loudly, not silently — see the guard code).
 *                    Before the split, this check compared against
 *                    `totalReviewsOnListing` directly, which meant a daily capture
 *                    bump (before that week's publish batch ran) would fail CI on
 *                    every branch for up to six days. Added 2026-05-21 after PRs
 *                    #374–377 spent 4 commits reconciling 5 different count values
 *                    across 32 files; split into `publishedCount` 2026-08-15.
 *
 *   testimonial-pill-count — the "All (N)" filter pill on pages/testimonials.html must equal
 *                    the number of `.t-card` elements rendered in #reviews-grid. This is a
 *                    DIFFERENT number from review-count: that mirrors the public GBP listing
 *                    total, this counts the curated cards on the page. Nothing enforced it
 *                    before, so it drifted silently (All (95) against 98 cards, then All (97)
 *                    against 100). Added 2026-07-29 after reviewers flagged it on two PRs.
 *
 *   business-tenure — no HTML file may contain "8+ years" or "over 8 years" in a
 *                    business-tenure context. The string itself is the regression
 *                    signal. Allowed phrasing: "9+ years" / "over 9 years".
 *                    (Appliance-age "8 years old" patterns are NOT flagged.)
 *                    Added 2026-05-21 after PR #374.
 *
 *   meta-desc-len  — every article's AND every pages/ file's `<meta name="description">`
 *                    must be ≤ 160 chars so Google SERPs render it without truncation.
 *                    Added 2026-05-21 after PR #359 trimmed 26 articles. Widened from
 *                    articles-only to include pages/ on 2026-08-09: 18 of 80 files in
 *                    pages/ were over the limit and invisible to this check, worst at
 *                    186 chars. An articles-only guard on a site whose commercial
 *                    landing pages all live in pages/ was guarding the wrong half.
 *
 *   og-desc-sync   — every article's and every pages/ file's `og:description` AND
 *                    `twitter:description` must equal its `name="description"`.
 *                    Divergence was the bug in PR #359 review.
 *                    Added 2026-05-21; widened to pages/ 2026-08-09 alongside
 *                    meta-desc-len, which immediately found one stale og:description
 *                    (dryer-repair-orange-county). `twitter:description` was left
 *                    unchecked at that point and 8 files had drifted; they were
 *                    reconciled and the check extended 2026-08-21 (P6-41). A file with
 *                    no twitter:description is skipped, not failed: 15 pages carry none,
 *                    404.html plus 14 redirect stubs from PR #337 (6 flat at the root,
 *                    8 more as <slug>/index.html), and none carries a description or an
 *                    og:description either. What a stub owes is a separate open question
 *                    in tasks/backlog.md. All 15 are outside descChecked today.
 *
 *   schema-headline-sync — every article's JSON-LD `headline` must equal the H1 text.
 *                    Catches the schema-drift bug fixed in PR #363.
 *                    Added 2026-05-21. WIDENED 2026-09-03 (P6-27): the original
 *                    `if (!hl || !h1m) continue` skipped identically whether the page had
 *                    no JSON-LD headline (fair, nothing to compare) or NO H1 AT ALL (a real
 *                    content bug), so retagging an article's <h1> to <h2> shipped clean.
 *                    Now only "no headline" is skipped; a page with a headline but no H1 is
 *                    a FAIL. Measured against the live corpus before deciding severity
 *                    (per the backlog item, which did not itself specify FAIL vs
 *                    informational): 0 of 76 articles currently have a headline with no H1,
 *                    so this ships as a pure regression guard, same precedent as
 *                    faq-schema-presence.
 *
 *   modified-time-sync — every article's `article:modified_time` meta must equal its
 *                    JSON-LD `dateModified`. Catches the drift bug fixed in PR #358
 *                    review.
 *                    Added 2026-05-21.
 *
 *   analytics-present — every page that renders the site nav (`<nav class="nav">`)
 *                    must load `analytics.js` (GA event tracking, contact-form
 *                    tracking, and keyboard-accessible dropdown nav all live there).
 *                    Added 2026-05-31 after 6 pages (testimonials + 5 articles)
 *                    shipped without it.
 *
 *   ga-tag         — every nav-bearing page must carry the Google tag: the gtag.js
 *                    loader for G-TSFHKJ6ZEK, a matching `gtag('config', …)` call,
 *                    positioned as the FIRST child of `<head>`, exactly once.
 *                    AGENTS.md has made this a FAIL gate on every new page since the
 *                    rule was written and `/review` is told to flag a missing tag,
 *                    but nothing verified it until 2026-08-02: `analytics-present`
 *                    above checks `analytics.js`, our own click-event script, which
 *                    is a DIFFERENT file. A documented gate enforced only by memory.
 *
 *   jsonld-valid   — every `<script type="application/ld+json">` block on every
 *                    page must be valid JSON. No other test parses JSON-LD, so
 *                    broken structured data ships silently. Added 2026-05-31 after
 *                    a pre-existing missing comma in a Review[] array on the Miele
 *                    hub was found during the LocalBusiness @id consolidation.
 *
 *   footer-self-contained — the single-sourced footer (partials/footer.html) and
 *                    every injected footer must contain no CSS var() references.
 *                    The footer is stamped into the 46 article pages, which do not
 *                    load shared.css, so any var() resolves to nothing and the text
 *                    falls back to the dark body color (invisible) on the dark
 *                    footer. Added 2026-06-03 after the brand column shipped
 *                    invisible on every article (PR #470).
 *
 *   iso8601-timestamps — every Google-consumed content timestamp (Article/
 *                    VideoObject datePublished/dateModified/uploadDate + OG
 *                    article:*_time) must be full ISO 8601 with a timezone offset
 *                    (2026-06-04T00:00:00+00:00). Bare dates fail Google's
 *                    validator (missing timezone; hard-fails uploadDate).
 *                    Review.datePublished is exempt (reduced-precision GBP dates).
 *                    Added 2026-06-04 after two hubs shipped date-only.
 *
 *   article-mobile-chrome — every articles/article-*.html must (a) hide the header
 *                    "Request a Repair" button (`.nav-cta { display: none }`) at
 *                    <=768px so the mobile header does not cram, and (b) include the
 *                    sticky bottom Call/Request bar (`class="sticky-mobile-bar"`), the
 *                    primary mobile booking CTA. Articles carry their own inline nav
 *                    CSS (no shared.css), so this drifts silently. See
 *                    .claude/skills/mobile-design/SKILL.md. Added 2026-07-19 after 46
 *                    articles shipped a cramming mobile header (PR #610) and 44
 *                    lacked the sticky bar (PR #611).
 *
 *   hamburger-cascade: a real production bug, found 2026-08-18 during review of
 *                    PR #752 (backlog P6-56): two articles declared an
 *                    unconditional `.nav-hamburger { display: none; ... }` rule
 *                    AFTER the `@media (max-width: 768px) { .nav-hamburger {
 *                    display: flex; } }` rule meant to show it on mobile. CSS
 *                    resolves two equal-specificity rules by SOURCE ORDER, not
 *                    by which one sits inside a media query, so the later
 *                    unconditional rule always won and the hamburger was
 *                    display:none at every viewport, on any screen size, so the
 *                    mobile nav drawer could never be opened. The correct
 *                    order (unconditional rule FIRST, media-query override
 *                    LAST) is proven in-repo by
 *                    articles/article-maintenance-skip-cost-los-angeles-county.html,
 *                    whose "HAMBURGER NAV (mobile)" block carries the same
 *                    explanatory comment this check exists to enforce. Scoped
 *                    to every HTML file this script already enumerates that
 *                    inlines its OWN `.nav-hamburger` display rule (articles
 *                    carry their own nav CSS; see article-mobile-chrome above);
 *                    hub/static pages that get the hamburger from
 *                    shared.css declare no inline rule and are skipped
 *                    cleanly, the same widening precedent as meta-desc-len.
 *                    Parses the `<style>` block with a brace-depth walk (not
 *                    a raw line-number comparison of two greps), stripping
 *                    comments first so a comment sitting between two rules
 *                    can never glue onto the next selector's text, so
 *                    whether a rule sits inside `@media` is judged
 *                    structurally rather than by position alone. It reasons
 *                    only about inline `<style>` rules selecting exactly
 *                    `.nav-hamburger` (comma-separated groups included), so
 *                    external sheets, higher-specificity compound selectors,
 *                    `!important` and inline `style=` are outside its reach:
 *                    the full boundary is written out above the check itself.
 *
 *   nav-phone-mobile (P6-57b): the header `tel:` link had no width constraint
 *                    and no rule hiding it at any breakpoint, so it wrapped
 *                    inside the header rather than shrinking to fit: measured
 *                    at 63x30 across 2 lines at 375px, and 43x45 across 3 lines
 *                    at 320px, identically on all 151 pages that carry it.
 *                    Fixed with (a) a stable `class="nav-phone"` hook on the
 *                    header phone link (single-sourced in
 *                    partials/nav-main.html and partials/nav-article.html) and
 *                    (b) a `@media (max-width: 480px) { .nav-phone { display:
 *                    none; } }` rule, since the sticky bottom Call/Request bar
 *                    already carries the call path below that width. This
 *                    check asserts both halves hold on every page whose
 *                    `<nav class="nav">` carries a `tel:` link (the separate
 *                    drawer CTA and sticky-bar `tel:` links, both outside
 *                    `<nav>`, are deliberately out of scope). LIMITATION: it
 *                    can only see whether the hiding rule's TEXT exists in a
 *                    stylesheet the page loads; it does not resolve the CSS
 *                    cascade, so a later or higher-specificity rule that
 *                    re-shows `.nav-phone` in the same stylesheet is invisible
 *                    to it, the same class of gap hamburger-cascade exists to
 *                    close for a different selector. Added 2026-08-18.
 *                    WIDENED 2026-08-19 (PR #755 follow-up): the hide rule's
 *                    entire justification is that the sticky bottom Call/Request
 *                    bar carries the call path below 480px, but nothing
 *                    actually verified that bar existed. The measurement that
 *                    justified the site-wide hide enumerated articles/ +
 *                    pages/ + index.html (151 pages) and never descended into
 *                    the pages/blog/ subdirectory, while the CSS sweep itself
 *                    correctly hid the header phone on all 159 pages
 *                    including those 7 category landers, which carry no
 *                    sticky-mobile-bar at all, leaving them with zero call
 *                    path in the viewport below 480px. Now, on any page where
 *                    the hide rule is `covered` (in scope of a stylesheet the
 *                    page loads), the check additionally requires a
 *                    `class="sticky-mobile-bar"` element containing a `tel:`
 *                    link, the same invariant article-mobile-chrome enforces
 *                    for articles, applied here to every page in scope of
 *                    this check.
 *
 *   non-person-reviewers — no page may display a `Review` (in JSON-LD) whose
 *                    `author.name` matches a data/testimonials.json record
 *                    flagged do-not-display (`nameFlag: "non-person"`, or a
 *                    `_note` field matching /do not display/i, e.g. a Google
 *                    Maps business/music-entity listing that isn't a real
 *                    customer). Catches drift where a flagged record is
 *                    scrubbed from one page (e.g. a brand hub) but left on
 *                    another. Added 2026-07-25 after "Jeff Lane Songs" (a
 *                    Google Maps music-entity listing, not a customer) was
 *                    found still displayed on pages/testimonials.html, even
 *                    though it had already been removed from the brand hubs.
 *
 *   faq-jsonld-parity — every visible FAQ accordion item must match its FAQPage
 *                    JSON-LD entry, comparing RENDERED text (tags stripped,
 *                    entities decoded, whitespace collapsed) so wrapping existing
 *                    words in a link is correctly a non-event while a real wording
 *                    change fails. Also rejects raw HTML inside a Question/Answer,
 *                    and fails loudly if a page has a FAQPage node but no accordion
 *                    items could be parsed (vacuous-pass guard). A RATCHET against
 *                    test/faq-parity-baseline.json: fails on new drift, on any file
 *                    that gets worse, and on any file fixed but left in the
 *                    baseline, so the debt can only shrink. Added 2026-07-31 during
 *                    the PR #655 review, which found that NOTHING in npm test had
 *                    ever compared the two — the first complete run turned up 375 drifted fields
 *                    across 87 of 137 FAQ pages. Paying that down is P6-12.
 *
 *   contrast-aa    — every CSS rule declaring BOTH a literal-hex color and a
 *                    literal-hex background must clear WCAG AA: 4.5:1 for body
 *                    text, 3:1 for large text (>=24px, or >=18.66px at weight
 *                    >=700). Gradients are checked at EVERY stop, because the
 *                    original failure was at the light end while the dark end
 *                    passed. Added 2026-07-31: the #655 critique found .cta-box at
 *                    3.83:1 and the footer at 4.38:1, and fixing only those two
 *                    (PR #657) proved to be treating symptoms — a systematic scan
 *                    then found 18 failing rule/colour combinations across 86
 *                    files, all one root cause. #e84c1e (craftsmans-ember) is
 *                    3.83:1 against white in BOTH directions, so it cannot carry
 *                    small text as a background OR as a foreground, and it was
 *                    doing both. The v2 hub tokens live on `.v2 { }`, not :root, and
 *                    resolve for selectors that are `.v2` or `.v2-…` only (2026-11).
 *                    LIMITATION: literal hex only. var()/rgba() rules
 *                    need runtime resolution and are covered by the in-browser
 *                    probes in test/functional.spec.js; the deferred count is
 *                    printed in the summary so the gap stays a known number.
 *
 *   faq-schema-presence — any page rendering >=3 FAQ accordion items must carry a
 *                    FAQPage JSON-LD node. faq-jsonld-parity compares the two when
 *                    BOTH exist, so deleting the whole schema block passed it clean.
 *                    Presence is a different assertion from parity, hence a separate
 *                    check rather than a muddier one. Added 2026-08-01 (P6-13, raised
 *                    in the PR #656 review). All 137 FAQ pages already comply, so it
 *                    ships green as a pure regression guard.
 *
 *   gallery-parity — any page with an ImageGallery JSON-LD node must list exactly
 *                    the photos it renders: same set both ways, no duplicate
 *                    contentUrl, and every listed file present in the repo. Added
 *                    2026-08-03 (P6-6) after pages/recent-repairs.html was found
 *                    rendering 33 repair photos against 29 ImageObject entries —
 *                    4 repairs absent from the structured data. jsonld-valid only
 *                    parses the block and the link checker only follows <a href>,
 *                    so the gap was invisible. Keyed on the schema type and on the
 *                    image directories the gallery itself references, not on a
 *                    filename or a card class, so a future gallery page is covered
 *                    on arrival.
 *
 *   brand-tier     — a brand may only appear inside a PREMIUM enumeration if
 *                    seo-content.md tiers it premium, and every stated company
 *                    diagnostic fee must be one of the three rule-defined values
 *                    ($99 everywhere, $49 additional unit). Added
 *                    2026-08-03 after Bosch was found marketed as premium on 3
 *                    cost hubs and 6 city hubs, in copy AND FAQPage JSON-LD,
 *                    while the rule tiers it standard. Gates only the two
 *                    machine-checkable shapes (.brand-tier.premium card and a
 *                    "Premium (…)" parenthetical); prose is left to review,
 *                    because a checker that guesses at English produces false
 *                    failures and gets muted.
 *
 *   tel-target     — every `tel:` href must be a dialable E.164 US number
 *                    (tel:+1 then 10 digits) AND the whole site must agree on one
 *                    number. Added 2026-08-09 after a scan found 7
 *                    `tel:+194****5365` links live on two hub pages, including the
 *                    Long Beach hub's sticky mobile call bar — the primary mobile
 *                    booking CTA. A masked number does not dial. Nothing caught it:
 *                    links.js only resolves internal .html hrefs, and analytics.js
 *                    fires `phone_click` on the click regardless of whether the
 *                    target is dialable, so GA4 looked normal while taps went
 *                    nowhere. The equality half matters as much as the format half:
 *                    a transposed digit is well-formed and still wrong.
 *
 *   umbrella-range : inside a single FAQ answer or a single AI-answer-block
 *                    paragraph, a "governing" summary range ("Most washer repairs
 *                    run between $120 and $450") must actually bound the CEILING of
 *                    every other dollar range itemized in that same block. A
 *                    sub-item range whose top exceeds the stated umbrella ("a
 *                    control board reaches $230 to $490 ... and a transmission job
 *                    runs $400 to $800") gives the reader two different answers
 *                    from one paragraph. Added 2026-08-16 (branch
 *                    fix/cost-hub-price-contradictions) after this exact
 *                    contradiction was found live on 11 cost-hub FAQ/AI-answer
 *                    blocks and hand-fixed.
 *                    SCOPE, deliberately narrow: only FAQPage JSON-LD answer text,
 *                    `.ai-block p` and `.service-area p` prose, and `.callout-blue` prose are scanned
 *                    (matching the defect class, not every dollar figure on the
 *                    page). The governing
 *                    range must be the first dollar range in the block, verb-
 *                    anchored (run/runs/land/lands/fall/falls/cost/costs, optional
 *                    "between", then a range), the ONLY range in its own sentence
 *                    (not a "$A for X, $B for Y" parallel list), and its subject
 *                    must name "repair(s)" within the first 40 characters (the
 *                    true grammatical subject, not a trailing aside on one named
 *                    part). Only the upper bound is enforced: a sub-item priced
 *                    below the governing floor is a typical/median statement
 *                    admitting a cheaper outlier, not the "reader gets two
 *                    ceilings" contradiction this check targets. A known,
 *                    documented gap remains on 2 files this branch did not touch;
 *                    see the check's own comment block for the exact strings and
 *                    reasoning.
 *
 *                    Second known gap, found in review of #744, CLOSED
 *                    2026-09-03 (P6-24 Slice A-2 item 3): the AI-answer scan
 *                    now also matches class="callout-blue" (recounted by a
 *                    recursive grep at fix time: 70 files carry the class, not
 *                    the 69 first estimated in review of #744; one more file
 *                    picked up the class since; see extractFaqAiBlocks()).
 *                    That gap is how a "$150 to $600" claim once survived on
 *                    article-gas-vs-electric-range-repair-cost-orange-county.html
 *                    while the FAQ three sections down said "$100 to $600";
 *                    that specific figure had already been hand-fixed to
 *                    "$100 to $600" by the time this widening landed, so it is
 *                    cited here as the historical motivation, not a live find.
 *                    The false-positive sweep across all 70 files this comment
 *                    used to defer found zero: every live callout-blue block is
 *                    plain text directly inside the div (a leading <strong>
 *                    label, no nested <p>), and of the ~75 such blocks
 *                    sitewide, only 2 parse as a governing range at all
 *                    (article-maintenance-skip-cost-los-angeles-county.html's
 *                    "$350 to $650" sealed-system line and
 *                    article-microwave-not-heating-mission-viejo.html's
 *                    "$100 to $250" line): both are the ONLY dollar range in
 *                    their own callout-blue div, so neither has anything to
 *                    check against and both are correctly silent. No exclusion
 *                    rule was needed or added.
 *                    Two exemptions are structural, not textual: the sanctioned
 *                    "The one exception above that range is X, which runs $A-$B"
 *                    clause (PR #696) is carved out before governing detection so
 *                    it can never be mistaken for the umbrella or flagged against
 *                    it; a range whose 80 characters of leading context name a
 *                    premium brand (Sub-Zero, Wolf, Viking, Thermador, Miele) is
 *                    treated as deliberate brand segmentation, not a violation.
 *                    Bare single figures ($99 diagnostic fee) never match the
 *                    two-number range pattern, so they are excluded automatically.
 *
 *   srcset-width   — every `srcset="…"` / `imagesrcset="…"` candidate of the form
 *                    "<url> <N>w" must declare the image's REAL intrinsic pixel
 *                    width, decoded from the file's own WebP/PNG/JPEG header, not
 *                    copied from a filename or eyeballed. This exact defect class
 *                    was found, half-fixed, and re-found at 5x scale across THREE
 *                    separate audits before this check existed, because every
 *                    pass fixed the instances in front of it and none added a
 *                    gate: 2026-08-11 recorded 4 files; a 2026-08-16 full-site
 *                    scan (branch fix/srcset-width-descriptors) found 22 files
 *                    across 42 occurrences, several of them files whose own NAME
 *                    claims a width ("-800w.webp") the header disagrees with. An
 *                    overstated descriptor makes the browser pick a too-small
 *                    file for a slot it cannot fill, so job-photo galleries
 *                    render soft on retina; an understated one wastes bytes
 *                    already paid for. `x` density descriptors and SVG sources
 *                    are skipped (counted in the summary, not silently dropped).
 *                    A missing file or an undecodable header fails LOUDLY rather
 *                    than being skipped — a silent skip is how this class of bug
 *                    survived three audits. Added 2026-08-16.
 *
 *   area-served-parity — on any page that renders at least one
 *                    `<div class="city-name">…</div>` (a rendered city card —
 *                    anchor-wrapped hub link or plain info-only card, either
 *                    counts), every rendered `.city-name` must have a matching
 *                    `"City, CA"` entry in that page's LocalBusiness JSON-LD
 *                    `areaServed` array, and vice versa (except entries ending in
 *                    `County, CA`, which are region-level and card-less by
 *                    design). A qualifying page with zero `areaServed` entries
 *                    at all fails with a single summary line rather than one
 *                    per card. Parses the JSON-LD with JSON.parse rather than
 *                    regexing the array out of raw HTML, so a hand-wrapped
 *                    multi-line array or reordered field never confuses it.
 *                    Added 2026-08-17 after pages/service-areas.html was found
 *                    naming San Clemente, Aliso Viejo, Cypress, and Placentia in
 *                    its lede, its FAQ JSON-LD, and its own city-card grid, while
 *                    omitting all four from `areaServed` — the machine-readable
 *                    half of the page contradicted the human-readable half.
 *                    Originally gated qualification on an anchor-wrapped
 *                    `.city-card…` element; that gate had a silent no-op
 *                    (converting every anchor card to a plain info-only div
 *                    left all city names rendered but made zero pages qualify,
 *                    so the check passed on the page it exists to protect).
 *                    Widened to qualify on `.city-name` alone the same day —
 *                    a silent skip is how this class of bug survived three
 *                    audits.
 *
 *   hero-preload   — every url() found inside ANY rule whose selector list
 *                    contains `.hub-hero-bg` at a real class-selector
 *                    boundary (a plain rule, a selector list like
 *                    `.hub-hero-bg, .other-hero`, a pseudo-element like
 *                    `.hub-hero-bg::before`, every such rule on the page
 *                    scanned, not just the first, and every url() inside
 *                    one rule's body counted, not just the first — so a
 *                    base rule plus a `@media` override with a different
 *                    mobile hero, and a multi-image shorthand like
 *                    `background: url(a), url(b);`, are all covered) must
 *                    carry a matching `<link rel="preload" as="image">` in
 *                    `<head>`, resolved against the page's own directory
 *                    (not a raw string compare) so two different relative
 *                    paths to the same file count as a match. The browser's
 *                    preload scanner cannot discover an image referenced
 *                    only from CSS, so a missing hint is a live LCP
 *                    regression. AGENTS.md ("CSS background-image heroes")
 *                    has required this since the hub-hero-bg pattern
 *                    shipped; only the manual scripts/add-hero-preload.mjs
 *                    backfill enforced it, and nothing verified the rule
 *                    held going forward. Added 2026-08-19 after
 *                    pages/services.html was found regressed: its
 *                    .hub-hero-bg rule loads ../images/hero-homepage.webp
 *                    but its only preload is for shared.css.
 *                    v2 hub template (2026-11): a page with a `<section
 *                    class="v2-hero">` has a <picture> hero, not a CSS one. Its
 *                    `.v2-hero-photo` webp <source srcset> must be matched by a
 *                    <head> preload whose imagesrcset/href URLs (resolved against
 *                    the page's directory) are all candidates of that source,
 *                    include its largest candidate, and whose imagesizes equals
 *                    the source's sizes; the hero <img> must not be
 *                    loading="lazy". v2 pages are counted in the summary.
 *                    A hero marked `v2-hero--plain` (text-only, the Service Areas
 *                    page) needs no preload, but only while the page has no
 *                    `.v2-hero-photo` at all and the hero section itself holds no
 *                    <img> or <picture> (inline <svg> icons are fine): a plain
 *                    hero that carries a photo figure or a bare image fails, so
 *                    the modifier cannot skip the rule.
 *                    KNOWN LIMITATION: a hero image reached only through a
 *                    CSS custom property (`background-image:
 *                    var(--hero-img)`) is invisible to this check — a text
 *                    scan cannot resolve var() indirection, that needs a
 *                    real CSS parser/cascade. Stated explicitly rather than
 *                    left implicit; see the "KNOWN LIMITATION" note on the
 *                    check itself.
 *
 *   brand-tile-links: on a v2 brand hub (`ul.v2-cross`), a recent-repairs tile whose
 *                    photo has an entry WITH an id on pages/recent-repairs.html must link
 *                    to `recent-repairs.html#<that id>`, label "See this repair". Matched
 *                    on the image filename stem (a trailing -480w/-800w/-1024w is ignored).
 *                    Added 2026-11-15 after the PR #975 review found Bosch, Viking and DCS
 *                    tiles linking to a service page instead. Appliance service pages are
 *                    out of scope on purpose: they link a brand's tile to that brand's hub.
 *   picture-source-parity: inside a `<picture>`, every `<source srcset>` candidate must be
 *                    the same image as the `<img src>` fallback (same filename stem; a
 *                    trailing -480w/-800w/-card-NNNw and the extension are ignored). A
 *                    browser that supports WebP shows the `<source>`, so a mismatch means
 *                    visitors see a different picture from the one the `<img>`, its alt
 *                    text and every other check describe. Added 2026-11-21 after four
 *                    dishwasher cards on pages/blog.html were found carrying a real job
 *                    photo in `<img>` and a stock photo in `<source>`: the page had served
 *                    the stock image while every gate, and a research pass that read only
 *                    the `<img>`, counted the card as showing the real photo.
 *   hub-redesign   — ratchet: every git-tracked .html page containing
 *                    `class="hub-hero"` must also contain `class="expect-strip"`
 *                    (the What to expect strip that marks the 2026-10 hub redesign),
 *                    unless the page is listed in test/hub-redesign-baseline.json
 *                    (repo-relative path -> short reason). The baseline can only
 *                    shrink: a listed page that already carries the strip FAILS (prune
 *                    it), and a listed path that does not exist FAILS. A page with a
 *                    `class="v2-hero"` section (the 2026-11 v2 hub template, which has no
 *                    hub-hero or expect-strip) is a hub too, counted in the summary and
 *                    redesigned by definition: it needs no strip, FAILS if it is still in
 *                    the baseline, and FAILS if it also carries `class="hub-hero"`
 *                    (half-migrated). The v2 match is a class token, so `v2-hero-grid`
 *                    and `v2-hero-photo` do not count. Added 2026-11-02
 *                    so a new hub cloned from a stale template can no longer ship on the
 *                    legacy layout unnoticed. Text scan of tracked files only, so a
 *                    scratch .html in the tree is ignored.
 *
 *   jobs-lead:     on every tracked page under pages/ that has `<h2 id="jobs-title"`, the
 *                    optional lead `<p>` after that h2 (inside its `.v2-head`) is held to
 *                    four rules. (a) At most 60 words once tags are stripped. (b) No
 *                    "latest", "newest", "this week", "this month", "this year" or "this
 *                    <month name>" as whole words, case-insensitive: the lead must never
 *                    claim to be current. (c) At most 3 links to `recent-repairs.html#<id>`.
 *                    (d) Each such id must exist as an `id="…"` on pages/recent-repairs.html
 *                    AND be the href of one of the page's own `a.v2-link` tiles inside an
 *                    `<article class="v2-job"`, so a highlighted job is always a tile the
 *                    visitor can see. No lead is fine. Rules (a) and (b) are a ratchet via
 *                    test/jobs-lead-baseline.json (repo-relative path -> reason, can only
 *                    shrink): a listed page that passes both FAILS (prune it), and a listed
 *                    path that does not exist FAILS. Rules (c) and (d) have no baseline.
 *                    Added 2026-12-01 with the Recent Repairs intro pilot (PR #1019) because a
 *                    prose list of every job went stale each time a job photo was added and
 *                    no test related the lead to the tiles.
 *
 *   v2-reviews-grid: every `<div class="v2-reviews ...">` container is a 2-column grid in
 *                    shared.css unless it also carries `v2-reviews--3` (3 columns). A
 *                    container whose `<figure class="v2-review">` count is a multiple of 3
 *                    must carry `v2-reviews--3`; any other count (2, 4) must not. Adding a
 *                    third card without the modifier left it alone on a 2-column row, and 0
 *                    of 9 agents in a blinded ablation added the modifier unprompted.
 *                    `--file <path>` restricts the scan to one file (may live outside the
 *                    repo), for proving the check fails on a scratch copy.
 *
 *   img-dimensions — every `<img>` tag that declares BOTH `width` and `height` attributes
 *                    must have those attributes roughly match the image FILE's real decoded
 *                    intrinsic aspect ratio, not just be present. Reuses the srcset-width
 *                    check's pure-Node WebP/PNG/JPEG header decoder (same three formats, same
 *                    "no dependency" discipline), extended to also read each format's height
 *                    field alongside width. A mismatch is only FAILED when the declared aspect
 *                    ratio (declared w/h) differs from the real one (real w/h) by more than
 *                    0.15 absolute — the point at which the browser's own reserved-space box
 *                    visibly shifts content once the real image paints (a CLS regression). A
 *                    mismatched-but-in-tolerance pair (e.g. an off-by-a-few-px export) is
 *                    counted and reported informationally, never failed. A RATCHET against
 *                    test/img-dimension-baseline.json, same semantics as tap-target-baseline.json
 *                    in test/functional.spec.js: a flagged img not in the baseline is a NEW
 *                    failure; a baseline entry no longer flagged (ratio fixed, or the page/img
 *                    no longer exists) is ALSO a failure, with a message to prune it — the
 *                    baseline can only shrink. Regenerate it with
 *                    `node test/content-integrity.js img-dimensions --write-img-baseline`.
 *                    Added 2026-09-02 after tasks/backlog.md recorded 853 local `<img>` tags
 *                    with both attributes, of which 202 across 75 files mismatch the real file
 *                    and 151 are wrong enough (>0.15 ratio) to cause layout shift. Local
 *                    images only: `src` is resolved against the page's own directory (site-
 *                    absolute `/...` from the repo root, else relative to the page), and
 *                    remote/`data:` sources are skipped — nothing to decode locally.
 *
 *   faq-cost-table-parity, P6-34's second half (tasks/backlog.md): on any page carrying
 *                    BOTH FAQPage JSON-LD and a cost table (an old-template `.cost-table`, or a v2-template
 *                    `<table class="v2-table">` whose header names a cost/range column, found by
 *                    findCostTables()), a dollar figure or range
 *                    inside a FAQ answer that names a part/job also priced in that page's
 *                    `.cost-table` must fall within the UNION of the matching table row(s)
 *                    (the "bake element vs broil element" trap: one FAQ phrase can
 *                    legitimately match two rows, and the check unions their ranges rather
 *                    than picking one). P6-34's first half, the umbrella-vs-itemized shape
 *                    WITHIN a single FAQ answer, is check 20 (umbrella-range); this check is
 *                    the cross-surface comparison PR #696 originally wanted but never got:
 *                    an answer agreeing with its own JSON-LD twin while contradicting the
 *                    rest of the page. Reuses num/RANGE_RE/EXCEPTION_RE/extractFaqAiBlocks
 *                    from the "Shared dollar-range helpers" block above check 20 (see there).
 *                    Matching is deliberately conservative (a miss over a false hit): a table
 *                    row label is split into "/"-or-"or"-separated alternatives, parenthetical
 *                    qualifiers stripped ("Heating element (electric)" -> "Heating element"),
 *                    and a FAQ window matches a row only when EVERY significant word of one
 *                    alternative is present in the window. Three window shapes, narrowest
 *                    first: a range wrapped in "(...)" right after its naming phrase; a
 *                    "$X to $Y for <phrase>" idiom (narrowed to just that phrase, not the
 *                    whole comma-joined list, see check 20's own ROUND 2 note on the same
 *                    false-positive shape); otherwise the whole sentence. Excluded, all found
 *                    live and adjudicated by reading the page rather than assumed: the
 *                    check-20 allow-marker ("The one exception above that range is ..."); a
 *                    new-appliance/replacement-unit price (NEW_UNIT_RE, allowing a brand name
 *                    between "new" and the appliance noun: "a new Bosch dishwasher runs
 *                    roughly $800 to $1,400" is not a repair-part price); premium/brand-scoped
 *                    segmentation, tested against the FAQ QUESTION only, not the whole answer
 *                    body, so a generic answer's trailing "Premium brands (Miele) cost more"
 *                    aside cannot re-scope an earlier, unrelated sentence in the same answer
 *                    (pages/refrigerator-repair-cost-orange-county.html's dedicated Sub-Zero
 *                    FAQ vs pages/washer-repair-cost-orange-county.html's generic FAQ); a
 *                    "compressor-based"/"thermoelectric-based" technology-category qualifier,
 *                    which shares the word "compressor" with a literal table row without
 *                    naming that specific part (pages/wine-cooler-repair-orange-county.html);
 *                    an explicit "...sitting above that range" cue, ceding that instance back
 *                    to check 20's territory; and a `.cost-table` whose header row names no
 *                    cost/range-bearing column at all (error-code decode tables and a
 *                    maintenance-vs-repair comparison table share the `.cost-table` CSS class
 *                    without being a repair-price table, guessing a column there paired an
 *                    appliance name with its PREVENTIVE-task cost, not its repair cost, and
 *                    produced three false positives on
 *                    articles/article-maintenance-skip-cost-statistics.html). A RATCHET
 *                    against test/faq-cost-table-baseline.json, same semantics as
 *                    test/tap-target-baseline.json and test/img-dimension-baseline.json,
 *                    keyed `<page>|<matched FAQ phrase>`. Added 2026-09-02/03: of 19 raw
 *                    findings on the pre-fix corpus, 17 were adjudicated as false positives
 *                    in the classes above; the 2 genuine, if minor, contradictions
 *                    (pages/washer-repair-cost-orange-county.html's mid-range bucket claiming
 *                    $300 against parts capped at $280, and
 *                    pages/viking-appliance-repair-orange-county.html's igniter/hinge-spring
 *                    bucket claiming $600 against parts capped at $550) were pre-existing
 *                    and were fixed in the page copy in the same PR (the table wins, per the
 *                    #696 precedent), so the baseline shipped empty; it exists only so a
 *                    future finding can be ratcheted rather than silently tolerated.
 *                    `--file <path>` restricts a single run to one file, which may live
 *                    outside the repo, used to adversarially prove the check against a
 *                    scratch fixture without touching a real page.
 *                    FIXED 2026-09-03: extractCostTableRows() ran RANGE_RE directly against
 *                    raw cell HTML, so a `.cost-table` price cell written with an `&ndash;`
 *                    entity (`$95 &ndash; $150` inside `price-pill` spans) yielded zero
 *                    ranges and the whole table read as "no cost table": 23 of 68
 *                    FAQ+cost-table pages were silently skipped, so the summary reported 38
 *                    files scanned instead of ~68. Fixed by entity-decoding both the label
 *                    and price cell (decodeEntities(), hoisted next to num/RANGE_RE in the
 *                    "Shared dollar-range helpers" block, same entities check 20's
 *                    faq-jsonld-parity block already decoded) before RANGE_RE runs.
 *
 *   mojibake       - every .html file this script enumerates (root, pages/, pages/blog/,
 *                    articles/, via the same filesystem walk as every other check, not a
 *                    git-tracked-files query) plus
 *                    every data/*.json file must carry neither a UTF-8 BOM (the raw byte
 *                    sequence EF BB BF at byte 0, the same class AGENTS.md's "UTF-8 Without
 *                    BOM" standing rule already worries about) nor one of five classic
 *                    cp1252-double-encoding signatures on the decoded text: an embedded BOM
 *                    misread as three ordinary characters ("ï»¿" i.e. the
 *                    literal ï»¿ glyphs, can appear mid-file, not just at byte 0); U+00C3
 *                    (Ã) immediately followed by a UTF-8 continuation byte (U+0080-U+00BF),
 *                    the shape a misread multi-byte accented letter takes; U+00C2 (Â)
 *                    immediately before nbsp/copyright/degree, narrowed to those three
 *                    glyphs specifically (rather than the full U+0080-U+00BF range) so a
 *                    legitimate French/Portuguese loanword using Â for other purposes is
 *                    not flagged; the U+00E2 U+20AC ("â€") curly-quote/dash/ellipsis
 *                    corruption shape; and the U+00F0 U+0178 ("ðŸ") emoji lead-byte shape.
 *                    Added 2026-09-03 after PR #706 (logged as a residual under P6-40 in
 *                    tasks/backlog.md) shipped an article whose sticky mobile Call CTA
 *                    rendered "C3 B0 C5 B8 E2 80 9C C5 BE" where U+1F4DE should be, and a
 *                    separate 2026-09-03 PowerShell round-trip corrupted 76 articles the
 *                    same way, with no gate catching either. `detect.mjs` passes mojibake
 *                    clean (it is not a design anti-pattern) and no other check reads
 *                    file bytes at all. Every signature was swept across the full live
 *                    corpus (176 HTML files + data/testimonials.json) before this check was
 *                    added: zero matches on any of the five, so this ships as a pure
 *                    regression guard, not a backlog of pre-existing debt to ratchet.
 *                    Proven against two fixtures built outside the repo (never committed):
 *                    one deliberately carrying all six signatures (raw BOM + the five
 *                    text-level ones), which failed with all six reported; and a plain
 *                    control fixture with no corruption, which passed clean. `--file <path>`
 *                    restricts a single run to one file, which may live outside the repo,
 *                    same convention as faq-cost-table-parity and umbrella-range above.
 *
 *   testimonial-hub-cap (P6-49, tasks/backlog.md): the "a review may appear on at most 2
 *                    hubs" rule (`.claude/skills/testimonial-selection/SKILL.md`) was
 *                    previously enforced only by hand via tasks/testimonial-usage.md,
 *                    a tracker a research subagent can misread as "absent means 0 hubs"
 *                    (it did, on the Stanton build: Olga Garcia was reported at 0 hubs
 *                    when she was actually at the 2-hub cap). This check makes the rule
 *                    self-enforcing from ground truth (live HTML), the same escalation
 *                    non-person-reviewers already used for a different testimonial
 *                    invariant.
 *
 *                    HUB SET, derived from a pattern, not a literal list (the same
 *                    discipline test/functional.spec.js's CITY_HUBS uses, and for the
 *                    same reason: a hand-maintained list drifts): every file under
 *                    pages/ whose basename matches `^appliance-repair-.*-ca\.html$`
 *                    (city hubs), `^luxury-appliance-repair-.*-ca\.html$` (luxury city
 *                    hubs), ends in `-orange-county.html` (service/brand/cost hubs,
 *                    including appliance-repair-cost-orange-county.html), or is a
 *                    brand x city page (`<brand>-appliance-repair-<city>-ca.html`,
 *                    not starting with `appliance-repair-` or `luxury-`). 70 pages
 *                    qualify today. The homepage (index.html) and pages/testimonials.html
 *                    do NOT count toward the cap, per the rule itself, and neither
 *                    matches any hub pattern, so they are excluded automatically rather
 *                    than by a separate exclusion list.
 *
 *                    CAP: reads each qualifying hub's `Review` JSON-LD (`author.name`),
 *                    same walk as non-person-reviewers, and counts distinct hubs per
 *                    normalized reviewer name; every name in data/testimonials.json is
 *                    unique, verified across the full pool before relying on
 *                    name-only counting. A name is capped at 2 hubs, except the four
 *                    reviews grandfathered by the rule itself (Molla Islam, Joellyn
 *                    Meadows, Lilya Raupova, Katie Anne Salen), capped at 3. A RATCHET
 *                    against test/testimonial-hub-cap-baseline.json's `capEntries`,
 *                    same semantics as the other baseline files in this suite: new
 *                    overage fails, a baseline entry no longer over cap must be
 *                    removed. Measured against the live corpus before adding this
 *                    check: 0 names over cap (8 at 1 hub, 96 at 2, the 4 grandfathered
 *                    at 3), which exactly reconciles with tasks/testimonial-usage.md's
 *                    own capacity table, so `capEntries` ships empty, a pure regression
 *                    guard rather than pre-existing debt to ratchet).
 *
 *                    VERBATIM: for each rendered Review, its `reviewBody` must trace
 *                    back to that reviewer's data/testimonials.json `body` ("never
 *                    invent a testimonial", AGENTS.md "Data"). Matched, in order:
 *                    (1) equal to the pool body once entities are decoded and all
 *                    punctuation is collapsed to whitespace (so an em dash vs. comma,
 *                    or a missing space after a period in the raw captured body, is
 *                    not a false positive); (2) the pool record carries
 *                    `bodyHasTypos: true`, which is this project's own sanctioned
 *                    "light typo/grammar editing" allowance
 *                    (.claude/skills/testimonial-selection/SKILL.md), trusted outright rather than
 *                    re-judged by a script, the same "a checker that guesses at
 *                    English produces false failures" reasoning brand-tier already
 *                    states for prose; (3) the rendered body is a punctuation-
 *                    normalized PREFIX of the pool body (a shortened display quote,
 *                    still verbatim as far as it goes). Anything else fails. A RATCHET
 *                    against the same baseline file's `verbatimEntries`. Measured
 *                    against the live corpus: of 55 hub reviews whose raw JSON-LD
 *                    reviewBody did not byte-match the pool, 52 cleared one of the
 *                    three allowances above; 3 pre-existing genuine mismatches remain
 *                    and are baselined rather than silently changed (this check adds
 *                    a guard, it does not rewrite content): Kathy Calderon on
 *                    pages/dacor-appliance-repair-orange-county.html (an old, shorter
 *                    excerpt predating the pool record being completed with its full
 *                    body (see data/testimonials.json `_meta.notes`, "Kathy Calderon
 *                    ... full bod[y] sourced from missing_data/"), Julie L. on
 *                    pages/dryer-repair-cost-orange-county.html ("Universal
 *                    Appliances" vs. the pool's "Universal Appliance"), and Mark
 *                    Rivera on pages/washer-repair-orange-county.html ("Whirlpool
 *                    washer" vs. the pool's "washer whirlpool", a word-order swap).
 *
 *                    CROSS-CHECK against tasks/testimonial-usage.md (2026-09-02,
 *                    auto-generated by
 *                    scripts/oneoff/audit-testimonial-hub-usage-2026-06-10.py): its
 *                    capacity table (8 / 96 / 4 at 1/2/3 hubs) and its 4 named
 *                    grandfathered exceptions match this check's live-HTML count
 *                    exactly. No discrepancy found; the tracker is current, not
 *                    stale, as of this check's addition.
 *
 *                    DEBUG: `--file <path>` (which may live outside the repo, e.g. a
 *                    copy of an at-cap hub page edited to add a 3rd use of a
 *                    2-hub review, or a fixture Review with a fabricated body) is
 *                    ADDED to the real 69-hub scan as one more hub, rather than
 *                    restricting the scan to it alone, unlike this file's other
 *                    `--file` checks, because proving a cap breach needs the real
 *                    corpus's existing 1-2 uses of a review to be present alongside
 *                    the fixture's 3rd use. In `--file` mode neither ratchet baseline
 *                    is consulted or required to pass; findings are reported directly,
 *                    the same "debug fixture never touches the baseline" rule
 *                    faq-cost-table-parity and mojibake already use.
 *
 *                    `node test/content-integrity.js testimonial-hub-cap
 *                    --write-testimonial-baseline` regenerates
 *                    test/testimonial-hub-cap-baseline.json from the current tree.
 *                    Added 2026-09-03.
 *
 *   title-length   — INFORMATIONAL ONLY (never fails the build). Reports every
 *                    page whose <title> exceeds 60 chars (Google SERP truncation
 *                    threshold), so the over-length titles are visible ahead of a
 *                    deliberate editorial shorten-pass. Added 2026-06-01; shortening
 *                    titles is a separate owner-reviewed batch (SEO/keyword judgment),
 *                    so this check only surfaces the list and does NOT block.
 *
 * Usage:
 *   node test/content-integrity.js          : run all thirty-one enforced checks + the report
 *   node test/content-integrity.js <name>   — run one check (review-count,
 *                                             testimonial-pill-count, business-tenure,
 *                                             meta-desc-len, og-desc-sync,
 *                                             schema-headline-sync, modified-time-sync,
 *                                             analytics-present, ga-tag, jsonld-valid,
 *                                             footer-self-contained, iso8601-timestamps,
 *                                             article-mobile-chrome, hamburger-cascade,
 *                                             nav-phone-mobile,
 *                                             non-person-reviewers,
 *                                             faq-jsonld-parity, contrast-aa,
 *                                             faq-schema-presence, gallery-parity, brand-tier,
 *                                             tel-target, umbrella-range, srcset-width,
 *                                             area-served-parity, hero-preload,
 *                                             img-dimensions, faq-cost-table-parity,
 *                                             mojibake, testimonial-hub-cap, title-length,
 *                                             testimonial-label-format,
 *                                             picture-source-parity)
 *
 *   node test/content-integrity.js img-dimensions --write-img-baseline
 *                                          — regenerate test/img-dimension-baseline.json
 *                                            from the current tree (see the img-dimensions
 *                                            docblock below).
 *
 *   node test/content-integrity.js faq-cost-table-parity --write-faq-cost-baseline
 *                                           regenerate test/faq-cost-table-baseline.json
 *                                           from the current tree (see the
 *                                           faq-cost-table-parity docblock above).
 *
 *   node test/content-integrity.js faq-cost-table-parity --file <path>
 *                                           restrict the scan to exactly one file (may be
 *                                           outside the repo); debug-only, see the
 *                                           faq-cost-table-parity docblock above.
 *
 *   node test/content-integrity.js v2-reviews-grid --file <path>
 *                                           restrict the scan to exactly one file (may be
 *                                           outside the repo); debug-only, see the
 *                                           v2-reviews-grid docblock above.
 *
 *   node test/content-integrity.js mojibake --file <path>
 *                                           restrict the scan to exactly one file (may be
 *                                           outside the repo); debug-only, see the
 *                                           mojibake docblock above.
 *
 *   node test/content-integrity.js testimonial-hub-cap --write-testimonial-baseline
 *                                           regenerate test/testimonial-hub-cap-baseline.json
 *                                           from the current tree (see the
 *                                           testimonial-hub-cap docblock above).
 *
 *   node test/content-integrity.js testimonial-hub-cap --file <path>
 *                                           ADD one file (may be outside the repo) to the
 *                                           real hub scan as one more hub, rather than
 *                                           restricting to it; debug-only, see the
 *                                           testimonial-hub-cap docblock above.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const root       = path.resolve(__dirname, '..');
const mode       = process.argv[2] || 'all';
const SKIP_DIRS  = new Set(['node_modules', '.git', '.claude', '.agents', '.audits', '.playwright-mcp', '.staging', '.husky', 'test-results', 'partials']);

function collectHtmlFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { results.push(...collectHtmlFiles(full)); continue; }
    if (entry.isFile() && entry.name.endsWith('.html')) results.push(full);
  }
  return results;
}

const allHtml    = collectHtmlFiles(root);
const articleDir = path.join(root, 'articles');
const articles   = allHtml.filter(
  f => path.dirname(f) === articleDir && path.basename(f).startsWith('article-')
);

const pagesDir = path.join(root, 'pages');
// Every .html under pages/, recursively — this includes the 7 pages/blog/ category landers.
const pages    = allHtml.filter(f => f.startsWith(pagesDir + path.sep));

// meta-desc-len and og-desc-sync were articles-only until 2026-08-09; see the docblock above.
const descChecked = [...articles, ...pages];

const issues = [];
const checked = {};

function rel(p) { return path.relative(root, p).split(path.sep).join('/'); }
function run(check) { return mode === 'all' || mode === check; }

// ── Check 1: review-count ─────────────────────────────────────────────────────
if (run('review-count')) {
  const json = JSON.parse(fs.readFileSync(path.join(root, 'data', 'testimonials.json'), 'utf8'));
  const google = json._meta.sources.google;
  const publishedCount = google.publishedCount;
  const totalReviewsOnListing = google.totalReviewsOnListing;

  // Guard: publishedCount must be present and a positive integer. A missing field
  // must fail loudly: silently falling back to undefined/NaN would let every page
  // pass with "reviewCount": "NaN" style corruption unnoticed.
  if (!Number.isInteger(publishedCount) || publishedCount <= 0) {
    issues.push(`[REVIEW-COUNT] data/testimonials.json _meta.sources.google.publishedCount is missing or not a positive integer (got: ${JSON.stringify(publishedCount)}). This field drives every visible review-count surface site-wide and must be set explicitly.`);
  }

  // Guard: totalReviewsOnListing must be present and a positive integer, mirroring the
  // publishedCount guard above. Without this, deleting or garbling the field would silently
  // skip the publishedCount <= totalReviewsOnListing comparison below instead of failing it —
  // and that comparison is the only thing preventing the site from publicly claiming more
  // reviews than the live GBP listing shows.
  if (!Number.isInteger(totalReviewsOnListing) || totalReviewsOnListing <= 0) {
    issues.push(`[REVIEW-COUNT] data/testimonials.json _meta.sources.google.totalReviewsOnListing is missing or not a positive integer (got: ${JSON.stringify(totalReviewsOnListing)}). This field is the ceiling the publishedCount <= totalReviewsOnListing guard depends on and must be set explicitly.`);
  }

  // Guard: the site must never claim more reviews than the live GBP listing shows.
  // Publishing ahead of the listing is the one failure mode this whole cadence
  // exists to prevent (see the May 2026 GBP content-policy flag).
  if (Number.isInteger(publishedCount) && Number.isInteger(totalReviewsOnListing) && publishedCount > totalReviewsOnListing) {
    issues.push(`[REVIEW-COUNT] data/testimonials.json publishedCount (${publishedCount}) exceeds totalReviewsOnListing (${totalReviewsOnListing}): the site would be claiming more reviews than the live GBP listing shows.`);
  }

  const expectedCount = String(publishedCount);
  checked['review-count'] = { expected: expectedCount, files: 0 };

  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    // Match "reviewCount": "<value>" — accepts whitespace variations
    const matches = [...content.matchAll(/"reviewCount"\s*:\s*"(\d+)"/g)];
    if (!matches.length) continue;
    checked['review-count'].files++;
    for (const m of matches) {
      if (m[1] !== expectedCount) {
        issues.push(`[REVIEW-COUNT] ${rel(filePath)} — has "reviewCount": "${m[1]}" but data/testimonials.json publishedCount says ${expectedCount}`);
      }
    }
  }
}

// ── Check 1b: testimonial-pill-count ──────────────────────────────────────────
// The "All (N)" filter pill on pages/testimonials.html must equal the number of review
// cards actually rendered in #reviews-grid. Nothing enforced this before, and it drifted
// silently across several PRs (shipped as All (95) against 98 cards, then All (97) against
// 100). It is a DIFFERENT number from the review-count check above: that one mirrors the
// public GBP listing total from data/testimonials.json, this one counts curated cards on
// the page.
//
// Extraction is attribute-order agnostic, does not care whether `class` comes first, and finds
// the grid's closing tag by real <div> depth rather than by indentation — an earlier draft keyed
// on a fixed indent and silently counted 1 card once the cards were nested deeper. Known blind
// spots (neither present today): a card commented out with <!-- --> or hidden with an inline
// style="display:none" still counts.
if (run('testimonial-pill-count')) {
  const filePath = path.join(root, 'pages', 'testimonials.html');
  const content = fs.readFileSync(filePath, 'utf8');

  // Walk <div>/</div> from the grid's opening tag to its matching close.
  function gridInner(html) {
    const open = html.match(/<div\b[^>]*\bid="reviews-grid"[^>]*>/);
    if (!open) return null;
    const start = open.index + open[0].length;
    const tag = /<div\b[^>]*>|<\/div>/g;
    tag.lastIndex = start;
    let depth = 1, m;
    while ((m = tag.exec(html)) !== null) {
      depth += m[0] === '</div>' ? -1 : 1;
      if (depth === 0) return html.slice(start, m.index);
    }
    return null;
  }

  const inner = gridInner(content);
  const cards = inner
    ? [...inner.matchAll(/<div\b[^>]*\bclass="[^"]*\bt-card\b[^"]*"[^>]*>/g)].length
    : 0;
  const pill = content.match(/data-filter="all"[^>]*>\s*All\s*\((\d+)\)\s*</);
  const grid = inner !== null;

  checked['testimonial-pill-count'] = { cards, pill: pill ? Number(pill[1]) : null };

  if (!grid) {
    issues.push(`[PILL-COUNT] ${rel(filePath)} — could not locate #reviews-grid; update this check if the markup changed`);
  } else if (!pill) {
    issues.push(`[PILL-COUNT] ${rel(filePath)} — could not find the All (N) filter pill; update this check if the markup changed`);
  } else if (Number(pill[1]) !== cards) {
    issues.push(`[PILL-COUNT] ${rel(filePath)} — All pill says ${pill[1]} but #reviews-grid renders ${cards} .t-card elements`);
  }

  // ── testimonial-review-schema ───────────────────────────────────────────────
  // Every QUOTED testimonial card must have a matching Review node in the page's
  // JSON-LD, per .claude/skills/testimonial-selection/SKILL.md ("Individual Review JSON-LD
  // entries for each displayed testimonial, with author.name matching the pool's
  // name field exactly"). Nothing enforced this, so it drifted: a 2026-07-30 review
  // caught 2 new cards shipped without nodes while AggregateRating.reviewCount was
  // raised anyway — exactly the "Review snippet should have reviews" shape Google
  // penalizes.
  //
  // Scoped to cards that actually carry a quote. `.t-card--no-quote` cards are
  // rating-only reviews with no body (Drew McMillan, Theresa Robinson, Luci LaBue);
  // a Review node with no reviewBody is legal schema but is a separate editorial
  // decision, deliberately NOT forced by this check.
  if (inner) {
    const decode = (s) => s
      .replace(/&amp;/g, '&').replace(/&rsquo;/g, '’').replace(/&lsquo;/g, '‘')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>');

    const CARD_OPEN = /<div\b[^>]*\bclass="[^"]*\bt-card\b[^"]*"[^>]*>/g;
    const opens = [...inner.matchAll(CARD_OPEN)];
    const quotedNames = [];
    opens.forEach((m, i) => {
      const block = inner.slice(m.index, opens[i + 1] ? opens[i + 1].index : inner.length);
      if (/\bt-card--no-quote\b/.test(m[0])) return; // rating-only card, no body to mirror
      // Attribute-order tolerant, same shape as CARD_OPEN. A literal
      // `<div class="t-name">` match would silently shrink quotedNames toward empty
      // if markup ever put another attribute first, and the check would then pass
      // vacuously — the exact failure mode this check exists to prevent.
      const name = block.match(/<div\b[^>]*\bclass="[^"]*\bt-name\b[^"]*"[^>]*>([^<]+)<\/div>/);
      if (name) quotedNames.push(decode(name[1].trim()));
    });

    // Belt and braces: a quoted card with no extractable name means the markup moved
    // and this check has gone blind. Fail loudly rather than report a false all-clear.
    const quotedCardCount = opens.filter((m) => !/\bt-card--no-quote\b/.test(m[0])).length;
    if (quotedNames.length !== quotedCardCount) {
      issues.push(`[REVIEW-SCHEMA] ${rel(filePath)} — found ${quotedCardCount} quoted cards but could only read ${quotedNames.length} reviewer names; the .t-name markup changed and this check needs updating`);
    }

    const ldNames = new Set();
    for (const blk of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed;
      try { parsed = JSON.parse(blk[1]); } catch { continue; }
      for (const r of parsed.review || []) {
        if (r && r.author && r.author.name) ldNames.add(r.author.name);
      }
    }

    const missing = quotedNames.filter((n) => !ldNames.has(n));
    checked['testimonial-review-schema'] = { quotedCards: quotedNames.length, reviewNodes: ldNames.size, missing: missing.length };
    if (missing.length) {
      issues.push(`[REVIEW-SCHEMA] ${rel(filePath)} — ${missing.length} quoted testimonial card(s) have no matching Review JSON-LD node: ${missing.join(', ')}`);
    }
  }
}

// ── Check 2: business-tenure ──────────────────────────────────────────────────
if (run('business-tenure')) {
  // Patterns that are business-tenure claims about US (the company).
  // The negative lookbehind avoids "appliance over 8 years old" / "if your X is 8 years old".
  // Strategy: match "over 8 years" or "8+ years" or "for 8 years" only when followed
  // by tokens like "of servicing", "servicing", "in business", or preceded by "for over".
  const tenurePatterns = [
    /\b(over|Over)\s+8\s+years\s+(of\s+servicing|servicing|in\s+business|of\s+experience)/g,
    /\b8\+\s+years\s+(servicing|of\s+experience|in\s+business)/g,
    /\bfor\s+(over\s+)?8\s+years\b(?!\s+old)/g,
  ];
  checked['business-tenure'] = { files: 0 };

  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    checked['business-tenure'].files++;
    for (const re of tenurePatterns) {
      const matches = [...content.matchAll(re)];
      for (const m of matches) {
        // Quick sanity: don't report inside <code>/<pre> blocks (none exist here, but future-proof)
        const lineNo = content.slice(0, m.index).split('\n').length;
        issues.push(`[8-YEARS] ${rel(filePath)}:${lineNo} — "${m[0]}" — should be "9 years" / "9+ years" (business tenure)`);
      }
    }
  }
}

// ── Check 3: meta-desc-len ────────────────────────────────────────────────────
if (run('meta-desc-len')) {
  checked['meta-desc-len'] = { files: 0, limit: 160 };
  for (const filePath of descChecked) {
    const content = fs.readFileSync(filePath, 'utf8');
    checked['meta-desc-len'].files++;
    const m = content.match(/<meta\s+name="description"\s+content="([^"]*)"/);
    if (!m) {
      issues.push(`[META-LEN] ${rel(filePath)} — no <meta name="description"> found`);
      continue;
    }
    if (m[1].length > 160) {
      issues.push(`[META-LEN] ${rel(filePath)} — meta description is ${m[1].length} chars (>160 limit)`);
    }
  }
}

// ── Check 4: og-desc-sync ─────────────────────────────────────────────────────
if (run('og-desc-sync')) {
  checked['og-desc-sync'] = { files: 0 };
  for (const filePath of descChecked) {
    const content = fs.readFileSync(filePath, 'utf8');
    checked['og-desc-sync'].files++;
    const meta = content.match(/<meta\s+name="description"\s+content="([^"]*)"/);
    const og   = content.match(/<meta\s+property="og:description"\s+content="([^"]*)"/);
    const tw   = content.match(/<meta\s+name="twitter:description"\s+content="([^"]*)"/);
    if (!meta) continue;                            // separately covered by meta-desc-len
    if (og && meta[1] !== og[1]) {
      issues.push(`[OG-SYNC] ${rel(filePath)} — og:description differs from name="description"`);
    }
    if (tw && meta[1] !== tw[1]) {
      issues.push(`[OG-SYNC] ${rel(filePath)} — twitter:description differs from name="description"`);
    }
  }
}

// ── Check 5: schema-headline-sync ─────────────────────────────────────────────
if (run('schema-headline-sync')) {
  checked['schema-headline-sync'] = { files: 0 };
  for (const filePath of articles) {
    const content = fs.readFileSync(filePath, 'utf8');
    checked['schema-headline-sync'].files++;
    // JSON-LD Article headline (first match)
    const hl = content.match(/"headline"\s*:\s*"([^"]*)"/);
    // H1 text — strip tags + decode &amp; for comparison
    const h1m = content.match(/<h1[^>]*>(.*?)<\/h1>/s);
    if (!hl) continue;                                // no schema headline: nothing to compare (P6-27)
    if (!h1m) {
      // P6-27: a schema headline with NO H1 at all is a real content bug, not the
      // "nothing to compare" case above; do not fold the two together (the prior
      // `if (!hl || !h1m) continue` treated both cases identically).
      issues.push(`[HEADLINE] ${rel(filePath)} — JSON-LD headline present but no <h1> found on the page`);
      continue;
    }
    const h1Text = h1m[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim();
    const hlText = hl[1].replace(/&amp;/g, '&').trim();
    if (h1Text !== hlText) {
      issues.push(`[HEADLINE] ${rel(filePath)} — JSON-LD headline ≠ H1`);
      issues.push(`           H1:       ${h1Text}`);
      issues.push(`           headline: ${hlText}`);
    }
  }
}

// ── Check 6: modified-time-sync ───────────────────────────────────────────────
if (run('modified-time-sync')) {
  checked['modified-time-sync'] = { files: 0 };
  for (const filePath of articles) {
    const content = fs.readFileSync(filePath, 'utf8');
    checked['modified-time-sync'].files++;
    const mt = content.match(/<meta\s+property="article:modified_time"\s+content="([^"T]+)/);
    const dm = content.match(/"dateModified"\s*:\s*"([^"T]+)/);
    if (!mt || !dm) continue;
    if (mt[1] !== dm[1]) {
      issues.push(`[DATE-SYNC] ${rel(filePath)} — article:modified_time (${mt[1]}) ≠ dateModified (${dm[1]})`);
    }
  }
}

// ── Check 7: analytics.js present on every nav-bearing page ───────────────────
if (run('analytics-present')) {
  checked['analytics-present'] = { files: 0 };
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    if (!content.includes('<nav class="nav"')) continue;   // redirect stubs have no site nav — exempt
    checked['analytics-present'].files++;
    if (!/<script[^>]*\banalytics\.js\b/.test(content)) {
      issues.push(`[ANALYTICS] ${rel(filePath)} — renders the site nav but does not load analytics.js`);
    }
  }
}

// -- Check 7b: the Google tag must be the first thing in <head> ---------------
// AGENTS.md makes this a FAIL gate on every new page, and /review is told to flag
// a missing tag. Until 2026-08-02 nothing checked it: `analytics-present` above
// looks at analytics.js, which is our own click-event script and a DIFFERENT file
// from the gtag.js snippet. The gate was documented, reviewed for, and enforced
// only by memory.
//
// Every assertion runs against a COMMENT-STRIPPED copy. Matching raw text made a
// commented-out old tag count toward the duplicate tally, and made a fully
// commented-out tag report as "misplaced" instead of "missing".
if (run('ga-tag')) {
  checked['ga-tag'] = { files: 0 };
  const LOADER = /<script[^>]*\ssrc="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-TSFHKJ6ZEK"/;
  for (const filePath of allHtml) {
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.includes('<nav class="nav"')) continue;   // redirect stubs exempt, as above
    checked['ga-tag'].files++;
    const rp = rel(filePath);
    // Comments are REMOVED, not blanked, so two things a comment separated can end up
    // adjacent: `<scr<!--x-->ipt src="...gtag/js?id=...">` collapses into a live loader
    // and passes. That matches how a browser reads it, and `raw` is never modified.
    const content = raw.replace(/<!--[\s\S]*?-->/g, '');

    if (!LOADER.test(content)) {
      issues.push(`[GA-TAG] ${rp} - renders the site nav but has no live gtag.js loader for G-TSFHKJ6ZEK`);
      continue;
    }
    // Both quote styles are valid GA; index.html's gtag block uses single quotes.
    if (!/gtag\(\s*['"]config['"]\s*,\s*['"]G-TSFHKJ6ZEK['"]\s*\)/.test(content)) {
      issues.push(`[GA-TAG] ${rp} - loads gtag.js but never calls gtag('config', 'G-TSFHKJ6ZEK')`);
    }
    // "first child of <head>": nothing but whitespace may precede it once comments
    // are gone. Guard both index lookups explicitly - a bare .slice(search(...))
    // reads from the END of the string when the pattern is absent, which would turn
    // a malformed page into a silent pass.
    const headOpen = content.search(/<head(?=[\s>])[^>]*>/i);
    if (headOpen === -1) {
      issues.push(`[GA-TAG] ${rp} - has a gtag.js loader but no <head> element`);
      continue;
    }
    const afterOpen = content.slice(headOpen + content.slice(headOpen).indexOf('>') + 1);
    const loaderAt  = afterOpen.search(LOADER);
    if (loaderAt === -1) {
      issues.push(`[GA-TAG] ${rp} - gtag.js loader appears before <head>`);
      continue;
    }
    const preamble = afterOpen.slice(0, loaderAt).trim();
    if (preamble) {
      issues.push(`[GA-TAG] ${rp} - gtag.js is not the first child of <head> (preceded by: ${preamble.slice(0, 60).replace(/\s+/g, ' ')})`);
    }
    // One Google tag per page.
    const loaders = (content.match(new RegExp(LOADER.source, 'g')) || []).length;
    if (loaders > 1) {
      issues.push(`[GA-TAG] ${rp} - ${loaders} live gtag.js loaders; exactly one is allowed`);
    }
  }
}

// ── Check 8: every JSON-LD block must be valid JSON ───────────────────────────
if (run('jsonld-valid')) {
  checked['jsonld-valid'] = { files: 0, blocks: 0 };
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    const blocks = [...content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    if (!blocks.length) continue;
    checked['jsonld-valid'].files++;
    blocks.forEach((m, i) => {
      checked['jsonld-valid'].blocks++;
      try { JSON.parse(m[1]); }
      catch (e) { issues.push(`[JSONLD] ${rel(filePath)} block#${i} — invalid JSON: ${e.message.slice(0, 70)}`); }
    });
  }
}

// ── Check 9: title-length (INFORMATIONAL — never pushes to issues) ────────────
if (run('title-length')) {
  const LIMIT = 60; // Google SERP truncation threshold (~60 chars)
  const offenders = [];
  let scanned = 0;
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    const m = content.match(/<title>([\s\S]*?)<\/title>/i);
    if (!m) continue;
    scanned++;
    const title = m[1].replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    if (title.length > LIMIT) offenders.push({ file: rel(filePath), len: title.length, title });
  }
  offenders.sort((a, b) => b.len - a.len);
  checked['title-length'] = { limit: LIMIT, scanned, offenders };
}

// ── Check 9: footer-self-contained ────────────────────────────────────────────
// The single-sourced footer is injected verbatim into pages that do NOT load
// shared.css (the 46 article pages use a self-contained <style> block). Any CSS
// custom property (var(--…)) inside the footer therefore resolves to nothing and
// the text falls back to the dark body color on the #090909 footer — invisible.
// The footer must be fully self-contained: no var() references anywhere in it.
// Added 2026-06-03 after the brand column (name + tagline + icon) shipped
// invisible on every article page (fixed in PR #470).
if (run('footer-self-contained')) {
  checked['footer-self-contained'] = { files: 0 };
  const VAR_RE = /var\(\s*--[a-z0-9-]+\s*\)/gi;

  // (a) the single-source partial itself
  const partialPath = path.join(root, 'partials', 'footer.html');
  if (fs.existsSync(partialPath)) {
    const partial = fs.readFileSync(partialPath, 'utf8');
    const m = partial.match(VAR_RE);
    if (m) issues.push(`[FOOTER-VAR] partials/footer.html — footer partial uses ${m.length} CSS var() (${[...new Set(m)].join(', ')}); the footer is injected into pages without shared.css, where these are undefined`);
  }

  // (b) every injected footer region in the served HTML
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    const fm = content.match(/<footer class="footer"[^>]*>[\s\S]*?<\/footer>/i);
    if (!fm) continue;
    checked['footer-self-contained'].files++;
    const vars = fm[0].match(VAR_RE);
    if (vars) issues.push(`[FOOTER-VAR] ${rel(filePath)} — injected footer uses ${vars.length} CSS var() (${[...new Set(vars)].join(', ')}); will render invisible on pages without shared.css`);
  }
}

// ── Check 10: iso8601-timestamps ──────────────────────────────────────────────
// Google-consumed CONTENT timestamps must be full ISO 8601 with a timezone offset
// (e.g. 2026-06-04T00:00:00+00:00), never a bare date ("2026-06-04"). schema.org
// types these as DateTime; Google's Rich Results / GSC validator flags a missing
// timezone — it hard-fails VideoObject.uploadDate ("invalid datetime value") and
// is inconsistent for Article datePublished/dateModified. Enforced on the page's
// own content nodes (Article/NewsArticle/BlogPosting/TechArticle → datePublished,
// dateModified; VideoObject → uploadDate) and the OG article:*_time metas.
//
// Deliberately NOT enforced on Review.datePublished: those are reduced-precision
// review dates (GBP only exposes "N months ago"), so "2026-03" is honest ISO 8601
// and forcing T00:00:00+00:00 would fabricate day/time precision we don't have.
// Added 2026-06-04. `Z` and ±hh:mm offsets both pass.
if (run('iso8601-timestamps')) {
  checked['iso8601-timestamps'] = { files: 0, stamps: 0 };
  const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
  const CONTENT_TYPES = new Set(['Article', 'NewsArticle', 'BlogPosting', 'TechArticle', 'VideoObject']);
  const DATE_FIELDS = ['datePublished', 'dateModified', 'uploadDate'];
  const typesOf = node => (Array.isArray(node['@type']) ? node['@type'] : [node['@type']]).filter(Boolean);
  function walk(node, filePath, c) {
    if (Array.isArray(node)) { node.forEach(n => walk(n, filePath, c)); return; }
    if (!node || typeof node !== 'object') return;
    if (typesOf(node).some(t => CONTENT_TYPES.has(t))) {
      for (const f of DATE_FIELDS) {
        if (typeof node[f] === 'string') {
          c.stamps++;
          if (!ISO.test(node[f])) issues.push(`[ISO8601] ${rel(filePath)} — ${typesOf(node).join('/')} ${f} "${node[f]}" is not full ISO 8601 with timezone offset (expected e.g. 2026-06-04T00:00:00+00:00)`);
        }
      }
    }
    for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v, filePath, c);
  }
  const OG_RE = /<meta\s+property="(article:(?:published|modified)_time)"\s+content="([^"]*)"/g;
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    const c = checked['iso8601-timestamps'];
    const before = c.stamps;
    for (const m of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed; try { parsed = JSON.parse(m[1]); } catch { continue; }  // jsonld-valid reports parse errors
      walk(parsed, filePath, c);
    }
    let og;
    OG_RE.lastIndex = 0;
    while ((og = OG_RE.exec(content))) {
      c.stamps++;
      if (!ISO.test(og[2])) issues.push(`[ISO8601] ${rel(filePath)} — ${og[1]} "${og[2]}" is not full ISO 8601 with timezone offset`);
    }
    if (c.stamps > before) c.files++;
  }
}

// ── Check 11: article-mobile-chrome ───────────────────────────────────────────
// Every article must (a) hide the header "Request a Repair" button (.nav-cta) at
// <=768px so the mobile header does not cram, and (b) include the sticky bottom
// Call/Request bar — the primary mobile booking CTA once the header button is hidden.
// Articles carry their OWN inline nav CSS (no shared.css), so this drifts silently
// on new or legacy files. See .claude/skills/mobile-design/SKILL.md. Established site-wide
// 2026-07-19 (PR #610 hid .nav-cta on 46 legacy articles; PR #611 added the sticky
// bar to the 44 that lacked it).
if (run('article-mobile-chrome')) {
  checked['article-mobile-chrome'] = { files: 0 };
  for (const filePath of articles) {
    const content = fs.readFileSync(filePath, 'utf8');
    checked['article-mobile-chrome'].files++;
    if (!/\.nav-cta\s*\{\s*display:\s*none/.test(content)) {
      issues.push(`[MOBILE-CHROME] ${rel(filePath)} — missing ".nav-cta { display: none }" at ≤768px (header Request button not hidden on mobile; header crams). See .claude/skills/mobile-design/SKILL.md.`);
    }
    if (!/class="sticky-mobile-bar"/.test(content)) {
      issues.push(`[MOBILE-CHROME] ${rel(filePath)} — missing the sticky-mobile-bar (mobile Call/Request CTA). See .claude/skills/mobile-design/SKILL.md.`);
    }
  }
}

// ── Check 11b: sticky-bar-a11y ──────────────────────────────────────────────
// Every sticky Call/Request bar on every page must be a named landmark
// (role="region" aria-label="Quick contact"; an aria-label on a bare div is
// ignored by assistive tech), and the decorative phone emoji in its Call link
// must be aria-hidden so the link reads "Call Now". Added 2026-10-06 after the
// rollout PR's own scripted pass missed 404.html (it walked pages/, articles/
// and index.html only); this check enumerates every published page instead.
if (run('sticky-bar-a11y')) {
  checked['sticky-bar-a11y'] = { files: 0 };
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    const bars = content.match(/<div class="sticky-mobile-bar"[^>]*>/g) || [];
    if (!bars.length) continue;
    checked['sticky-bar-a11y'].files++;
    for (const tag of bars) {
      if (!/role="region"/.test(tag) || !/aria-label="Quick contact"/.test(tag)) {
        issues.push(`[STICKY-A11Y] ${rel(filePath)} — sticky-mobile-bar must carry role="region" aria-label="Quick contact" (found: ${tag}). See .claude/skills/mobile-design/SKILL.md.`);
      }
    }
    if (/class="sticky-call">\s*(📞|&#128222;)/.test(content)) {
      issues.push(`[STICKY-A11Y] ${rel(filePath)} — the sticky Call link's phone emoji must be wrapped in <span aria-hidden="true"> so it is not read aloud.`);
    }
  }
}

// ── Check 11c: testimonial-label-format ─────────────────────────────────────
// A hub testimonial card ends with a reviewer label such as
// "Lilya Raupova, Sub-Zero refrigerator repair, Orange County, CA". In a narrow
// card (375px, or the 3-column desktop grid) the location broke mid-phrase:
// "Orange" / "County, CA", or a lone "CA" on its own line. Two rules on every
// `.testimonial-name` element's raw inner HTML, across every tracked page:
//   (a) no em dash in any form (U+2014, &mdash;, &#8212;, &#x2014;): reviewer
//       labels are editorial copy, only review BODIES are exempt.
//   (b) a label that ends in a "<City words>, CA" location must join every word
//       of that location with &nbsp; (Orange&nbsp;County,&nbsp;CA), so it wraps
//       as one unit. Labels with no trailing ", CA" (the non-OC hubs carry none
//       on most cards) pass untouched.
// The location regex only matches capitalised words, so a lowercase job word
// such as "repair," can never be read as part of the location.
// The same two rules apply to the footer of every v2 review card (`figure.v2-review > footer`), where
// whitespace after the comma also fails ("County, &nbsp;CA"). Added 2026-11-12: the check used to skip v2
// footers because they carry no `.testimonial-name`.
if (run('testimonial-label-format')) {
  checked['testimonial-label-format'] = { files: 0, labels: 0, v2Labels: 0 };
  const LABEL_RE = /<([a-z0-9]+)\b[^>]*class="testimonial-name"[^>]*>([\s\S]*?)<\/\1>/g;
  const EM_DASH_RE = /\u2014|&mdash;|&#8212;|&#x2014;/i;
  const LOC_RE = /([A-Z][A-Za-z.'-]*(?:(?: |&nbsp;)[A-Z][A-Za-z.'-]*)*),(?: |&nbsp;)CA\s*$/;
  // v2: a run of one or more whitespace / &nbsp; (not only U+0020) may sit between words or after the comma.
  const V2_LOC_RE = /([A-Z][A-Za-z.'-]*(?:(?:\s|&nbsp;)+[A-Z][A-Za-z.'-]*)*),(?:\s|&nbsp;)*CA\s*$/;
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    let touched = false;
    let m;
    LABEL_RE.lastIndex = 0;
    while ((m = LABEL_RE.exec(content)) !== null) {
      touched = true;
      checked['testimonial-label-format'].labels++;
      const inner = m[2];
      const line = content.slice(0, m.index).split('\n').length;
      const where = `${rel(filePath)}:${line}: ${inner.trim()}`;
      if (EM_DASH_RE.test(inner)) {
        issues.push(`[LABEL-FORMAT] ${where} — em dash in a reviewer label (banned in editorial copy); use a middle dot separator.`);
      }
      const loc = LOC_RE.exec(inner);
      if (loc && / /.test(loc[0].replace(/\s*$/, ''))) {
        issues.push(`[LABEL-FORMAT] ${where} — trailing location "${loc[0].trim()}" contains a plain space; join it with &nbsp; so it never breaks across lines.`);
      }
    }
    // v2 review cards (`figure.v2-review`) carry the label in `<footer>`: "<strong>Name</strong> · service ·
    // Orange&nbsp;County,&nbsp;CA". Same two rules. Each figure is bounded first, so a figure with no
    // footer can never borrow the next card's. A whitespace character of ANY kind inside the trailing
    // location fails, including the one after the comma ("County, &nbsp;CA" lets "CA" wrap alone).
    const FIGURE_RE = /<figure\b[^>]*\bclass="(?:[^"]*\s)?v2-review(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/figure>/g;
    FIGURE_RE.lastIndex = 0;
    while ((m = FIGURE_RE.exec(content)) !== null) {
      const foot = m[1].match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/);
      const line = content.slice(0, m.index).split('\n').length;
      if (!foot) {
        issues.push(`[LABEL-FORMAT] ${rel(filePath)}:${line}: a v2 review card has no <footer> reviewer label.`);
        continue;
      }
      touched = true;
      checked['testimonial-label-format'].labels++;
      checked['testimonial-label-format'].v2Labels++;
      const inner = foot[1];
      const where = `${rel(filePath)}:${line}: ${inner.trim()}`;
      if (EM_DASH_RE.test(inner)) {
        issues.push(`[LABEL-FORMAT] ${where}: em dash in a reviewer label (banned in editorial copy); use a middle dot separator.`);
      }
      const loc = V2_LOC_RE.exec(inner);
      if (loc && /\s/.test(loc[0].trim())) {
        issues.push(`[LABEL-FORMAT] ${where}: trailing location "${loc[0].trim()}" contains a breakable space; join every word, and the comma to "CA", with &nbsp; (Orange&nbsp;County,&nbsp;CA).`);
      }
    }
    if (touched) checked['testimonial-label-format'].files++;
  }
}

// ── Check 11a: hamburger-cascade ────────────────────────────────────────────
// A real production bug, found 2026-08-18 during review of PR #752 (backlog
// P6-56): two articles declared an unconditional ".nav-hamburger { display:
// none; ... }" rule AFTER the "@media (max-width: 768px) { .nav-hamburger {
// display: flex; } }" rule meant to show it on mobile. CSS resolves two
// equal-specificity rules by SOURCE ORDER, not by which one sits inside a
// media query, so the later unconditional rule always won and the hamburger
// was display:none at every viewport, so the mobile nav drawer could never be
// opened. The correct order (unconditional rule FIRST, media-query override
// LAST) is proven in-repo by
// articles/article-maintenance-skip-cost-los-angeles-county.html, whose
// "HAMBURGER NAV (mobile)" block carries the same explanatory comment this
// check exists to enforce. Scoped to every HTML file this script already
// enumerates that inlines its OWN ".nav-hamburger" display rule; hub/static
// pages that get the hamburger from shared.css declare no inline rule and
// are skipped cleanly, the same widening precedent as meta-desc-len.
//
// KNOWN COVERAGE BOUNDARY, stated so nobody trusts this further than it goes.
// It reasons over ONE inline `<style>` block per file at a time and only about
// rules whose selector, split on commas, contains exactly `.nav-hamburger`. It
// does NOT resolve: a descendant or compound selector (`.nav .nav-hamburger`,
// `button.nav-hamburger`), which carries higher specificity and so is not the
// equal-specificity race this checks; a rule in shared.css or any other
// external sheet; `!important`; or an inline `style=` attribute. A page can
// therefore still break its hamburger in a way this check calls clean. The two
// gaps a reviewer found on the PR that added it (exact-string selector match,
// and a `max-width` substring gate on the media condition) were closed here:
// selectors are matched per comma-separated part, and ANY media-query rule
// giving `.nav-hamburger` a display other than `none` counts as the override,
// whatever its condition text. A third, narrower one found on the re-check is
// closed too: a rule body carrying more than one `display` declaration is read
// by its LAST one, since duplicates inside a block also resolve by source
// order, so `display: flex; display: none` is correctly read as hidden.
if (run('hamburger-cascade')) {
  checked['hamburger-cascade'] = { files: 0 };
  // Counted per FILE, not per <style> block: a page with two style blocks
  // carrying .nav-hamburger rules must not inflate the summary count.
  const hamburgerFiles = new Set();
  const STYLE_RE = /<style[^>]*>([\s\S]*?)<\/style>/g;
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    STYLE_RE.lastIndex = 0;
    let styleMatch;
    while ((styleMatch = STYLE_RE.exec(content))) {
      const css = styleMatch[1];
      const cssStart = styleMatch.index + styleMatch[0].indexOf(css);
      // Strip comments before brace-walking (same length, newlines kept) so a
      // comment sitting between two rules never glues onto the next
      // selector's text, and computed line numbers stay accurate.
      const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));

      // Track a stack of open blocks so a plain rule can be told apart from
      // an @media wrapper, and so each rule knows which @media (if any)
      // contains it. Plain CSS has no nested rules, so brace-matching alone
      // recovers this structure, with no raw line-number comparison needed.
      const stack = [];
      const rules = [];
      let buf = '';
      for (let i = 0; i < cssNoComments.length; i++) {
        const ch = cssNoComments[i];
        if (ch === '{') {
          const prelude = buf.trim();
          buf = '';
          if (/^@media/i.test(prelude)) {
            stack.push({ type: 'media', condition: prelude });
          } else {
            let mediaCondition = null;
            for (let s = stack.length - 1; s >= 0; s--) {
              if (stack[s].type === 'media') { mediaCondition = stack[s].condition; break; }
            }
            stack.push({ type: 'rule', selector: prelude, bodyStart: i + 1, mediaCondition });
          }
        } else if (ch === '}') {
          const top = stack.pop();
          if (top && top.type === 'rule') {
            // Slice the body from the comment-blanked copy, not the original:
            // a commented-out "display: flex" inside a rule is not a
            // declaration, and reading it as one would flip the verdict.
            rules.push({ selector: top.selector, mediaCondition: top.mediaCondition, body: cssNoComments.slice(top.bodyStart, i), end: i });
          }
          buf = '';
        } else {
          buf += ch;
        }
      }

      // Match the selector per comma-separated part, not as a whole string: a
      // grouped selector like ".nav, .nav-hamburger" reproduces this bug exactly
      // and an equality test would walk straight past it.
      const targetsHamburger = (sel) => sel.split(',').some(part => part.trim() === '.nav-hamburger');
      const hamburgerRules = rules.filter(r => targetsHamburger(r.selector) && /display\s*:/i.test(r.body));
      if (!hamburgerRules.length) continue; // no inline .nav-hamburger rule here (shared.css page): skip cleanly
      hamburgerFiles.add(rel(filePath));

      // Any media-query rule that REVEALS the button counts as the override,
      // whatever display value it uses and however its condition is written.
      // Gating on the literal substring "max-width" and on "flex" would miss
      // the same bug behind `@media not (min-width: 769px)` or `display: block`.
      // Read the LAST display declaration in the body, not the first: within one
      // rule block CSS also resolves duplicates by source order, so a body of
      // "display: flex; display: none" is hidden, and testing the first match
      // would call it a reveal.
      const effectiveDisplay = (body) => {
        const decls = body.match(/display\s*:\s*[a-z-]+/gi) || [];
        return decls.length ? decls[decls.length - 1].split(':')[1].trim().toLowerCase() : null;
      };
      const mediaShowRules = hamburgerRules.filter(r => r.mediaCondition && effectiveDisplay(r.body) && effectiveDisplay(r.body) !== 'none');
      const unconditionalRules = hamburgerRules.filter(r => !r.mediaCondition);

      for (const flexRule of mediaShowRules) {
        for (const uncond of unconditionalRules) {
          if (uncond.end > flexRule.end) {
            const lineNo = content.slice(0, cssStart + uncond.end).split('\n').length;
            issues.push(`[HAMBURGER-CASCADE] ${rel(filePath)}:${lineNo}: unconditional ".nav-hamburger { display: ... }" appears AFTER the "${flexRule.mediaCondition} { ${flexRule.selector} { display: ... } }" override that reveals it. Equal specificity + later source position means the unconditional rule always wins, so the hamburger is display:none at every viewport. Move the unconditional ".nav-hamburger" block (and its span/aria-expanded/.nav-drawer siblings) BEFORE the @media block, as in articles/article-maintenance-skip-cost-los-angeles-county.html.`);
          }
        }
      }
    }
  }
  checked['hamburger-cascade'].files = hamburgerFiles.size;
}

// ── Check 11b: nav-phone-mobile ───────────────────────────────────────────────
// P6-57b: the header `tel:` link had no width constraint and no rule hiding it
// at any breakpoint, so it wrapped inside the header instead of shrinking to
// fit: measured at 63x30 across 2 lines at 375px, and 43x45 across 3 lines at
// 320px, identically on all 151 pages that carry it. The fix has two halves:
// (a) the header phone link (single-sourced in partials/nav-main.html and
// partials/nav-article.html) got a stable `class="nav-phone"` hook, and (b) a
// `@media (max-width: 480px) { .nav-phone { display: none; } }` rule hides it
// below that width, where the sticky bottom Call/Request bar already carries the
// call path. This check guards both halves so neither can silently regress.
//
// The header tel: link is identified structurally as the tel: href inside
// `<nav class="nav">...</nav>`, NOT the separate drawer CTA
// (`.nav-drawer-cta`, outside `<nav>` in partials/nav-article.html) or the
// sticky-mobile-bar `tel:` link (also outside `<nav>`), both of which must
// keep working and are deliberately left unexamined here.
//
// COVERAGE BOUNDARY, stated so nobody trusts this further than it goes: this
// check can only see whether the hiding rule's TEXT is present in a
// stylesheet the page loads (its own inline <style>, or shared.css if linked).
// It does NOT resolve the CSS cascade the way a browser would, so it cannot
// tell whether some LATER, more specific, or `!important` rule in that same
// stylesheet (or in a second linked stylesheet) re-shows `.nav-phone` after
// this rule hides it, the exact shape of the source-order bug the
// hamburger-cascade check above exists for. A page can still break in a way
// this check calls clean.
//
// WIDENED 2026-08-19: PR #755 hid the header phone below 480px site-wide on
// the basis that the sticky bottom Call/Request bar carries the call path at
// those widths, but shipped past review on 7 pages/blog/*.html category
// landers (dishwasher, dryer, freezer, other, oven-stove, refrigerator,
// washer) that carry the hide but have zero sticky-mobile-bar, leaving no
// call path in the viewport at all below 480px. Root cause: the measurement
// that justified the change enumerated articles/ + pages/ + index.html (151
// pages) and never descended into pages/blog/, while the CSS sweep itself
// correctly hit all 159 pages. Found by independent review, not by this
// check (this check didn't exist yet). Below, whenever the hide rule is in
// scope for a page (`covered`), the check now also requires a
// `class="sticky-mobile-bar"` element containing a `tel:` link, so the
// invariant the hide rule's whole justification rests on can never again
// silently not hold.
if (run('nav-phone-mobile')) {
  checked['nav-phone-mobile'] = { files: 0 };
  const sharedCssPath = path.join(root, 'shared.css');
  const sharedCss = fs.existsSync(sharedCssPath) ? fs.readFileSync(sharedCssPath, 'utf8') : '';
  const HIDE_RULE_RE = /@media\s*\([^)]*max-width:\s*480px[^)]*\)\s*\{\s*\.nav-phone\s*\{\s*display:\s*none/;
  const sharedCssHasRule = HIDE_RULE_RE.test(sharedCss);

  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    if (!content.includes('<nav class="nav"')) continue;   // no site nav, nothing to check

    const navMatch = content.match(/<nav class="nav"[^>]*>([\s\S]*?)<\/nav>/);
    const navBlock = navMatch ? navMatch[1] : '';
    const telMatch = navBlock.match(/<a\s+href="tel:[^"]*"[^>]*>/);
    if (!telMatch) continue;   // this page's header carries no tel: link, nothing to guard

    checked['nav-phone-mobile'].files++;
    const rp = rel(filePath);

    if (!/class="[^"]*\bnav-phone\b[^"]*"/.test(telMatch[0])) {
      issues.push(`[NAV-PHONE] ${rp}: the header tel: link is missing class="nav-phone" (P6-57b, wraps to 2-3 lines at 375px/320px with nothing to hide it below 480px).`);
    }

    const linksSharedCss = /href="[^"]*shared\.css"/.test(content);
    const inlineHasRule = HIDE_RULE_RE.test(content);
    const covered = inlineHasRule || (linksSharedCss && sharedCssHasRule);
    if (!covered) {
      issues.push(`[NAV-PHONE] ${rp}: no stylesheet this page loads defines "@media (max-width: 480px) { .nav-phone { display: none; } }" (checked its own inline <style> and shared.css if linked).`);
    }

    // The hide rule's whole justification is that the sticky bottom Call/Request
    // bar carries the call path below 480px. If the rule is in scope for this
    // page, that bar must actually exist here and must actually contain a
    // tel: link, the exact gap that shipped past review on PR #755 (see the
    // WIDENED 2026-08-19 note above).
    if (covered) {
      const stickyMatch = content.match(/class="sticky-mobile-bar"[\s\S]*?<\/div>/);
      const stickyHasTel = stickyMatch && /href="tel:[^"]*"/.test(stickyMatch[0]);
      if (!stickyHasTel) {
        issues.push(`[NAV-PHONE] ${rp}: header phone is hidden below 480px but this page has no sticky-mobile-bar tel: link to replace it as the mobile call path (P6-57b follow-up).`);
      }
    }
  }
}

// ── Check 12: non-person-reviewers ────────────────────────────────────────────
// A handful of data/testimonials.json records are flagged as NOT a real
// residential customer (e.g. a Google Maps business/music-entity listing that
// left a review under a normal-looking name), via `nameFlag: "non-person"` or
// a `_note` field matching /do not display/i. These must never be rendered as
// a displayed Review anywhere on the site — no hub, no homepage, no
// testimonials page. Catches drift where a flagged record is scrubbed from one
// page but left on another. Added 2026-07-25 after "Jeff Lane Songs" (a Google
// Maps music-entity listing, not a customer) was found still displayed on
// pages/testimonials.html even though it had already been removed from the
// brand hubs.
if (run('non-person-reviewers')) {
  checked['non-person-reviewers'] = { files: 0, blocked: 0 };
  const testimonialsJson = JSON.parse(fs.readFileSync(path.join(root, 'data', 'testimonials.json'), 'utf8'));
  const blockedNames = new Set(
    testimonialsJson.reviews
      .filter(r => r.nameFlag === 'non-person' || (typeof r._note === 'string' && /do not display/i.test(r._note)))
      .map(r => r.name.trim().toLowerCase())
  );
  checked['non-person-reviewers'].blocked = blockedNames.size;

  function walkReviewAuthors(node, filePath) {
    if (Array.isArray(node)) { node.forEach(n => walkReviewAuthors(n, filePath)); return; }
    if (!node || typeof node !== 'object') return;
    if (node['@type'] === 'Review' && node.author && typeof node.author.name === 'string') {
      const name = node.author.name.trim().toLowerCase();
      if (blockedNames.has(name)) {
        issues.push(`[NON-PERSON] ${rel(filePath)} — displays do-not-display reviewer "${node.author.name}"`);
      }
    }
    for (const v of Object.values(node)) if (v && typeof v === 'object') walkReviewAuthors(v, filePath);
  }

  for (const filePath of allHtml) {
    checked['non-person-reviewers'].files++;
    const content = fs.readFileSync(filePath, 'utf8');
    for (const m of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed; try { parsed = JSON.parse(m[1]); } catch { continue; }  // jsonld-valid reports parse errors
      walkReviewAuthors(parsed, filePath);
    }
  }
}

// ── Check 13: faq-jsonld-parity ───────────────────────────────────────────────
// Every visible FAQ accordion item must match its FAQPage JSON-LD entry exactly,
// comparing RENDERED TEXT (tags stripped, entities decoded, whitespace collapsed),
// and the JSON-LD must never contain raw HTML.
//
// Why this exists: until 2026-07-31 nothing in `npm test` checked FAQ parity at
// all — grepping content-integrity/links/html-integrity/css-vars for "FAQPage",
// "mainEntity" or "faq-a" returned zero hits. So "npm test passes" was silent on
// this, not evidence of it. That surfaced in the PR #655 review, where an <a> was
// added inside a FAQ answer and the only thing standing between that and a
// desynced rich result was authorial care.
//
// Comparing rendered text (not innerHTML) is the whole point. A link wrapped
// around words that already existed leaves the rendered text identical and is
// perfectly legal; a naive innerHTML comparator reports it as a mismatch. Google
// reads the JSON-LD, the user reads the DOM, and the requirement is that they say
// the same thing — not that they share markup.
// RATCHET, not a pass/fail sweep. When this check was written the site already had
// 375 drifted fields across 87 files (43% of all FAQ fields), because nothing had
// ever compared the two. Failing outright would just mean the check never ships.
// So: `test/faq-parity-baseline.json` records the known debt, and the check fails on
// anything NEW, anything that gets WORSE, and anything that has been FIXED but not
// removed from the baseline. That last rule is the anti-rot mechanism — the baseline
// can only ever shrink. Paying it down was tracked as P6-12.
// PAID DOWN IN FULL 2026-08-02: the baseline is now empty and the debt is 0, so every
// page is held to exact parity and any drift fails on the spot. The ratchet machinery
// below is unchanged and still load-bearing — it is what keeps the floor at zero.
if (run('faq-jsonld-parity')) {
  checked['faq-jsonld-parity'] = { files: 0, pairs: 0, baselineFields: 0, baselineFiles: 0 };
  const BASELINE = JSON.parse(fs.readFileSync(path.join(root, 'test', 'faq-parity-baseline.json'), 'utf8'));
  const known = BASELINE.drift || {};
  const knownCount = BASELINE.countMismatch || {};
  const seenDrift = {};
  const seenCountMismatch = {};
  checked['faq-jsonld-parity'].baselineFields = BASELINE.totalFields;
  checked['faq-jsonld-parity'].baselineFiles = BASELINE.totalFiles;

  const decode = (s) => s
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&rsquo;/g, '’').replace(/&lsquo;/g, '‘')
    .replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”')
    .replace(/&middot;/g, '·').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—')
    .replace(/&rarr;/g, '→').replace(/&hellip;/g, '…');
  // strip tags FIRST, then decode, so an encoded &lt;b&gt; in copy is not eaten as markup
  const norm = (s) => decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');

    // Collect FAQPage nodes (a page may hold more than one JSON-LD block)
    const ldPairs = [];
    let sawFaqPage = false;
    for (const m of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed; try { parsed = JSON.parse(m[1]); } catch { continue; }
      for (const node of (Array.isArray(parsed) ? parsed : [parsed])) {
        if (!node || node['@type'] !== 'FAQPage' || !Array.isArray(node.mainEntity)) continue;
        sawFaqPage = true;
        for (const q of node.mainEntity) {
          const a = q && q.acceptedAnswer;
          ldPairs.push({ q: typeof q.name === 'string' ? q.name : '', a: a && typeof a.text === 'string' ? a.text : '' });
        }
      }
    }
    if (!sawFaqPage) continue;
    checked['faq-jsonld-parity'].files++;

    // JSON-LD must be plain text: raw markup in a Question/Answer breaks the rich result
    for (const p of ldPairs) {
      for (const [field, val] of [['question', p.q], ['answer', p.a]]) {
        if (/<[a-z/][^>]*>/i.test(val)) {
          issues.push(`[FAQ-PARITY] ${rel(filePath)} — FAQPage ${field} contains raw HTML markup, which must be plain text: "${val.slice(0, 60)}..."`);
        }
      }
    }

    // Visible accordion: .faq-q is a <button> carrying a decorative +/- glyph, and
    // .faq-a is the answer div. Attribute-order tolerant. Two icon markups exist in
    // the wild — hubs use <span class="icon">, articles use
    // <span class="faq-icon" aria-hidden="true"> — so strip any span that is either
    // aria-hidden (decorative by definition, never announced) or icon-classed,
    // rather than matching one literal string.
    const stripDeco = (s) => s
      .replace(/<span\b[^>]*\baria-hidden="true"[^>]*>[\s\S]*?<\/span>/g, '')
      .replace(/<span\b[^>]*\bclass="[^"]*\bicon\b[^"]*"[^>]*>[\s\S]*?<\/span>/g, '')
      .replace(/<span\b[^>]*\bclass="[^"]*\bfaq-icon\b[^"]*"[^>]*>[\s\S]*?<\/span>/g, '');
    // THREE accordion markup families exist site-wide; all three must be parsed or
    // the check silently skips whole page classes:
    //   1. hubs      — <button class="faq-q">…</button> + <div class="faq-a">
    //   2. articles  — <div class="faq-q">…</div>       + <div class="faq-a">
    //   3. articles  — <div class="faq-item"><h3>Q</h3><p>A</p></div>  (no faq-q/faq-a)
    const vis = [];
    const Q = /<(button|div|h[2-4])\b[^>]*\bclass="[^"]*\bfaq-q\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/g;
    const A = /<(div|p)\b[^>]*\bclass="[^"]*\bfaq-a\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/g;
    let qs = [...content.matchAll(Q)].map(m => norm(stripDeco(m[2])));
    let as = [...content.matchAll(A)].map(m => norm(m[2]));

    if (qs.length === 0 && as.length === 0) {
      // family 3: heading + paragraph(s) inside .faq-item, no faq-q/faq-a classes.
      // CONSTRAINT: this non-greedy match stops at the FIRST </div>, so a .faq-item
      // containing a nested <div> would truncate. No page does that today (verified
      // across all 44 family-3 pages), and it fails SAFE if one ever does — the
      // truncated text surfaces as drift or a count mismatch, both loud. If you ever
      // need to wrap a FAQ answer in a <div>, switch this to a depth-aware scan.
      const ITEM = /<div\b[^>]*\bclass="[^"]*\bfaq-item\b[^"]*"[^>]*>([\s\S]*?)<\/div>/g;
      for (const m of content.matchAll(ITEM)) {
        const h = m[1].match(/<(h[2-4])\b[^>]*>([\s\S]*?)<\/\1>/);
        const ps = [...m[1].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(x => norm(x[1]));
        if (!h || !ps.length) continue;
        qs.push(norm(stripDeco(h[2])));
        as.push(ps.join(' '));
      }
    }
    for (let i = 0; i < Math.max(qs.length, as.length); i++) vis.push({ q: qs[i] ?? '', a: as[i] ?? '' });

    // Vacuous-pass guard: a FAQPage node with no parseable visible items means the
    // accordion markup changed and this check silently stopped checking anything.
    if (vis.length === 0) {
      issues.push(`[FAQ-PARITY] ${rel(filePath)} — has a FAQPage JSON-LD with ${ldPairs.length} entries but no .faq-q/.faq-a items could be parsed; the accordion markup changed and this check needs updating`);
      continue;
    }
    const r = rel(filePath);
    // A count mismatch used to `continue` here, which exempted the file from ALL text
    // checking — a fabricated JSON-LD answer on the one baselined count-mismatch file
    // passed clean. Now the count is reported, the file is marked seen so the cleanup
    // loop can retire it, and the overlapping pairs are still compared below.
    if (vis.length !== ldPairs.length) {
      const kc = knownCount[r];
      if (!kc || kc.visible !== vis.length || kc.jsonld !== ldPairs.length) {
        issues.push(`[FAQ-PARITY] ${r} — ${vis.length} visible FAQ item(s) but ${ldPairs.length} FAQPage JSON-LD entr(ies); they must correspond 1:1`);
      } else {
        seenCountMismatch[r] = true;
      }
    }

    let drift = 0;
    const detail = [];
    for (let i = 0; i < Math.min(vis.length, ldPairs.length); i++) {
      checked['faq-jsonld-parity'].pairs++;
      if (norm(ldPairs[i].q) !== vis[i].q) {
        drift++;
        detail.push(`             FAQ #${i + 1} question — visible: ${vis[i].q.slice(0, 80)}`);
        detail.push(`                              JSON-LD: ${norm(ldPairs[i].q).slice(0, 80)}`);
      }
      if (norm(ldPairs[i].a) !== vis[i].a) {
        drift++;
        detail.push(`             FAQ #${i + 1} answer   — visible: ${vis[i].a.slice(0, 80)}`);
        detail.push(`                              JSON-LD: ${norm(ldPairs[i].a).slice(0, 80)}`);
      }
    }

    const allowed = known[r] || 0;
    if (drift > allowed) {
      seenDrift[r] = drift;
      if (allowed === 0) {
        issues.push(`[FAQ-PARITY] ${r} — ${drift} FAQ field(s) differ between the visible page and the FAQPage JSON-LD. Google reads the JSON-LD, the user reads the page; they must say the same thing.`);
      } else {
        issues.push(`[FAQ-PARITY] ${r} — FAQ drift got WORSE: ${drift} field(s) now differ, baseline allows ${allowed}. Fix the new one, do not raise the baseline.`);
      }
      issues.push(...detail.slice(0, 6));
    } else if (drift < allowed) {
      // ratchet: a fixed file must be paid down in the baseline, or the debt silently persists.
      // Still record the real drift — the measured-vs-declared summary line is a trust signal
      // and must be accurate even on a failing run.
      if (drift > 0) seenDrift[r] = drift;
      issues.push(`[FAQ-PARITY] ${r} — FAQ drift IMPROVED (${allowed} → ${drift}). Update test/faq-parity-baseline.json: ${drift === 0 ? 'remove this file' : `set it to ${drift}`}. The baseline may only shrink.`);
    } else if (drift > 0) {
      seenDrift[r] = drift;
    }
  }

  // Retire stale baseline entries so the file cannot silently outlive the debt.
  // Both maps are swept: knownCount used to be a plain allowlist with no way out.
  // Path comparison is exact (===), not substring, so e.g. "washer-repair-orange-county"
  // cannot be masked by an issue mentioning "dishwasher-repair-orange-county".
  const namedInIssues = new Set(
    issues.map(i => (i.match(/^\[FAQ-PARITY\] (\S+)/) || [])[1]).filter(Boolean)
  );
  for (const f of Object.keys(known)) {
    if (f in seenDrift || namedInIssues.has(f)) continue;
    if (!fs.existsSync(path.join(root, f))) {
      issues.push(`[FAQ-PARITY] ${f} — listed in test/faq-parity-baseline.json but the file no longer exists. Remove it from the baseline.`);
    } else {
      issues.push(`[FAQ-PARITY] ${f} — listed in test/faq-parity-baseline.json but no drift was detected. Remove it from the baseline.`);
    }
  }
  for (const f of Object.keys(knownCount)) {
    if (f in seenCountMismatch || namedInIssues.has(f)) continue;
    issues.push(`[FAQ-PARITY] ${f} — listed under countMismatch in test/faq-parity-baseline.json but its visible and JSON-LD FAQ counts now agree. Remove it from the baseline.`);
  }

  // Report the MEASURED debt next to the declared one. Printing BASELINE.totalFields
  // alone is self-certifying: it echoes what the JSON claims, not what this run found.
  checked['faq-jsonld-parity'].measuredFields = Object.values(seenDrift).reduce((a, b) => a + b, 0);
  checked['faq-jsonld-parity'].measuredFiles = Object.keys(seenDrift).length;
}

// ── Check 15: contrast-aa ─────────────────────────────────────────────────────
// Every CSS rule that declares BOTH a literal-hex color and a literal-hex
// background must clear the WCAG AA threshold: 4.5:1 for body text, 3:1 for large
// text (>=24px, or >=18.66px at weight >=700).
//
// Added 2026-07-31. The #655 design critique found .cta-box at 3.83:1 and the
// footer at 4.38:1; fixing only those two (PR #657) turned out to be treating
// symptoms. A systematic scan then found 18 failing rule/colour combinations
// across 86 files, all the same root cause: #e84c1e (craftsmans-ember) is 3.83:1
// against white in BOTH directions, so it cannot carry small text as a background
// OR as a foreground. It was doing both, on .sticky-call, .inline-cta,
// .inline-cta a, .tip-num, .tip-badge, .btn-white, .read-more and more.
//
// Fix direction: white-on-brand darkens the BACKGROUND to #cc3d12 (4.95:1);
// brand-on-light darkens the TEXT to #aa3210 (6.62:1), which is precisely what
// --brand-text exists for ("WCAG AA for small text on any light bg").
//
// WHAT THIS CANNOT SEE — stated in full, with measured counts, because an
// incomplete disclosure reads as an exhaustive one. It inspects the ~1,609 rules
// that declare BOTH properties in the same block. Blind spots:
//
//   1. Cross-rule cascade — 5,389 rules declare only one of the two, so the pair
//      only exists at render time. 203 of them use #e84c1e as a text colour
//      (.breadcrumb a:hover x71, .nav-dropdown-menu .dropdown-all x69,
//      .article-toc a x19, .blog-link x8 ...). Tracked as P6-15.
//   2. Inline style="" — 7,127 attributes; 40 rendered text nodes actually fail
//      (258 merely mention #e84c1e, so a bulk replace would hit 218 legitimate
//      uses). Also P6-15.
//   3. rgba() and colour keywords, which need compositing / runtime resolution.
//
// var() IS resolved (see below), so `var(--brand)` is no longer a hiding place.
// The genuine fix for buckets 1 and 2 is the in-browser probe in
// test/functional.spec.js, which measures the real painted result. That probe
// currently covers 6 selectors on 6 pages, NOT the whole site — do not read the
// deferred count in the summary line as "covered elsewhere".
if (run('contrast-aa')) {
  checked['contrast-aa'] = { pairs: 0, skippedVar: 0, files: 0 };
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const h2r = (h) => {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16));
  };
  const lum = (r) => 0.2126 * lin(r[0]) + 0.7152 * lin(r[1]) + 0.0722 * lin(r[2]);
  const contrast = (a, b) => { const [x, y] = [lum(h2r(a)), lum(h2r(b))].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const HEXRE = /#[0-9a-fA-F]{3,8}\b/;
  const seen = new Map();

  // Resolve var(--token) from the :root table in shared.css before testing, chasing
  // aliases (--brand-text: var(--brand-deeper)). Without this the check was blind to
  // exactly the shape holding most of the remaining failures: `.cost-table th` is
  // white 12.5px/700 on `var(--brand)` on 25 files — the identical root cause, spelled
  // differently. Found in the PR #658 review.
  const TOKENS = {};
  {
    const css = fs.readFileSync(path.join(root, 'shared.css'), 'utf8');
    const rootBlock = (css.match(/:root\s*\{([\s\S]*?)\}/) || [, ''])[1];
    for (const d of rootBlock.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) TOKENS[d[1]] = d[2].trim();
  }
  // The v2 hub template declares its own tokens on `.v2 { ... }`, not :root, so
  // they resolve only for rules that render inside .v2: a selector that is `.v2`
  // or `.v2-…` (components that only ever sit inside <main class="v2">). Every
  // other rule keeps resolving against :root alone, so no non-v2 result moves.
  const V2_TOKENS = Object.assign({}, TOKENS);
  {
    const css = fs.readFileSync(path.join(root, 'shared.css'), 'utf8');
    const v2Block = (css.match(/(?:^|\n)\.v2\s*\{([\s\S]*?)\}/) || [, ''])[1];
    for (const d of v2Block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) V2_TOKENS[d[1]] = d[2].replace(/\/\*[\s\S]*?\*\//g, '').trim();
  }
  const isV2Selector = (sel) => sel.split(',').every(p => /^\.v2(?![\w])|^\.v2-/.test(p.trim()));
  const deref = (v, depth = 0, table = TOKENS) => {
    if (depth > 6) return v;                       // cycle guard
    const m = v.match(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/);
    if (!m) return v;
    const resolved = table[m[1]] !== undefined ? table[m[1]] : (m[2] || '');
    return resolved ? deref(v.replace(m[0], resolved.trim()), depth + 1, table) : v;
  };

  for (const filePath of allHtml.concat([path.join(root, 'shared.css')])) {
    if (!fs.existsSync(filePath)) continue;
    checked['contrast-aa'].files++;
    const src = fs.readFileSync(filePath, 'utf8');
    for (const m of src.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const body = m[2];
      const cm = body.match(/(?:^|[;{\s])color\s*:\s*([^;]+)/);
      const bm = body.match(/(?:^|[;{\s])background(?:-color)?\s*:\s*([^;]+)/);
      if (!cm || !bm) continue;
      // Naming the rule accurately matters: a CI failure that says
      // "@media (max-width:768px)" instead of ".zz-probe" is needlessly hard to find.
      // For the FIRST rule inside an at-rule, the flat regex captures the at-rule as
      // the prelude and swallows the real selector into the body, so recover it from
      // the last `… {` inside the body.
      const nested = body.match(/([^{};]+)\{[^{}]*$/);
      const preludeLines = m[1].trim().split('\n').map(x => x.trim()).filter(Boolean);
      let sel = preludeLines[preludeLines.length - 1] || '';
      if (/^@/.test(sel)) {
        const inner = body.match(/([^{};\n]+)\s*\{/);
        sel = inner ? `${inner[1].trim()}  [in ${sel}]` : `${sel} (first rule in block)`;
      }
      if (nested && !/^@/.test(sel)) sel = nested[1].trim() || sel;
      sel = sel.slice(0, 70);
      const table = isV2Selector(sel) ? V2_TOKENS : TOKENS;
      const cRaw = deref(cm[1].trim(), 0, table), bRaw = deref(bm[1].trim(), 0, table);
      if (!HEXRE.test(cRaw) || !HEXRE.test(bRaw)) {
        checked['contrast-aa'].skippedVar++;       // still unresolvable: rgba(), keywords, image
        continue;
      }
      const cHex = (cRaw.match(HEXRE) || [])[0];
      const bHexes = bRaw.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
      // 8-digit (#rrggbbaa) and 4-digit hex carry alpha, which this check cannot
      // composite. h2r() would silently read them as opaque and report a ratio that
      // is not what renders, so skip and count them instead of guessing.
      const hasAlpha = (h) => h.replace('#', '').length === 8 || h.replace('#', '').length === 4;
      if (hasAlpha(cHex) || bHexes.some(hasAlpha)) { checked['contrast-aa'].skippedVar++; continue; }
      if (!cHex || !bHexes.length) continue;
      const size = parseFloat((body.match(/font-size\s*:\s*([\d.]+)px/) || [, '16'])[1]);
      const weight = parseInt((body.match(/font-weight\s*:\s*(\d+)/) || [, '400'])[1], 10);
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const need = large ? 3 : 4.5;
      for (const bHex of bHexes) {          // a gradient is checked at EVERY stop
        let r;
        try { r = contrast(cHex, bHex); } catch { continue; }
        checked['contrast-aa'].pairs++;
        if (r >= need) continue;
        const key = `${sel} :: ${cHex} on ${bHex}`;
        if (!seen.has(key)) seen.set(key, { r, need, size, weight, files: [] });
        seen.get(key).files.push(rel(filePath));
      }
    }
  }
  for (const [key, v] of seen) {
    const [sel, colors] = key.split(' :: ');
    issues.push(`[CONTRAST] ${sel} — ${colors} is ${v.r.toFixed(2)}:1, below the ${v.need}:1 AA floor for ${v.size}px/${v.weight} text (${v.files.length} file(s), e.g. ${v.files[0]})`);
  }
}

// ── Check 16: faq-schema-presence ─────────────────────────────────────────────
// Any page rendering a real FAQ accordion (>=3 items) must carry a FAQPage
// JSON-LD node.
//
// P6-13, raised in the PR #656 review. `faq-jsonld-parity` compares the two when
// BOTH exist, so deleting an entire FAQPage block passes it clean — "did you
// delete your schema" is a presence assertion, not a parity assertion, and
// folding it into the parity check would muddy a clean abstraction. All 137 FAQ
// pages already comply, so this ships green: it is purely a regression guard
// against a future edit silently dropping the rich result.
//
// The >=3 floor is deliberate. A page with one or two collapsible blocks may be
// using the accordion for something that is not a FAQ, and Google's own guidance
// is that FAQPage is for genuine question/answer content.
if (run('faq-schema-presence')) {
  checked['faq-schema-presence'] = { pages: 0 };
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    const items = (content.match(/class="[^"]*\bfaq-item\b/g) || []).length;
    const qs = (content.match(/class="[^"]*\bfaq-q\b/g) || []).length;
    const n = Math.max(items, qs);
    if (n < 3) continue;
    checked['faq-schema-presence'].pages++;
    // Parse the JSON-LD rather than substring-match: this codebase already ships
    // "@type": ["CollectionPage", "ImageGallery"], so a future ["FAQPage", ...] would
    // evade a raw string test. Copilot flagged this on PR #659.
    let hasFaqPage = false;
    for (const m of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed; try { parsed = JSON.parse(m[1]); } catch { continue; }
      const walk = (node) => {
        if (Array.isArray(node)) return node.forEach(walk);
        if (!node || typeof node !== 'object') return;
        const t = node['@type'];
        if (t === 'FAQPage' || (Array.isArray(t) && t.includes('FAQPage'))) hasFaqPage = true;
        for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v);
      };
      walk(parsed);
    }
    if (!hasFaqPage) {
      issues.push(`[FAQ-SCHEMA] ${rel(filePath)} — renders ${n} FAQ accordion items but has no FAQPage JSON-LD node, so the rich result is lost. Add one, matching the visible copy verbatim (see the faq-jsonld-parity check).`);
    }
  }
}

// ── Check 17: gallery-parity ──────────────────────────────────────────────────
// Any page carrying an ImageGallery JSON-LD node must list EXACTLY the photos it
// actually renders: same set, no extras, no omissions, no duplicates, and every
// listed file must exist on disk.
//
// P6-6. pages/recent-repairs.html shipped 33 rendered repair photos against 29
// ImageObject entries — four repairs (both LG compressor shots, the Viking range,
// the KitchenAid control board) were invisible to Google Images and to anything
// reading the structured data. Nothing caught it: jsonld-valid only parses the
// block, and the link checker only follows <a href>. The four entries are the
// symptom; this check is the fix, because the gap reopens every time a card is
// added and the schema is not.
//
// Deliberately NOT keyed on `.repair-card` or on a filename. The page is
// discovered by its schema (@type contains "ImageGallery"), and the image
// directories to compare against are derived from the gallery's own contentUrls,
// so a second gallery page elsewhere is covered the day it ships. <source
// srcset> variants (…-480w.webp) are ignored: those are responsive derivatives
// of the same photo, and schema.org wants one ImageObject per image.
if (run('gallery-parity')) {
  checked['gallery-parity'] = { pages: 0, images: 0 };
  const base = 'https://fixappliancesfast.com/';
  const dirEntries = new Map();   // dir -> Set of real, case-exact filenames
  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    if (!content.includes('ImageGallery')) continue;

    const listed = [];
    let declaresGallery = false;
    for (const m of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed; try { parsed = JSON.parse(m[1]); } catch { continue; }
      // Collect from a gallery node's OWN `image` property only. An earlier version propagated
      // "we are inside a gallery" to every descendant, which meant a publisher.logo or a
      // VideoObject.thumbnailUrl hanging off the same node counted as a gallery photo and got
      // reported as "listed but not rendered". Proved with a real fixture in the PR #668 review.
      const fromImage = (node) => {
        if (Array.isArray(node)) return node.forEach(fromImage);
        if (typeof node === 'string') return listed.push(node);   // image: ["url", …] form
        if (node && typeof node === 'object' && typeof node.contentUrl === 'string') listed.push(node.contentUrl);
      };
      const walk = (node) => {
        if (Array.isArray(node)) return node.forEach(walk);
        if (!node || typeof node !== 'object') return;
        const t = node['@type'];
        if (t === 'ImageGallery' || (Array.isArray(t) && t.includes('ImageGallery'))) {
          declaresGallery = true;
          if (node.image) fromImage(node.image);
        }
        for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v);
      };
      walk(parsed);
    }
    // The substring test above is only a cheap prefilter. A page that merely MENTIONS
    // "ImageGallery" in prose or an HTML comment declares nothing, and must not be dragged
    // into this check — that false positive was also found in the PR #668 review.
    if (!declaresGallery) continue;
    if (!listed.length) {
      issues.push(`[GALLERY] ${rel(filePath)} — declares an ImageGallery but the node lists no ImageObject contentUrl at all. Either populate image[] or drop the ImageGallery type.`);
      continue;
    }
    checked['gallery-parity'].pages++;
    checked['gallery-parity'].images += listed.length;

    // Directories the gallery itself points at, e.g. "images/real/business".
    const dirs = new Set(listed.map(u => u.replace(base, '').replace(/^\//, '')).map(p => path.posix.dirname(p)));
    const bn = u => u.split('/').pop();
    const listedNames = listed.map(bn);

    const dupes = listedNames.filter((n, i) => listedNames.indexOf(n) !== i);
    for (const d of new Set(dupes)) {
      issues.push(`[GALLERY] ${rel(filePath)} — ${d} appears ${listedNames.filter(n => n === d).length}× in the gallery's image[]. One ImageObject per photo.`);
    }

    // KNOWN TRADEOFF (raised in the PR #668 review, kept on purpose): this collects every <img>
    // sourced from a directory the gallery uses, not every <img> inside a gallery card. So a
    // future non-gallery photo on this page drawn from images/real/business/ (a hero, a trust
    // badge) would be demanded as a gallery entry. That is the safe direction to fail: it is
    // loud, names the file, and is resolved by adding an entry or moving the image. Scoping to a
    // card container instead would hard-code `.repair-card` and silently miss any card the page
    // renders through different markup — the exact drift this check exists to catch.
    const rendered = [...content.matchAll(/<img[^>]+src="([^"]+)"/g)]
      .map(m => m[1])
      .filter(src => [...dirs].some(d => src.includes(d + '/')))
      .map(bn);

    for (const name of new Set(rendered)) {
      if (!listedNames.includes(name)) {
        issues.push(`[GALLERY] ${rel(filePath)} — renders ${name} but no ImageObject lists it, so that repair is missing from the structured data. Add an entry with name/description/contentLocation matching the card.`);
      }
    }
    for (const name of new Set(listedNames)) {
      if (!rendered.includes(name)) {
        issues.push(`[GALLERY] ${rel(filePath)} — the gallery lists ${name} but the page does not render it. Schema must describe what is on the page.`);
      }
    }
    for (const url of listed) {
      if (!url.startsWith(base)) {
        issues.push(`[GALLERY] ${rel(filePath)} — contentUrl "${url}" is not an absolute ${base} URL.`);
        continue;
      }
      const relPath = url.slice(base.length);
      const onDisk = path.join(root, relPath);
      if (!fs.existsSync(onDisk)) {
        issues.push(`[GALLERY] ${rel(filePath)} — contentUrl points at ${relPath}, which does not exist in the repo.`);
        continue;
      }
      // existsSync alone is not enough. This repo is developed on Windows and the deploy target
      // (GitHub Pages) is case-sensitive, so a wrong-case filename passes locally and 404s in
      // production. Compare against the real directory entry. Flagged in the PR #668 review.
      const dirOnDisk = path.dirname(onDisk);
      if (!dirEntries.has(dirOnDisk)) dirEntries.set(dirOnDisk, new Set(fs.readdirSync(dirOnDisk)));
      if (!dirEntries.get(dirOnDisk).has(path.basename(onDisk))) {
        issues.push(`[GALLERY] ${rel(filePath)} — contentUrl points at ${relPath}, which exists on disk only under different capitalisation. GitHub Pages is case-sensitive, so this 404s in production.`);
      }
    }
  }
}

// ── Check 18: brand-tier ──────────────────────────────────────────────────────
// Two rules-defined values that nothing enforced until 2026-08-03:
//   (a) a brand may only be listed inside a PREMIUM enumeration if it is actually
//       a premium brand per .claude/skills/seo-content/SKILL.md;
//   (b) a stated company diagnostic fee must be one of the rule-defined values.
//
// Origin: Bosch was marketed as a premium brand on three cost hubs (washer,
// dryer, dishwasher) and six city hubs, in visible copy AND in FAQPage JSON-LD,
// while seo-content.md tiers it as a STANDARD brand at the $75–$100 service-call
// range. Owner confirmed 2026-08-03 that Bosch is not premium — it has premium
// *product lines*, which is a different claim and is why the scope test below is
// structural rather than textual.
//
// SCOPE — three machine-checkable shapes are gated:
//   1. the `.brand-tier.premium` cost-hub card,
//   2. a `Premium (…)` / `premium brands (…)` parenthetical,
//   3. the `.brand-pill.premium` chip inside a "Premium & Luxury Brands" group
//      on the city hubs. Shape 3 was the one that actually mattered and it was
//      MISSED by the first version of this check: Bosch shipped as a premium
//      pill on 31 of 31 city hubs, styled with the accent border beside Sub-Zero
//      and Wolf, while the first two shapes were being cleaned up. Caught by the
//      PR #670 reviewer. If you add a fourth way to render a brand tier, add it
//      here too.
//
// Prose is deliberately NOT gated. "Premium kitchens with Sub-Zero and Thermador,
// alongside Bosch dishwashers" is correct but not mechanically distinguishable
// from a tier claim. A checker that guesses at English produces false failures
// and gets muted, which is worse than a narrow checker that is always right.
//
// THE TEST IS INVERTED ON PURPOSE. It does not require every listed name to be a
// known premium brand; it rejects names that are known STANDARD brands. That
// difference kills three false-positive classes the PR #670 reviewer found by
// fixture: ordinary prose parentheticals ("premium (fast, reliable) service"),
// `&`-joined pairs ("Sub-Zero & Wolf") that comma-splitting mangles into one
// token, and any brand the rules simply do not tier, which no longer needs a
// hard-coded exception (Speed Queen was the example until 2026-12-08, when the
// owner put it in the standard tier; it is in STANDARD below). An unknown name is not evidence of a
// mistake; a known standard brand in a premium group is.
//
// Line-scoped references stay legal because they are not exact brand names:
// "Bosch Premium", "Bosch 800 Series" and "Benchmark" never equal "Bosch".
if (run('brand-tier')) {
  // Standard-tier brands per seo-content.md ($75–$100 service-call range). These
  // may never appear inside a premium enumeration.
  const STANDARD = new Set(['Whirlpool', 'GE', 'Samsung', 'LG', 'KitchenAid', 'Maytag',
                            'Frigidaire', 'Kenmore', 'Bosch', 'Electrolux', 'Amana', 'Hotpoint',
                            'Speed Queen']);
  // seo-content.md defines ONE company fee: $99, everywhere we serve, every city and every
  // brand (owner decision 2026-08-22, collapsing the former $120 Riverside tier). '120' was
  // REMOVED from FEES on that date: it is now a defect inside a company-fee statement. The
  // regex below keys on the word "fee", so the ~29 files that legitimately carry $120 inside
  // a repair COST ESTIMATE ("$120 to $300 for a drain pump") are never reached, and must not be.
  // The $49 additional-unit price is a policy line that lives in
  // llms.txt, NOT in seo-content.md — it is allowed here so a legitimate page cannot
  // fail, but the message below must not attribute it to the rules file. Flagged by
  // Copilot on PR #670. (The regex below keys on the word "fee", so the usual
  // "each additional unit ... $49" phrasing is not actually reached; this entry is
  // belt-and-braces for a page that does word it as a fee.)
  const FEES = new Set(['99', '49']);
  checked['brand-tier'] = { pages: 0, lists: 0, fees: 0, costTableFlatFees: 0, costTables: 0 };

  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    let touched = false;

    const lists = [
      ...content.matchAll(/<div class="brand-tier premium">[\s\S]*?<\/div>\s*<h3>([^<]*)<\/h3>/g),
      ...content.matchAll(/[Pp]remium(?: brands)? \(([^)]{0,120})\)/g),
      ...content.matchAll(/class="brand-pill premium"[^>]*>([^<]+)</g),
    ];
    for (const m of lists) {
      // Split on commas AND ampersands. Comma-only splitting let an `&`-joined pair of
      // STANDARD brands ("Premium brands (Whirlpool & GE)") survive as one compound token
      // that matches nothing and passes — the mirror-image false NEGATIVE of the false
      // positives the inverted test fixed. Found by the PR #670 reviewer. Splitting on `&`
      // does not reintroduce them: "Sub-Zero" and "Wolf" split apart are both premium.
      const brands = m[1].split(/,|&amp;|&/).map(b => b.replace(/&amp;/g, '&').trim()).filter(Boolean);
      if (!brands.length) continue;
      checked['brand-tier'].lists++; touched = true;
      for (const b of brands) {
        if (!STANDARD.has(b)) continue;
        issues.push(`[BRAND-TIER] ${rel(filePath)} — "${b}" is a standard-tier brand per .claude/skills/seo-content/SKILL.md ($75–$100 service call), but it is listed as premium in "${m[1].trim()}". Move it to the standard/mass-market group (visible copy AND the matching FAQ JSON-LD, or faq-jsonld-parity will fail), or change the rule. A premium PRODUCT LINE is a different claim and is written differently: "Bosch Premium", "Bosch 800 Series", "Benchmark".`);
      }
    }

    for (const m of content.matchAll(/\$(\d{2,4})\b[^.<]{0,30}?\b(?:flat )?(?:diagnostic|service[- ]call) fee|(?:diagnostic|service[- ]call) fee (?:is |of )?\$(\d{2,4})\b/g)) {
      const val = m[1] || m[2];
      checked['brand-tier'].fees++; touched = true;
      if (!FEES.has(val)) {
        issues.push(`[BRAND-TIER] ${rel(filePath)} — states a $${val} diagnostic fee. seo-content.md defines ONE company fee: $99, everywhere we serve, every city and every brand (the $120 Riverside tier was retired by owner decision 2026-08-22). The only other allowed value is $49, the additional-unit price documented in llms.txt.`);
      }
    }

    // Widened 2026-11-12: covers v2-template cost tables too (findCostTables()).
    // Widened 2026-09-30: a .cost-table row must never state the company's own
    // flat fee as a bare single dollar figure. seo-content.md's tiered rule keeps
    // two contexts strictly separate — a cost-table row is always a brand-tiered
    // MARKET RANGE ($75-$100 standard brands, $95-$150 premium brands), and the
    // company's own flat policy fee (one of FEES above) belongs in prose only,
    // never inside a .cost-table row ("Never put a company-fee value into a
    // cost-table row (that row stays the brand-tiered range above)").
    //
    // The fee regex just above never reaches this shape: it requires the exact
    // phrase "diagnostic fee" or "service call fee" to sit within 30 no-tag
    // characters of the dollar sign, but a real offending row splits the label
    // ("Diagnostic visit (LA County)" / "Flat fee, credited toward the repair")
    // from the value ("$99") across separate <td> cells and never uses the
    // phrase "diagnostic fee" or "service call fee" at all — found live on
    // articles/article-maintenance-skip-cost-los-angeles-county.html, which this
    // check was widened to catch. This scans each .cost-table ROW as a whole
    // (tags stripped first, so a cell boundary can't break word proximity) and
    // flags any row that names a diagnostic/service-call/flat-fee concept
    // alongside a dollar figure that is not part of a two-number range. A row
    // with no dollar figure at all (a pure label/"n/a" row) is not flagged —
    // there is nothing to be a flat fee.
    const COST_TABLE_FEE_LABEL_RE = /\bdiagnostic\b|\bservice[- ]?call\b|\bflat fee\b/i;
    const ROW_HAS_RANGE_RE = /\$[\d,]+\s*(?:to|and|–|—|-)\s*\$[\d,]+/i;
    const ROW_DOLLAR_RE = /\$[\d,]+/g;
    for (const tblHtml of findCostTables(content)) {
      checked['brand-tier'].costTables++;
      for (const row of tblHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
        const rowText = row[1]
          .replace(/&ndash;|&#8211;|&#x2013;/gi, '-')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (!COST_TABLE_FEE_LABEL_RE.test(rowText)) continue;
        if (ROW_HAS_RANGE_RE.test(rowText)) continue; // already a proper market-range row
        const dollars = rowText.match(ROW_DOLLAR_RE);
        if (!dollars || !dollars.length) continue; // label-only row, nothing to be a flat fee
        checked['brand-tier'].costTableFlatFees++;
        touched = true;
        issues.push(`[BRAND-TIER] ${rel(filePath)} — a .cost-table row ("${rowText.slice(0, 140)}") states a flat company fee (${dollars.join(', ')}) instead of the brand-tiered MARKET RANGE seo-content.md requires for a cost-table diagnostic/service-call row ($75-$100 standard brands, $95-$150 premium brands). The company's own flat fee belongs in prose only, never in a .cost-table row.`);
      }
    }

    if (touched) checked['brand-tier'].pages++;
  }
}

// ── Check 19: tel-target ──────────────────────────────────────────────────────
// Every `tel:` href must be a dialable E.164 US number, and the whole site must
// agree on ONE number. This was an unguarded assumption until 2026-08-09, when a
// scan found 7 `tel:+194****5365` links live on two hub pages — including the
// sticky mobile call bar on the Long Beach hub, which is the primary mobile
// booking CTA. A masked number does not dial, so every one of those taps was dead.
// Nothing caught it: test/links.js only resolves internal .html hrefs, and the
// `phone_click` handler in analytics.js fires on the click regardless of whether
// the target can be dialed, so the GA4 event count looked normal while the calls
// went nowhere.
//
// Format alone is not enough — a transposed digit is well-formed and still wrong —
// so this also requires every tel: target on the site to be identical.
if (run('tel-target')) {
  const E164_US = /^tel:\+1[0-9]{10}$/;
  const byTarget = new Map();   // target href -> [file, ...]
  let total = 0;

  // Scan the served pages PLUS partials/. collectHtmlFiles skips partials because
  // they are stamped into pages rather than served, but they are the *source* of 4
  // of these links (footer + nav). Catching a break in the partial beats catching it
  // after build:partials has copied it into every page on the site.
  const partialsDir = path.join(root, 'partials');
  const partialFiles = fs.existsSync(partialsDir)
    ? fs.readdirSync(partialsDir).filter(f => f.endsWith('.html')).map(f => path.join(partialsDir, f))
    : [];

  for (const filePath of [...allHtml, ...partialFiles]) {
    const content = fs.readFileSync(filePath, 'utf8');
    // Case-insensitive: URI schemes are case-insensitive per RFC 3966, so `TEL:`
    // dials exactly like `tel:`. Matching only lowercase would let a mixed-case
    // scheme carrying a broken number pass invisibly — not counted as malformed,
    // not grouped for the equality test, absent from the totals entirely.
    // The scheme is normalised so `TEL:+1…` and `tel:+1…` group as one target.
    for (const m of content.matchAll(/href\s*=\s*["'](tel:[^"']*)["']/gi)) {
      const target = m[1].replace(/^tel:/i, 'tel:');
      total++;
      if (!byTarget.has(target)) byTarget.set(target, []);
      byTarget.get(target).push(rel(filePath));
    }
  }

  // (a) Malformed targets — these cannot dial at all.
  for (const [target, files] of byTarget) {
    if (E164_US.test(target)) continue;
    const where = [...new Set(files)];
    issues.push(`[TEL-TARGET] "${target}" is not a dialable E.164 US number (expected tel:+1 then 10 digits) — ${files.length} link(s) across ${where.join(', ')}`);
  }

  // (b) More than one well-formed number means the site disagrees with itself.
  //     The most-used value is treated as canonical purely to make the message
  //     actionable; both sides are reported.
  const wellFormed = [...byTarget.entries()]
    .filter(([t]) => E164_US.test(t))
    .sort((a, b) => b[1].length - a[1].length);

  if (wellFormed.length > 1) {
    const canonical = wellFormed[0][0];
    for (const [target, files] of wellFormed.slice(1)) {
      const where = [...new Set(files)];
      issues.push(`[TEL-TARGET] "${target}" disagrees with the site-wide number "${canonical}" — ${files.length} link(s) across ${where.join(', ')}. If the business genuinely has a second number, update this check.`);
    }
  }

  checked['tel-target'] = {
    links: total,
    distinct: byTarget.size,
    canonical: wellFormed.length ? wellFormed[0][0] : null
  };
}

// ── Shared cost-table finder (brand-tier fee-in-row rule and check 25) ─────────
// Returns the inner HTML of every market cost table on a page. Two templates:
//   - the old template: any <table> whose class list has the `cost-table` token
//     (taken on the class alone, exactly as before);
//   - the v2 templates (2026-11): `<table class="v2-table">`, inside a
//     `details.v2-disc` on the service pages and shown open on the brand hubs
//     (the finder does not look at the wrapper, so both are covered, proven
//     2026-11-12 with a probe page). `v2-table` is also used by non-cost tables (error-code
//     and model-prefix tables), so a v2-table counts only when its header row
//     names a cost or range column, the same /cost|range/i test pickColumns()
//     applies to decide whether a table has a price column at all.
function findCostTables(content) {
  const tables = [];
  for (const t of content.matchAll(/<table\b[^>]*\bclass="([^"]*)"[^>]*>([\s\S]*?)<\/table>/g)) {
    const classes = t[1].split(/\s+/);
    if (classes.includes('cost-table')) { tables.push(t[2]); continue; }
    if (!classes.includes('v2-table')) continue;
    const thead = t[2].match(/<thead[^>]*>([\s\S]*?)<\/thead>/);
    if (!thead) continue;
    const ths = [...thead[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(x => x[1].replace(/<[^>]+>/g, ''));
    if (ths.some(h => /cost|range/i.test(h))) tables.push(t[2]);
  }
  return tables;
}

// ── Shared dollar-range helpers (checks 20 and 25) ─────────────────────────────
// Hoisted out of check 20's original scope on 2026-09-02 so check 25
// (faq-cost-table-parity, P6-34's second half) can reuse the same FAQ-answer
// extraction and dollar-range parsing instead of re-deriving it. Behavior is
// unchanged from check 20's original inline versions.
const num = (s) => parseInt(s.replace(/,/g, ''), 10);
// Decodes the handful of HTML entities this corpus actually uses in dollar-range
// prose and cost-table cells (en/em dash, nbsp, amp, and a numeric $ entity seen
// in one template). Hoisted here, rather than duplicated, so check 25's
// extractCostTableRows() can decode `.cost-table` price cells the same way check
// 20 already decodes FAQ/ai-block prose — see check 25's docblock (~line 456) for
// the &ndash; coverage gap this closes.
const decodeEntities = (s) => s
  .replace(/&ndash;/g, '–').replace(/&#8211;|&#x2013;/gi, '–')
  .replace(/&mdash;/g, '—').replace(/&#8212;|&#x2014;/gi, '—')
  .replace(/&nbsp;/g, ' ').replace(/&#36;/g, '$').replace(/&amp;/g, '&');
const CONNECT = '(?:to|and|–|-)';
// Any two-number dollar range, e.g. "$100 to $350", "$120-$450", "$230 to $490+".
const RANGE_SRC = `\\$([\\d,]+)\\s*${CONNECT}\\s*\\$([\\d,]+)\\+?`;
const RANGE_RE = new RegExp(RANGE_SRC, 'g');
// Sanctioned escape hatch, PR #696: "The one exception above that range is X, which runs $A-$B."
const EXCEPTION_RE = new RegExp(`The one exception above that range is[^.]*?${RANGE_SRC}`, 'g');

// Extracts FAQPage JSON-LD answer text and `.ai-block p` and `.service-area p` prose from a page's raw
// HTML. FAQ answers are read from JSON-LD (already plain text, and kept in sync
// with the visible accordion by faq-jsonld-parity), so no tag-stripping is
// needed there.
function extractFaqAiBlocks(content) {
  const blocks = [];
  for (const m of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let parsed; try { parsed = JSON.parse(m[1]); } catch { continue; } // jsonld-valid reports parse errors
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== 'object') return;
      if (node['@type'] === 'FAQPage' && Array.isArray(node.mainEntity)) {
        for (const q of node.mainEntity) {
          const a = q && q.acceptedAnswer;
          // `name` (the question) is carried alongside `text` (the answer) so
          // check 25 can test premium/brand scoping against the QUESTION only,
          // the block's own topic, rather than the whole answer body, which
          // may mention a premium brand only as a trailing disclaimer that
          // does not re-scope an earlier, unrelated sentence.
          if (a && typeof a.text === 'string') blocks.push({ label: 'FAQ answer', text: a.text, name: typeof q.name === 'string' ? q.name : '' });
        }
      }
      for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v);
    };
    walk(parsed);
  }
  for (const m of content.matchAll(/<div\b[^>]*\bclass="[^"]*\bai-block\b[^"]*"[^>]*>([\s\S]*?)<\/div>/g)) {
    for (const p of m[1].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
      const text = p[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
      blocks.push({ label: 'AI answer block', text });
    }
  }
  // `.service-area` sections on redesigned hubs (2026-10-29 pilot) carry the AI
  // answer block as plain <p> prose, so they are scanned the same way.
  for (const m of content.matchAll(/<section\b[^>]*\bclass="[^"]*\bservice-area\b[^"]*"[^>]*>([\s\S]*?)<\/section>/g)) {
    for (const p of m[1].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
      const text = p[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
      blocks.push({ label: 'AI answer block', text });
    }
  }
  // Second AI-answer surface, widened 2026-09-03 (P6-24 Slice A-2 item 3): the
  // 70 `class="callout-blue"` blocks live in articles/ and carry the SAME class
  // of "quick answer" prose the FAQ/`.ai-block` scan already covers, but were
  // never scanned, which is how a "$150 to $600" claim survived on
  // article-gas-vs-electric-range-repair-cost-orange-county.html while its FAQ
  // three sections down said "$100 to $600" (found in review of #744). Unlike
  // `.ai-block`, every live callout-blue div puts its text directly inside the
  // div (a leading `<strong>` label, then prose) with no nested `<p>` at all
  // (confirmed by scanning all 75 live instances across the 70 files), so a
  // div with no `<p>` children is treated as one block, matching `.ai-block`'s
  // per-`<p>` behavior for the (currently nonexistent) case where a future
  // callout-blue div does nest paragraphs.
  for (const m of content.matchAll(/<div\b[^>]*\bclass="[^"]*\bcallout-blue\b[^"]*"[^>]*>([\s\S]*?)<\/div>/g)) {
    const paras = [...m[1].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(p => p[1]);
    const rawTexts = paras.length ? paras : [m[1]];
    for (const raw of rawTexts) {
      const text = raw.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
      blocks.push({ label: 'AI answer block (callout-blue)', text });
    }
  }
  return blocks;
}

// ── Check 20: umbrella-range ──────────────────────────────────────────────────
// Inside a single FAQ answer (or a single .ai-block <p> of AI-answer-block
// prose), a "governing" summary range must actually bound every other dollar
// range itemized in the same block. Found live on 11 cost-hub FAQ/AI-answer
// blocks (branch fix/cost-hub-price-contradictions, 2026-08-16): e.g. "Most
// washing machine repairs in Orange County run between $120 and $450 all-in ...
// The big two, a drive motor or a control board, reach $230 to $490" told the
// reader two different ceilings in one paragraph.
//
// SCOPE, deliberately narrow: only FAQPage JSON-LD answer text, `.ai-block p`
// and `.service-area p` prose, and `.callout-blue` prose (widened 2026-09-03, P6-24 Slice A-2 item 3)
// are scanned. FAQ answers are read from JSON-LD (already plain text, and
// kept in sync with the visible accordion by faq-jsonld-parity), so no
// tag-stripping is needed there.
//
// GOVERNING-RANGE DETECTION was tightened across three rounds against real
// corpus false positives (see below); a naive "first verb-shaped range wins"
// implementation produced 53 flags across 25 files this branch never touched,
// almost all genuinely not the same defect:
//
// ROUND 1 finding: a governing range must be BOTH the first dollar range in the
// block AND verb-shaped (run/runs/land/lands/fall/falls/cost/costs, optional
// "between", range immediately after). Two real blocks (gas-vs-electric-range's
// gas FAQ, sub-zero-repair-cost's compressor FAQ) itemize per-part prices FIRST
// and only add a "most jobs run/fall $X-$Y" sentence near the end: a trailing
// "typical total", not a bounding claim on what came before it. When the first
// range in a block is not verb-shaped, the block is skipped.
//
// ROUND 2 finding: verb-shaped plus first-range still was not enough. The
// dominant false-positive shape sitewide is a single compound sentence that
// distributes ONE verb across a comma-joined list of named parts, each with its
// own price ("Typical GE repairs run $250 to $480 FOR a refrigerator control
// board, $180 to $360 FOR an ice-maker..."), where the first range prices only
// the first named part, not "typical GE repairs" as a whole, despite matching
// the verb-shape test. A second, unrelated shape stacks two independent topics
// in one JSON-LD answer (a combined "washer + dryer" FAQ, or a 7-appliance
// AI-answer-block paragraph), where the second topic's own umbrella statement
// gets wrongly checked against the first topic's ceiling. Two structural
// (non-hardcoded) rules close both:
//   (a) the governing candidate's OWN sentence (bounded by the nearest '.' on
//       either side) must contain exactly that ONE range. A parallel "for X, for
//       Y" list or a combined multi-topic sentence always has more than one
//       range in the same sentence and is rejected.
//   (b) the governing candidate's subject (the text between the sentence start
//       and the verb) must name "repair(s)" within its first 40 characters: the
//       true grammatical subject, not a trailing appositive. This is what every
//       confirmed umbrella statement in this corpus shares ("Most X repairs...",
//       "[Appliance] repair in [City]..."), and what disqualifies "A bake
//       igniter replacement, the most common Wolf oven no-heat repair, runs
//       $250 to $450" (the word "repair" is there, but 65 characters in, as an
//       aside on a SPECIFIC part, not the sentence's subject).
//   (c) once a valid governing range is found, a LATER sentence whose own
//       subject also names "repair(s)" near its start marks a new topic (e.g. a
//       combined washer+dryer answer). Checking stops at that boundary; ranges
//       from that point on are this rule's blind spot, not a violation. Side
//       effect, noted rather than hidden: an ordinary itemized clause that
//       happens to reuse the word "repairs" ("Mid-range repairs like a heating
//       element... run $130 to $250") also trips this boundary, so a couple of
//       genuine same-shape violations on untouched files
//       (article-dryer-repair-cost-orange-county.html,
//       article-washer-repair-irvine.html) stop being checked past that point.
//       This is an accepted, documented coverage loss, not a deliberate
//       exemption for those two files.
//
// ROUND 3 finding: only the UPPER bound is enforced (see the check body). A
// sub-item priced below the governing floor is not the "reader gets two
// ceilings" contradiction this check targets, it is a typical/median statement
// legitimately admitting a cheaper outlier. Flagging lower-bound undershoots
// produced a false positive on pages/washer-repair-cost-orange-county.html, a
// file this branch DID fix, on a $100-$220 sub-range that was never touched by
// the fix (present, unchanged, in both the pre-fix and current text). The same
// round widened the premium/brand-scope exemption to match the word "premium"
// itself, not just the five named brands, and to look both before AND after the
// range: this closed the one remaining flag on article-repair-replace.html
// ("Refrigerators tend to be more expensive ($200 to $700, higher for premium
// brands)"), a genuine premium-tier segmentation per seo-content.md's own
// brand-tier system.
//
// Net result: zero flags across the full corpus today. The (b)/(c) coverage
// loss noted above still stands as a real, documented gap on the two named
// files; a future pass that finds a sharper distinguishing signal (or fixes
// those files outright) can restore full coverage there without weakening
// anything this check currently enforces.
//
// Two exemptions are structural, not textual, matching .claude/skills/seo-content/SKILL.md
// and the PR #696 precedent:
//   1. The sanctioned escape hatch: "The one exception above that range is
//      [item], which runs $X-$Y." is stripped out BEFORE governing-range
//      detection, so its own range can never be mistaken for the umbrella, and
//      it is never checked against one.
//   2. Premium/brand-scoped segmentation: a range whose 80 characters of leading
//      context name a premium brand (Sub-Zero, Wolf, Viking, Thermador, Miele)
//      is deliberate segmentation, not a violation.
// Bare single figures ($99 diagnostic fee, the $49 additional-unit line) never
// match the two-number range pattern below, so they are excluded automatically
// without a dedicated rule for them.
//
// DEBUG: `--file <path>` restricts the scan to exactly one file (which may live
// outside the repo, e.g. a scratch fixture), same as check 25's flag, for
// adversarially proving the check fails on a broken copy without touching a
// real page. Only honored in this check.
if (run('umbrella-range')) {
  checked['umbrella-range'] = { files: 0, blocks: 0, governingRanges: 0, rangesChecked: 0 };

  const ur_fileArgIdx = process.argv.indexOf('--file');
  const ur_fileArgVal = ur_fileArgIdx !== -1 ? process.argv[ur_fileArgIdx + 1] : null;
  if (ur_fileArgIdx !== -1 && (!ur_fileArgVal || ur_fileArgVal.startsWith('--') || !fs.existsSync(ur_fileArgVal))) {
    console.error('usage: node test/content-integrity.js umbrella-range --file <path-to-html>  (the path must exist)');
    process.exit(2);
  }
  const ur_debugFile = ur_fileArgVal;
  const ur_filesToScan = ur_debugFile ? [ur_debugFile] : allHtml;
  const ur_relOrPath = (p) => (ur_debugFile ? p : rel(p));

  // num, CONNECT, RANGE_SRC, RANGE_RE, EXCEPTION_RE and extractFaqAiBlocks() are
  // hoisted above (shared with check 25, faq-cost-table-parity), see the
  // "Shared dollar-range helpers" block just before this check.
  // Verb-anchored "governing" shape: the range must sit immediately after the verb
  // (an optional "between" is the only filler allowed).
  const GOVERN_RE = new RegExp(`\\b(?:run|runs|land|lands|fall|falls|cost|costs)\\s+(?:between\\s+)?${RANGE_SRC}`, 'gi');
  // ROUND 3 finding: seo-content.md's own brand-tier system treats "premium" as a
  // defined tier, not just the 5 brand names spelled out. One remaining block
  // (article-repair-replace.html) scopes a higher refrigerator range with
  // "...higher for premium brands)" rather than naming a specific brand, and a
  // LATER sentence in the same block ("Premium appliances like Sub-Zero or Viking
  // usually run higher...") confirms the same segmentation. Matching "premium" as
  // a word, in a window that looks BOTH before and after the range (not only
  // before), closes this without a file-specific carve-out.
  const SCOPE_RE = /\b(Sub-Zero|Wolf|Viking|Thermador|Miele|premium)\b/i;
  const REPAIR_WORD = /\brepairs?\b/i;
  const SUBJECT_WINDOW = 40; // "repair(s)" must appear this close to the sentence start to count as the true subject, not a trailing aside

  for (const filePath of ur_filesToScan) {
    const content = fs.readFileSync(filePath, 'utf8');
    const blocks = extractFaqAiBlocks(content);
    if (!blocks.length) continue;
    checked['umbrella-range'].files++;

    for (const { label, text } of blocks) {
      checked['umbrella-range'].blocks++;

      // Carve the sanctioned exception clause(s) out first, both so their range
      // is never picked up as the governing range and so they are never checked
      // against one.
      const clean = text.replace(EXCEPTION_RE, ' ');

      RANGE_RE.lastIndex = 0;
      const firstRange = RANGE_RE.exec(clean);
      if (!firstRange) continue; // no dollar range in this block at all

      // Collect every verb-anchored ("governing-shaped") match in the block, each
      // annotated with whether its OWN sentence carries just that one range (not
      // a parallel "for X, for Y" list or a second stacked topic) and whether its
      // subject names "repair(s)" near the start (the true grammatical subject,
      // not a trailing aside on one named part). See the ROUND 2 note above.
      GOVERN_RE.lastIndex = 0;
      const candidates = [];
      let gm;
      while ((gm = GOVERN_RE.exec(clean))) {
        const dollarIndex = gm.index + gm[0].indexOf('$');
        const sentenceStart = clean.lastIndexOf('.', dollarIndex) + 1;
        const periodAfter = clean.indexOf('.', dollarIndex);
        const sentenceEnd = periodAfter === -1 ? clean.length : periodAfter;
        const subject = clean.slice(sentenceStart, dollarIndex);
        const ownSentenceRangeCount = (clean.slice(sentenceStart, sentenceEnd).match(new RegExp(RANGE_SRC, 'g')) || []).length;
        candidates.push({
          dollarIndex,
          A: num(gm[1]), B: num(gm[2]),
          hasSubjectRepair: REPAIR_WORD.test(subject.slice(0, SUBJECT_WINDOW)),
          singleRangeSentence: ownSentenceRangeCount === 1,
        });
      }

      const gov = candidates.find(c => c.dollarIndex === firstRange.index && c.hasSubjectRepair && c.singleRangeSentence);
      if (!gov) continue; // no reliable umbrella in this block; see docblock

      const { B, dollarIndex: govDollarIndex } = gov; // only the ceiling (B) is enforced; see below
      checked['umbrella-range'].governingRanges++;

      // A later governing-shaped statement whose subject ALSO names "repair(s)"
      // marks a new topic (e.g. a combined washer+dryer FAQ answer, or an
      // AI-block that walks appliance after appliance). Stop checking there.
      const boundary = candidates.find(c => c.dollarIndex > govDollarIndex && c.hasSubjectRepair);
      const limit = boundary ? boundary.dollarIndex : clean.length;

      RANGE_RE.lastIndex = 0;
      let m;
      while ((m = RANGE_RE.exec(clean))) {
        if (m.index === govDollarIndex) continue; // the governing range itself
        if (m.index >= limit) break; // past the topic boundary, not this rule's to check
        // Looks both before AND after the range: a scoping cue sometimes trails
        // the figure ("$200 to $700, higher for premium brands") rather than
        // leading it, and a naive "before only" window misses that.
        const context = clean.slice(Math.max(0, m.index - 100), Math.min(clean.length, m.index + m[0].length + 80));
        if (SCOPE_RE.test(context)) continue; // premium/brand-scoped segmentation
        checked['umbrella-range'].rangesChecked++;
        // Only the UPPER bound matters: the defect this check exists for is a
        // reader being quoted a ceiling and then handed a bigger number later in
        // the same paragraph ("$490 exceeds the $450 umbrella"). A sub-item
        // priced BELOW the governing floor is not that contradiction, it is a
        // typical/median statement legitimately admitting a cheaper outlier
        // (found live on pages/washer-repair-cost-orange-county.html, a file
        // this branch DID touch: "typically costs $120-$450 ... straightforward
        // fixes ... fall in the $100-$220 range": $100 undercuts the $120 floor
        // in both the pre-fix and current text, and was never part of what this
        // branch changed. Flagging lower-bound undershoots produced that false
        // positive on a file this check must be clean on).
        const y = num(m[2]);
        if (y > B) {
          const snippet = clean.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ').trim();
          issues.push(`[UMBRELLA-RANGE] ${ur_relOrPath(filePath)} (${label}): $${m[1]} to $${m[2]} exceeds the governing $${gov.A} to $${gov.B} ceiling stated in the same block ("...${snippet}...")`);
        }
      }
    }
  }
}

// ── Check 21: srcset-width ──────────────────────────────────────────────────
// Every `srcset="…"` (and `imagesrcset="…"`, the same attribute on
// `<link rel="preload" as="image">`) candidate of the form "<url> <N>w" must
// declare the image's REAL intrinsic pixel width — decoded from the file's own
// header, not copied from a filename and not eyeballed. An overstated
// descriptor (a file honestly 600px wide labeled "-800w") tells the browser a
// too-small file can fill a larger slot, so it gets picked for a retina
// display and the job-photo galleries this site leans on for trust render
// soft; an understated descriptor wastes bytes the page already paid to
// download.
//
// This exact defect class was found, half-fixed, and re-found at 5x scale
// across THREE separate audits before this check existed, because every pass
// fixed the instances in front of it and none of them added a gate:
// 2026-08-11 recorded 4 files; a 2026-08-16 full-site scan (branch
// fix/srcset-width-descriptors) found 22 files across 42 occurrences —
// several of them files whose own NAME claims a width ("-800w.webp") the
// header disagrees with, e.g. completed-repair-range-viking-mission-viejo-
// 800w.webp is actually 600px wide. A lying filename is a distinct problem
// from a lying descriptor (the fix is a rename + re-export, not a text edit),
// and is called out separately wherever this check finds one.
//
// Decodes WebP (all three sub-formats: lossy `VP8 `, lossless `VP8L`,
// extended `VP8X`), PNG (IHDR) and JPEG (SOF0/1/2/9/10/11) headers directly —
// pure Node, no new dependency, no shelling out to a binary. `x` density
// descriptors and SVG sources carry no pixel-width claim to check, so they are
// skipped — but COUNTED in the summary rather than silently dropped, per the
// same "no silent skip" discipline as the rest of this file. A referenced file
// that does not exist, an unrecognized srcset candidate shape, or a header
// this decoder cannot parse all fail LOUDLY as issues: a silent skip is
// exactly how this defect class survived three prior audits.
if (run('srcset-width')) {
  checked['srcset-width'] = {
    files: 0, entries: 0, checkedEntries: 0, mismatches: 0,
    skippedDensity: 0, skippedSvg: 0, skippedRemote: 0, skippedImplicit1x: 0,
  };

  // Pure-Node intrinsic-width decoder. Returns a pixel width, or null if the
  // header is not one of the three formats this site ships (WebP/PNG/JPEG) or
  // is too short/malformed to read.
  function decodeIntrinsicWidth(buf) {
    // WebP: "RIFF"....'WEBP' container, then one of three sub-formats.
    if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
      const fourcc = buf.toString('ascii', 12, 16);
      if (fourcc === 'VP8 ') {
        // Lossy: chunk payload starts at offset 20 (3-byte frame tag + 3-byte
        // start code 0x9d 0x01 0x2a), then a 14-bit little-endian width at 26.
        return buf.readUInt16LE(26) & 0x3fff;
      }
      if (fourcc === 'VP8L') {
        // Lossless: 1-byte signature (0x2f) at 20, then a bit-packed 14-bit
        // width across the low bits of bytes 21-22, stored as (real width - 1).
        return 1 + (((buf[22] & 0x3f) << 8) | buf[21]);
      }
      if (fourcc === 'VP8X') {
        // Extended: 1-byte flags + 3 reserved bytes at 20-23, then a 24-bit
        // little-endian canvas width at 24-26, stored as (real width - 1).
        return 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      }
      return null;
    }
    // PNG: 8-byte signature, then the IHDR chunk (4-byte length + 4-byte type
    // + 4-byte big-endian width, starting at offset 16).
    if (buf.length >= 24 && buf.toString('hex', 0, 8) === '89504e470d0a1a0a') {
      return buf.readUInt32BE(16);
    }
    // JPEG: walk markers to the first Start-Of-Frame segment. SOF0/1/2/9/10/11
    // (baseline, extended/progressive, arithmetic-coded) all share the same
    // width offset; 0xC4 (DHT), 0xC8 (JPG reserved) and 0xCC (DAC) fall inside
    // the 0xC0-0xCF range but are NOT SOF markers and must be excluded.
    if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset < buf.length - 1) {
        if (buf[offset] !== 0xff) { offset++; continue; }
        // A marker may legally be preceded by a RUN of 0xFF fill bytes (some
        // encoders emit them), so the marker is the first non-0xFF byte after
        // the run — not unconditionally buf[offset + 1]. Reading that byte
        // blind mistakes 0xFF for the marker and then reads a segment length
        // out of unrelated data, which walks the parser into garbage and can
        // return a plausible-looking WRONG width instead of null. That is the
        // one failure shape this whole check exists to rule out, so it is
        // handled even though the site ships no JPEG in a srcset today.
        // 0xFF00 is a stuffed byte inside entropy data, never a marker.
        let m = offset + 1;
        while (m < buf.length && buf[m] === 0xff) m++;
        if (m >= buf.length) break;
        const marker = buf[m];
        if (marker === 0x00) { offset = m + 1; continue; }
        // Standalone markers: no length field follows.
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) { offset = m + 1; continue; }
        if (m + 2 >= buf.length) break;
        const segLen = buf.readUInt16BE(m + 1);
        const isSOF = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
        if (isSOF) {
          if (m + 7 >= buf.length) return null;
          return buf.readUInt16BE(m + 6);
        }
        if (segLen < 2) return null;   // malformed: a length field counts itself
        offset = m + 1 + segLen;
      }
      return null;
    }
    return null; // not a recognized WebP/PNG/JPEG header
  }

  // resolved absolute path -> decoded width (or null) — decode each file once
  // even though the same image is referenced from many pages.
  const widthCache = new Map();
  const DENSITY_RE = /^\d*\.?\d+x$/i;
  const WIDTH_RE = /^(\d+)w$/;

  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    const fileDir = path.dirname(filePath);
    let fileHasAttr = false;

    // Both quote styles. The site writes double quotes throughout today, but a
    // double-quote-only pattern would skip a single-quoted srcset in SILENCE,
    // which is the one failure mode this check exists to rule out.
    for (const m of content.matchAll(/\b(?:srcset|imagesrcset)\s*=\s*(["'])([\s\S]*?)\1/g)) {
      fileHasAttr = true;
      const lineNo = content.slice(0, m.index).split('\n').length;
      const candidates = m[2].split(',').map(s => s.trim()).filter(Boolean);

      for (const cand of candidates) {
        checked['srcset-width'].entries++;
        const parts = cand.split(/\s+/);
        const url = parts[0];
        const descriptor = parts[1];

        // A candidate is a URL plus AT MOST one descriptor. A URL cannot contain
        // an unescaped space, so a third token means the attribute is malformed
        // (usually a missing comma, which silently merges two candidates into
        // one and drops a real image from the set). Reading only parts[0..1]
        // would let that pass unseen, which contradicts this check's own
        // fail-loudly rule. Raised by Copilot in review of #745.
        if (parts.length > 2) {
          issues.push(`[SRCSET-WIDTH] ${rel(filePath)}:${lineNo} — "${cand}" has ${parts.length} whitespace-separated tokens; a candidate is "<url>" or "<url> <descriptor>". Check for a missing comma between candidates.`);
          continue;
        }

        if (/^(?:https?:)?\/\//.test(url) || url.startsWith('data:')) {
          checked['srcset-width'].skippedRemote++;
          continue;
        }
        // A bare URL with no descriptor at all is valid srcset syntax — an
        // implicit "1x" (HTML spec: a candidate with no descriptor is treated
        // as 1x). It carries no pixel-width claim to check, same as an
        // explicit x-descriptor, so it is skipped and counted, not treated as
        // malformed.
        if (parts.length === 1) {
          checked['srcset-width'].skippedImplicit1x++;
          continue;
        }
        if (descriptor && DENSITY_RE.test(descriptor)) {
          checked['srcset-width'].skippedDensity++;
          continue;
        }
        if (/\.svg$/i.test(url)) {
          checked['srcset-width'].skippedSvg++;
          continue;
        }
        const widthMatch = descriptor && descriptor.match(WIDTH_RE);
        if (!widthMatch) {
          issues.push(`[SRCSET-WIDTH] ${rel(filePath)}:${lineNo} — "${cand}" is not a recognized srcset candidate (expected "<url> <N>w" or "<url> <N>x"); failing loudly instead of silently skipping.`);
          continue;
        }
        const declared = parseInt(widthMatch[1], 10);

        // Site-absolute ("/images/…") resolves from the repo root; everything
        // else resolves relative to the HTML file's OWN directory, matching how
        // the browser resolves it.
        const resolved = url.startsWith('/') ? path.join(root, url.slice(1)) : path.resolve(fileDir, url);

        if (!fs.existsSync(resolved)) {
          issues.push(`[SRCSET-WIDTH] ${rel(filePath)}:${lineNo} — ${url} does not exist on disk (resolved to ${rel(resolved)}).`);
          continue;
        }

        let decoded = widthCache.get(resolved);
        if (decoded === undefined) {
          decoded = decodeIntrinsicWidth(fs.readFileSync(resolved));
          widthCache.set(resolved, decoded);
        }
        if (decoded === null) {
          issues.push(`[SRCSET-WIDTH] ${rel(filePath)}:${lineNo} — ${url} could not be decoded (unrecognized or malformed WebP/PNG/JPEG header at ${rel(resolved)}).`);
          continue;
        }

        checked['srcset-width'].checkedEntries++;
        if (decoded !== declared) {
          checked['srcset-width'].mismatches++;
          issues.push(`[SRCSET-WIDTH] ${rel(filePath)}:${lineNo} — ${url} declares ${declared}w but the file is actually ${decoded}px wide.`);
        }
      }
    }
    if (fileHasAttr) checked['srcset-width'].files++;
  }
}

// ── Check 22: area-served-parity ────────────────────────────────────────────
// Any page that renders a city-card grid (a `class="city-card…"` anchor with a
// `.city-name` div inside) must agree with itself: every rendered city needs a
// matching `"City, CA"` entry in that same page's LocalBusiness `areaServed`
// JSON-LD, and every `areaServed` entry needs a matching card, EXCEPT entries
// ending in `County, CA` — those are region-level and card-less by design.
// Added 2026-08-17 after pages/service-areas.html was found naming San
// Clemente, Aliso Viejo, Cypress, and Placentia in its visible lede, its FAQ
// JSON-LD, AND its own city-card grid, while omitting all four from
// `areaServed` — the page told human readers it serves them and told
// Google/LLMs it does not. `areaServed` is parsed with JSON.parse over the
// page's `<script type="application/ld+json">` blocks (not regexed out of raw
// HTML), matching the gallery-parity idiom above, so a hand-wrapped multi-line
// array or a reordered field never confuses this check. Auto-detects target
// pages rather than hardcoding a path, so a future page that grows a
// city-card grid is covered on arrival.
if (run('area-served-parity')) {
  checked['area-served-parity'] = { pages: 0, cities: 0 };

  const CITY_NAME_RE = /<div class="city-name">([^<]+)<\/div>/g;

  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');

    // Qualification: at least one rendered `<div class="city-name">…</div>`
    // on the page — deliberately NOT gated on an anchor wrapper. An earlier
    // version required a `.city-card…` anchor around the div, on the theory
    // that plain `.city-card--info` cards (Whittier, Downey: no dedicated hub
    // page yet) were the only non-anchor case to worry about. That gate had
    // a silent no-op: converting every anchor card to a plain
    // `<div class="city-card city-card--info">` (all 45 `.city-name` divs
    // still rendered) made zero pages qualify, so the check exited 0 on a
    // page it exists to protect. Qualifying on `.city-name` alone is
    // strictly broader and removes that false-negative path; the
    // `cardNames.length` guard below still no-ops on any page with zero
    // city-name divs. Verified 2026-08-17: `class="city-name"` appears
    // nowhere else in the repo, so this cannot pull unrelated pages into
    // scope today.
    const cardNames = [...content.matchAll(CITY_NAME_RE)].map(m => m[1].trim());
    if (!cardNames.length) continue;

    const areaServed = [];
    for (const m of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed; try { parsed = JSON.parse(m[1]); } catch { continue; }
      const walk = (node) => {
        if (Array.isArray(node)) return node.forEach(walk);
        if (!node || typeof node !== 'object') return;
        const t = node['@type'];
        const isLocalBusiness = t === 'LocalBusiness' || (Array.isArray(t) && t.includes('LocalBusiness'));
        if (isLocalBusiness && node.areaServed) {
          const entries = Array.isArray(node.areaServed) ? node.areaServed : [node.areaServed];
          for (const e of entries) {
            if (typeof e === 'string') areaServed.push(e);
            else if (e && typeof e === 'object' && typeof e.name === 'string') areaServed.push(e.name);
          }
        }
        for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v);
      };
      walk(parsed);
    }

    checked['area-served-parity'].pages++;
    checked['area-served-parity'].cities += cardNames.length;

    // A qualifying page that renders city cards but declares no
    // LocalBusiness areaServed at all: report ONE clear failure instead of
    // one near-identical [AREA-SERVED] line per card (45 lines of noise for
    // service-areas.html). This is the failure path the widened
    // qualification above newly exposes — it must not pass silently either.
    if (areaServed.length === 0) {
      issues.push(`[AREA-SERVED] ${rel(filePath)} — renders ${cardNames.length} city card(s) but declares no LocalBusiness areaServed array.`);
      continue;
    }

    const norm = s => s.trim().toLowerCase();
    const areaServedNorm = areaServed.map(norm);

    for (const name of new Set(cardNames)) {
      const expected = norm(`${name}, CA`);
      if (!areaServedNorm.includes(expected)) {
        issues.push(`[AREA-SERVED] ${rel(filePath)} — renders a "${name}" city card but "${name}, CA" is missing from the LocalBusiness areaServed JSON-LD.`);
      }
    }

    const cardNamesNorm = new Set(cardNames.map(norm));
    // No city is parked any more (owner 2026-12-08), so every city entry in areaServed must have a
    // matching card; only region-level "<County>, CA" entries are card-less by design.
    for (const entry of new Set(areaServed)) {
      const trimmed = entry.trim();
      if (/county,\s*ca$/i.test(trimmed)) continue;   // region-level, card-less by design
      const cityPart = (trimmed.match(/^(.*),\s*CA$/i) || [null, trimmed])[1];
      if (!cardNamesNorm.has(norm(cityPart))) {
        issues.push(`[AREA-SERVED] ${rel(filePath)} — areaServed lists "${entry}" but no matching city card is rendered on the page.`);
      }
    }
  }
}

// ── Check 23: hero-preload ───────────────────────────────────────────────────
// Every page whose inline CSS declares a hero image on `.hub-hero-bg` (either
// the `background-image: url(...)` longhand or the `background: ... url(...)`
// shorthand) must carry a matching `<link rel="preload" as="image">` in
// `<head>` — the browser's preload scanner cannot discover an image
// referenced only from CSS, so without an explicit hint the hero image loads
// late and hurts LCP. AGENTS.md ("CSS background-image heroes") has required
// this since the hub-hero-bg pattern shipped; only the manual
// scripts/add-hero-preload.mjs backfill enforced it, and nothing in test/
// verified the rule held going forward. Added 2026-08-19 after
// pages/services.html was found regressed: its `.hub-hero-bg` rule loads
// ../images/hero-homepage.webp, but its only `rel="preload"` is for
// shared.css. Resolves both the CSS `url()` and the preload `href` against
// the page's OWN directory (matching how the browser resolves each), so two
// different relative paths that point at the same file compare equal, and
// two different files that merely share a filename do not.
//
// WIDENED 2026-08-20 (fix-round-1 review, two silent-false-negative gaps,
// both latent — zero live pages hit either today):
//   - Scans EVERY `.hub-hero-bg { ... }` block on the page, not just the
//     first. A page is free to declare it twice (a base rule plus a
//     `@media` override carrying a different mobile image), and the old
//     single `content.match` silently never looked at the second block, so
//     a missing preload for a media-query hero image would have reported
//     clean.
//   - Matches the `background: ... url(...)` shorthand as well as the
//     `background-image:` longhand. The old regex required the longhand
//     property literally, so a shorthand-written rule produced no match at
//     all and was `continue`d past: not flagged AND not even counted in
//     `checked['hero-preload'].files`, silently understating coverage in
//     the summary line while claiming a clean run.
//
// WIDENED AGAIN 2026-08-20 (fix-round-2, whole-PR review, three more
// silent-false-negative gaps — the first two latent, confirmed by grepping
// the repo):
//   - A SECOND (or later) url() inside one shorthand declaration — e.g.
//     `background: url('a.webp'), url('b.webp');` — was never seen, because
//     matching was anchored to one `background(-image)?:` prefix per url().
//   - A selector list or pseudo-element sharing the rule — e.g.
//     `.hub-hero-bg::before { ... }` or `.hub-hero-bg, .other-hero { ... }`
//     — matched NOTHING against the old `\.hub-hero-bg\s*\{` anchor
//     (required `.hub-hero-bg` immediately followed by `{`), so the whole
//     page was skipped: not counted, not flagged.
//   Fixed together by dropping the property-name anchor entirely: find every
//   `.hub-hero-bg` occurrence at a genuine class-selector boundary (the
//   literal substring guarantees a `.` immediately precedes it; the
//   `(?![\w-])` lookahead after it rejects `.hub-hero-bg-overlay` /
//   `.hub-hero-bg-mobile` — a real different class, not this one), walk
//   forward to that rule's own `{...}` body (bailing out if a `}` is hit
//   before any `{`, meaning the text sits inside some OTHER rule's
//   declaration value rather than in selector position), and pull EVERY
//   url() out of that body regardless of which property carries it or how
//   many appear. TRADE-OFF, accepted deliberately: a `.hub-hero-bg` rule
//   that uses url() for something other than the hero photo (a mask, a
//   cursor) would now also be demanded to carry a preload for it. That
//   fails LOUD — a human sees the failure and fixes the check or the rule —
//   which is the direction this check must err in; it is not a silent gap.
//   - KNOWN LIMITATION, NOT fixed here and not fixable by a regex scanner:
//     `background-image: var(--hero-img)` (the actual url() living inside a
//     CSS custom property declared elsewhere) is invisible to this check —
//     resolving a var() indirection needs a real CSS parser/cascade, not a
//     text scan. A page relying on that pattern is silently uncovered by
//     this check. Stated here on purpose rather than left implicit: a
//     stated limitation is honest, a silent one is the bug this check
//     exists to avoid being.
//
// Every distinct image URL found across all of a page's `.hub-hero-bg`
// rules resolves against its own preload `<link>`. A page is counted in
// `checked['hero-preload'].files` only when at least one image URL was
// found; a `.hub-hero-bg` rule that only repositions/resizes an
// already-declared background (no url() of its own) contributes nothing
// and is not an error — that is legitimate CSS, not a missing hero image.
if (run('hero-preload')) {
  checked['hero-preload'] = { files: 0, v2: 0 };
  // `<section class="v2-hero">` as a class TOKEN (not v2-hero-grid / v2-hero-photo).
  const V2_HERO_SECTION_RE = /<section\b[^>]*\bclass="(?:[^"]*\s)?v2-hero(?:\s[^"]*)?"/;

  // Boundary-matched: the literal ".hub-hero-bg" substring is only ever
  // preceded by the class selector's own leading ".", and the lookahead
  // rejects a longer class name that merely starts with these characters
  // (".hub-hero-bg-overlay" must NOT count as ".hub-hero-bg").
  const HUB_HERO_SELECTOR_RE = /\.hub-hero-bg(?![\w-])/g;
  // Any url(...) anywhere inside the matched rule's body — deliberately not
  // anchored to a `background`/`background-image` property name; see the
  // trade-off note above.
  const URL_RE = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;
  const PRELOAD_LINK_RE = /<link\b[^>]*>/g;

  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');

    // Every distinct image URL across every .hub-hero-bg rule on this page.
    const imageUrls = new Set();
    for (const hit of content.matchAll(HUB_HERO_SELECTOR_RE)) {
      const openBrace = content.indexOf('{', hit.index);
      const closeBraceBeforeOpen = content.indexOf('}', hit.index);
      if (openBrace === -1) continue;
      // A `}` reached before any `{` means this occurrence of the text sat
      // inside some OTHER rule's declaration value, not in selector
      // position — skip it rather than mis-scanning the wrong rule's body.
      if (closeBraceBeforeOpen !== -1 && closeBraceBeforeOpen < openBrace) continue;
      const bodyClose = content.indexOf('}', openBrace + 1);
      if (bodyClose === -1) continue;
      const body = content.slice(openBrace + 1, bodyClose);
      for (const m of body.matchAll(URL_RE)) imageUrls.add(m[1]);
    }
    const isV2 = V2_HERO_SECTION_RE.test(content);
    if (!imageUrls.size && !isV2) continue;

    checked['hero-preload'].files++;
    const fileDir = path.dirname(filePath);

    // Only <head> counts — a preload hint elsewhere on the page (there isn't
    // one today) shouldn't satisfy this check.
    const headMatch = content.match(/<head\b[^>]*>([\s\S]*?)<\/head>/);
    const headContent = headMatch ? headMatch[1] : content;

    // v2 hub template: the hero is a <picture> in `.v2-hero-photo`, not a CSS
    // background. See the v2 note in the docblock above.
    if (isV2) {
      checked['hero-preload'].v2++;
      const attr = (tag, name) => { const a = tag.match(new RegExp(`\\s${name}="([^"]*)"`)); return a ? a[1] : null; };
      const parseSet = (srcset) => srcset.split(',').map(s => s.trim()).filter(Boolean).map(s => {
        const [u, d] = s.split(/\s+/);
        return { abs: path.resolve(fileDir, u), w: parseInt(d, 10) || 0, u };
      });
      const fig = content.match(/<figure\b[^>]*\bclass="[^"]*\bv2-hero-photo\b[^"]*"[^>]*>([\s\S]*?)<\/figure>/);
      const pic = fig && fig[1].match(/<picture\b[^>]*>([\s\S]*?)<\/picture>/);
      const srcTag = pic && (pic[1].match(/<source\b[^>]*>/g) || []).find(t => attr(t, 'type') === 'image/webp' && attr(t, 'srcset'));
      const imgTag = pic && pic[1].match(/<img\b[^>]*>/);
      // A deliberately text-only hero (`v2-hero--plain`, the Service Areas page) has no photo to preload. The
      // modifier is honoured only when the page has no `.v2-hero-photo` anywhere, so it cannot be used to skip
      // the preload rule on a hero that does carry a photo.
      const plainHero = /<section\b[^>]*\bclass="(?:[^"]*\s)?v2-hero--plain(?:\s[^"]*)?"/.test(content);
      const hasPhoto = /\bclass="(?:[^"]*\s)?v2-hero-photo(?:\s[^"]*)?"/.test(content);
      // The plain hero's own content (it has no nested <section>, so the first </section> closes it): a bare
      // <img> or <picture> dropped straight into it carries no .v2-hero-photo class but is still a hero image.
      // Inline <svg> icons are not images here and stay allowed.
      const plainSec = plainHero ? content.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?v2-hero--plain(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/section>/) : null;
      const plainHasImage = !!(plainSec && /<(?:img|picture)\b/i.test(plainSec[1]));
      if (plainHero && (hasPhoto || plainHasImage)) {
        issues.push(`[HERO-PRELOAD] ${rel(filePath)}: .v2-hero--plain is text-only but the page contains a ${hasPhoto ? '.v2-hero-photo' : 'hero <img>/<picture>'}; drop the modifier so the hero photo is preload-checked, or remove the image.`);
      } else if (plainHero) {
        checked['hero-preload'].v2plain = (checked['hero-preload'].v2plain || 0) + 1;
      } else if (!srcTag) {
        issues.push(`[HERO-PRELOAD] ${rel(filePath)}: .v2-hero has no <picture> with a webp <source srcset> inside .v2-hero-photo, so the hero preload cannot be verified.`);
      } else {
        if (imgTag && /\sloading="lazy"/.test(imgTag[0])) {
          issues.push(`[HERO-PRELOAD] ${rel(filePath)}: the .v2-hero <img> has loading="lazy"; the LCP hero must load eagerly.`);
        }
        const cands = parseSet(attr(srcTag, 'srcset'));
        const candSet = new Set(cands.map(c => c.abs));
        const largest = cands.reduce((a, b) => (b.w > a.w ? b : a), cands[0]);
        const sizes = attr(srcTag, 'sizes');
        let ok = false;
        for (const linkTag of headContent.matchAll(PRELOAD_LINK_RE)) {
          const tag = linkTag[0];
          if (!/\brel="preload"/.test(tag) || !/\bas="image"/.test(tag)) continue;
          const preSet = attr(tag, 'imagesrcset');
          const preHref = attr(tag, 'href');
          const urls = preSet ? parseSet(preSet).map(c => c.abs) : (preHref ? [path.resolve(fileDir, preHref)] : []);
          if (!urls.length || !urls.every(u => candSet.has(u))) continue;
          if (preHref && !candSet.has(path.resolve(fileDir, preHref))) continue;
          if (!urls.includes(largest.abs)) continue;
          if (preSet && attr(tag, 'imagesizes') !== sizes) continue;
          ok = true;
          break;
        }
        if (!ok) {
          issues.push(`[HERO-PRELOAD] ${rel(filePath)}: the .v2-hero <picture> webp <source> (${cands.map(c => c.u).join(', ')}; sizes="${sizes}") has no matching <link rel="preload" as="image"> in <head>: every imagesrcset/href URL must be one of the source's candidates, the largest (${largest.u}) must be present, and imagesizes must equal the source's sizes.`);
        }
      }
    }

    const preloadTargets = [];
    for (const linkTag of headContent.matchAll(PRELOAD_LINK_RE)) {
      const tag = linkTag[0];
      if (!/\brel="preload"/.test(tag) || !/\bas="image"/.test(tag)) continue;
      const hrefMatch = tag.match(/\bhref="([^"]+)"/);
      if (!hrefMatch) continue;
      preloadTargets.push(path.resolve(fileDir, hrefMatch[1]));
    }

    for (const imgUrl of imageUrls) {
      const heroResolved = path.resolve(fileDir, imgUrl);
      if (!preloadTargets.includes(heroResolved)) {
        issues.push(`[HERO-PRELOAD] ${rel(filePath)} — .hub-hero-bg loads ${imgUrl} but <head> has no <link rel="preload" as="image"> resolving to that same file.`);
      }
    }
  }
}

// ── Check 24: img-dimensions ──────────────────────────────────────────────────
// See the docblock above for the full rationale, threshold, and ratchet
// semantics. Reuses the srcset-width check's WebP/PNG/JPEG header decoder
// (same three formats, same "no dependency" discipline), extended here to
// also read each format's height field alongside width — a separate function
// scoped to this check, not a shared refactor of srcset-width's decoder, so
// that check is left untouched.
if (run('img-dimensions')) {
  checked['img-dimensions'] = {
    files: 0, entries: 0, checkedEntries: 0, flagged: 0, withinTolerance: 0,
  };

  const TOLERANCE = 0.15;
  const BASELINE_PATH = path.join(root, 'test', 'img-dimension-baseline.json');
  const WRITE_BASELINE = process.argv.includes('--write-img-baseline');

  // Pure-Node intrinsic width+height decoder — same header layouts as
  // decodeIntrinsicWidth() in the srcset-width check above, plus each
  // format's height field.
  function decodeIntrinsicSize(buf) {
    // WebP: "RIFF"....'WEBP' container, then one of three sub-formats.
    if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
      const fourcc = buf.toString('ascii', 12, 16);
      if (fourcc === 'VP8 ') {
        // Lossy: 14-bit LE width at 26, 14-bit LE height at 28.
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      }
      if (fourcc === 'VP8L') {
        // Lossless: signature byte at 20, then a packed little-endian 32-bit
        // value across bytes 21-24: bits 0-13 = width-1, bits 14-27 = height-1.
        const value = buf[21] | (buf[22] << 8) | (buf[23] << 16) | (buf[24] << 24);
        return { width: (value & 0x3fff) + 1, height: ((value >>> 14) & 0x3fff) + 1 };
      }
      if (fourcc === 'VP8X') {
        // Extended: 24-bit LE canvas width at 24-26, 24-bit LE canvas height
        // at 27-29, both stored as (real - 1).
        return {
          width: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
          height: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
        };
      }
      return null;
    }
    // PNG: 8-byte signature, then the IHDR chunk (4-byte length + 4-byte
    // type + 4-byte BE width at 16, 4-byte BE height at 20).
    if (buf.length >= 24 && buf.toString('hex', 0, 8) === '89504e470d0a1a0a') {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // JPEG: walk markers to the first Start-Of-Frame segment, same marker
    // walk as decodeIntrinsicWidth() above (see its comments for the run-of-
    // 0xFF and non-SOF-0xCx exclusions). SOF layout: length(2) precision(1)
    // height(2) width(2) — height at m+4, width at m+6.
    if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset < buf.length - 1) {
        if (buf[offset] !== 0xff) { offset++; continue; }
        let m = offset + 1;
        while (m < buf.length && buf[m] === 0xff) m++;
        if (m >= buf.length) break;
        const marker = buf[m];
        if (marker === 0x00) { offset = m + 1; continue; }
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) { offset = m + 1; continue; }
        if (m + 2 >= buf.length) break;
        const segLen = buf.readUInt16BE(m + 1);
        const isSOF = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
        if (isSOF) {
          if (m + 7 >= buf.length) return null;
          return { height: buf.readUInt16BE(m + 4), width: buf.readUInt16BE(m + 6) };
        }
        if (segLen < 2) return null;
        offset = m + 1 + segLen;
      }
      return null;
    }
    // SVG: no pixel header; the viewBox is the intrinsic box, and the aspect
    // ratio is all this check compares.
    if (buf.length > 0 && buf.length < 200000) {
      const svgTag = buf.toString('utf8').match(/<svg\b[^>]*>/i);
      const vb = svgTag && svgTag[0].match(/\bviewBox\s*=\s*["']\s*(-?[\d.]+)[ ,]+(-?[\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)\s*["']/i);
      if (vb && +vb[3] > 0 && +vb[4] > 0) return { width: +vb[3], height: +vb[4] };
    }
    return null; // not a recognized WebP/PNG/JPEG/SVG header
  }

  const sizeCache = new Map(); // resolved absolute path -> {width,height} | null
  const IMG_RE = /<img\b[^>]*>/gi;
  const flaggedKeys = new Set();
  const flaggedDetails = [];

  for (const filePath of allHtml) {
    const content = fs.readFileSync(filePath, 'utf8');
    const fileDir = path.dirname(filePath);
    const p = rel(filePath);
    let fileHasImg = false;

    for (const m of content.matchAll(IMG_RE)) {
      const tag = m[0];
      const srcM = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/);
      const wM   = tag.match(/\bwidth\s*=\s*["']?(\d+)["']?/);
      const hM   = tag.match(/\bheight\s*=\s*["']?(\d+)["']?/);
      if (!srcM || !wM || !hM) continue; // both attributes required, see docblock

      const src = srcM[1];
      if (/^(?:https?:)?\/\//.test(src) || src.startsWith('data:')) continue; // nothing to decode locally

      fileHasImg = true;
      checked['img-dimensions'].entries++;
      const lineNo = content.slice(0, m.index).split('\n').length;

      // Site-absolute ("/images/…") resolves from the repo root; everything
      // else resolves relative to the HTML file's OWN directory, matching
      // srcset-width and every other file-resolving check in this file.
      // A browser drops ?query and #fragment and percent-decodes the path before fetching, so do
      // the same before touching the disk (no such src exists today; this keeps a future
      // `photo.jpg?v=2` or `my%20photo.jpg` from being reported as missing).
      let filePart = src.split(/[?#]/)[0];
      try { filePart = decodeURIComponent(filePart); } catch (e) { /* malformed escape: keep as written */ }
      const resolved = filePart.startsWith('/') ? path.join(root, filePart.slice(1)) : path.resolve(fileDir, filePart);

      if (!fs.existsSync(resolved)) {
        issues.push(`[IMG-DIMENSIONS] ${p}:${lineNo} — ${src} does not exist on disk (resolved to ${rel(resolved)}).`);
        continue;
      }

      let size = sizeCache.get(resolved);
      if (size === undefined) {
        size = decodeIntrinsicSize(fs.readFileSync(resolved));
        sizeCache.set(resolved, size);
      }
      if (!size || !size.width || !size.height) {
        issues.push(`[IMG-DIMENSIONS] ${p}:${lineNo}: ${src} could not be decoded (unrecognized or malformed WebP/PNG/JPEG/SVG header at ${rel(resolved)}).`);
        continue;
      }

      checked['img-dimensions'].checkedEntries++;
      const declaredW = parseInt(wM[1], 10);
      const declaredH = parseInt(hM[1], 10);
      if (!declaredW || !declaredH) continue; // width="0" etc. — not a real declared box

      if (declaredW === size.width && declaredH === size.height) continue; // exact match, nothing to report

      const diff = Math.abs((declaredW / declaredH) - (size.width / size.height));
      const key = `${p}|${src}`;

      if (diff > TOLERANCE) {
        checked['img-dimensions'].flagged++;
        flaggedKeys.add(key);
        flaggedDetails.push({ key, p, lineNo, src, declaredW, declaredH, realW: size.width, realH: size.height, diff });
      } else {
        checked['img-dimensions'].withinTolerance++;
      }
    }
    if (fileHasImg) checked['img-dimensions'].files++;
  }
  // Unique "page|src" keys among the flagged occurrences — the same unit the
  // baseline is keyed and sized in. Kept distinct from `flagged` (a COUNT of
  // <img> occurrences, since one page can repeat the same src on several
  // tags) so the summary line never mixes the two units.
  checked['img-dimensions'].flaggedKeys = flaggedKeys.size;

  if (WRITE_BASELINE) {
    flaggedDetails.sort((a, b) => a.key.localeCompare(b.key));
    const baseline = {
      _README: [
        'BASELINE OF <img> TAGS WHOSE DECLARED width/height ATTRIBUTES DISAGREE WITH THE',
        "REAL FILE'S DECODED ASPECT RATIO BY MORE THAN 0.15. This is a RATCHET, not an",
        'allowlist, matching test/tap-target-baseline.json in test/functional.spec.js.',
        '',
        'Recorded when the img-dimensions check was first written, from tasks/backlog.md',
        '(lines 122-143): of 853 local <img> tags carrying both width and height, 202',
        'across 75 files mismatch the real file, and 151 are wrong enough (>0.15 aspect-',
        'ratio delta) to shift layout once the real image decodes.',
        '',
        'The check FAILS if: an <img> not listed here is flagged (new drift); or a listed',
        'entry is no longer flagged (fixed, or its page/img no longer exists) — remove it.',
        'The baseline can only shrink. Do NOT add an entry to make a failing run pass: a',
        'newly-wrong declared box is a bug in the page, not a number to record here.',
        '',
        'Regenerate from the current tree with:',
        '  node test/content-integrity.js img-dimensions --write-img-baseline',
        '',
        'Keyed by "<page path>|<src as written in the HTML>". `declared` and `real` are',
        'WIDTHxHEIGHT for a human scanning the file; `ratioDiff` is |declared_w/h -',
        'real_w/h|, the same number the check compares against the 0.15 threshold.',
      ],
      recorded: new Date().toISOString().slice(0, 10),
      tolerance: TOLERANCE,
      entries: Object.fromEntries(flaggedDetails.map(d => [d.key, {
        declared: `${d.declaredW}x${d.declaredH}`,
        real: `${d.realW}x${d.realH}`,
        ratioDiff: Number(d.diff.toFixed(3)),
      }])),
    };
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(baseline, null, 2) + '\n');
    const writtenCount = Object.keys(baseline.entries).length;
    console.log(`[IMG-DIMENSIONS] wrote ${writtenCount} unique page|src entries to test/img-dimension-baseline.json (${flaggedDetails.length} flagged <img> occurrences, some pages repeat the same src)`);
  } else {
    const baselineRaw = fs.existsSync(BASELINE_PATH)
      ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'))
      : { entries: {} };
    const baselineEntries = baselineRaw.entries || {};
    const baselineKeySet = new Set(Object.keys(baselineEntries));
    checked['img-dimensions'].baselineCount = baselineKeySet.size; // baseline is keyed, so this is already a key count

    for (const d of flaggedDetails) {
      if (!baselineKeySet.has(d.key)) {
        issues.push(`[IMG-DIMENSIONS] ${d.p}:${d.lineNo} — ${d.src} declares ${d.declaredW}x${d.declaredH} but the file is actually ${d.realW}x${d.realH} (aspect ratio off by ${d.diff.toFixed(2)}, >${TOLERANCE}); not in test/img-dimension-baseline.json. Fix the width/height attributes, or run --write-img-baseline if this is pre-existing debt.`);
      }
    }
    // Retire stale baseline entries so the file cannot silently outlive the debt.
    for (const key of baselineKeySet) {
      if (flaggedKeys.has(key)) continue;
      const [pageRel] = key.split('|');
      const pageExists = fs.existsSync(path.join(root, pageRel));
      issues.push(`[IMG-DIMENSIONS] ${key} — listed in test/img-dimension-baseline.json but ${pageExists ? 'is no longer flagged (ratio now within tolerance, or the img was fixed/removed)' : 'the page no longer exists'}. Remove it from the baseline.`);
    }
  }
}

// ── Check 25: faq-cost-table-parity ─────────────────────────────────────────────
// See the docblock above for the full rationale (P6-34's second half). Reuses
// num/RANGE_RE/EXCEPTION_RE/extractFaqAiBlocks from the "Shared dollar-range
// helpers" block above check 20.
//
// DEBUG: `--file <path>` restricts the scan to exactly one file (which may live
// outside the repo, e.g. a scratch fixture), for adversarially proving the check
// fails on a broken copy without touching a real page. Only honored in this
// check.
if (run('faq-cost-table-parity')) {
  checked['faq-cost-table-parity'] = { files: 0, blocks: 0, instancesChecked: 0 };

  const fileArgIdx = process.argv.indexOf('--file');
  const fileArgVal = fileArgIdx !== -1 ? process.argv[fileArgIdx + 1] : null;
  if (fileArgIdx !== -1 && (!fileArgVal || fileArgVal.startsWith('--') || !fs.existsSync(fileArgVal))) {
    console.error('usage: node test/content-integrity.js faq-cost-table-parity --file <path-to-html>  (the path must exist)');
    process.exit(2);
  }
  const debugFile = fileArgVal;
  const filesToScan = debugFile ? [debugFile] : allHtml;
  const relOrPath = (p) => (debugFile ? p : rel(p));

  const BASELINE_PATH = path.join(root, 'test', 'faq-cost-table-baseline.json');
  const WRITE_BASELINE = process.argv.includes('--write-faq-cost-baseline');

  // Words that never identify a specific part/job, so they are stripped before
  // matching a FAQ phrase against a table row's label. Deliberately does NOT
  // include ordinary part nouns (motor, board, valve, gasket, ...): those ARE
  // the identifying vocabulary this check relies on.
  const GENERIC_STOP = new Set([
    'a', 'an', 'the', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'not', 'no', 'with', 'per',
    'is', 'are', 'be', 'it', 'its', 'that', 'this', 'these', 'those', 'most', 'some',
    'typical', 'typically', 'usual', 'usually', 'often', 'more', 'less', 'than', 'about',
    'around', 'over', 'under', 'up', 'down', 'out', 'if', 'you', 'your', 'at', 'as', 'all',
    'any', 'one', 'run', 'runs', 'cost', 'costs', 'costing', 'fall', 'falls', 'land', 'lands',
    'can', 'will', 'may', 'might', 'depending', 'depend', 'depends', 'vary', 'varies',
    'range', 'ranges', 'total', 'totals', 'flat', 'fee', 'fees', 'estimate', 'estimates',
    'quote', 'quotes', 'before', 'after', 'also', 'other', 'same', 'still', 'while', 'which',
    'what', 'how', 'much', 'does', 'do', 'job', 'jobs', 'work', 'works', 'higher', 'lower',
    'brand', 'brands', 'model', 'models', 'part', 'parts', 'orange', 'county',
    // Descriptive trailing nouns that a FAQ mention routinely drops (e.g. "blower
    // wheel" for a table row literally named "Blower wheel & housing"), treating
    // them as generic keeps the CORE part word(s) as the match signal instead of
    // silently failing the match on a dropped word. Found via #696-style
    // adjudication on this check itself (dryer-repair-cost-orange-county.html).
    'housing', 'assembly', 'assemblies',
  ]);
  const JOB_WORDS = new Set([
    'repair', 'repairs', 'repaired', 'repairing', 'replacement', 'replacements', 'replacing',
    'replace', 'replaced', 'install', 'installed', 'installation', 'installing', 'installs',
    'service', 'services', 'servicing', 'fix', 'fixes', 'fixing', 'fixed',
  ]);
  // Deliberate scope exclusion: a new-appliance / replacement-unit price is not
  // the same claim as a repair-part price, even when it names the same part
  // vocabulary (#696 false-positive class). Allows 0-2 filler words (a brand
  // name) between "new" and the appliance noun, "a new Bosch dishwasher runs
  // roughly $800 to $1,400" (pages/bosch-appliance-repair-orange-county.html)
  // does not match "new\s+dishwasher" directly.
  const NEW_UNIT_RE = /\bnew\s+(?:[a-z-]+\s+){0,2}(?:unit|appliance|dishwasher|refrigerator|fridge|freezer|washer|dryer|oven|range|stove|cooktop|microwave|water\s+heater|garbage\s+disposal|disposal|wine\s+cooler|ice\s+maker)\b/i;
  // "replacement cost" added 2026-09-03: a WHOLE-UNIT price cited alongside a
  // part-specific figure in the same sentence, e.g. "Even a $1,800 compressor
  // replacement is well under the 50% rule against a $10,000-$18,000
  // replacement cost" (articles/article-sub-zero-repair-cost-orange-county.html).
  // The $10k-18k figure is what a NEW Sub-Zero unit costs, not the compressor
  // row, but the sentence's earlier "compressor replacement" mention was
  // enough for matchedRowsFor to pull in the compressor row's much narrower
  // envelope. Same safe-miss direction as the rest of this list.
  //
  // Deliberately NOT narrowed to require "new"/"unit"/"appliance" nearby (PR
  // #799 review raised this): the sentence above never uses any of those
  // words next to "replacement cost" ("...against a $10,000-$18,000
  // replacement cost" has no qualifier), so requiring one would silently
  // un-fix the exact case this branch exists for. Checked instead for a
  // corpus collision: grepped every FAQPage JSON-LD `acceptedAnswer.text` and
  // `.ai-block`/`.callout-blue` block in articles/ and pages/ for the literal
  // phrase "replacement cost" (2026-09-04) — every scanned-surface hit prices
  // a whole appliance/unit (gas-vs-electric-range, sub-zero-repair-cost,
  // built-in-refrigerator, freezer-not-freezing-anaheim), never a repair
  // part. Two PART-labeled "Replacement cost: $X" lines exist
  // (article-stove-burner-not-lighting-orange-county.html's igniter-switch
  // and spark-module list items) but sit in plain body `<li>` prose, a
  // surface extractFaqAiBlocks() never reads, so they cannot reach this
  // check at all today. If a future FAQ/ai-block answer ever prices a PART
  // with the literal phrase "replacement cost," this branch will wrongly
  // skip it; revisit narrowing then, weighed against whatever new corpus
  // example forced it, rather than pre-emptively breaking the case that's
  // proven live today.
  const REPLACEMENT_UNIT_RE = /\breplacement\s+unit\b|\breplacement\s+cost\b|\bbuying\s+(?:a\s+)?new\b|\bbrand[- ]new\b/i;
  // Deliberate scope exclusion, same precedent as check 20's premium/brand-scoped
  // segmentation: a range whose FAQ answer names a premium brand (or "premium"/
  // "built-in" generally) is deliberate brand-tier segmentation, not a
  // contradiction with the standard-brand table. Tested against the FAQ
  // QUESTION text (the block's own topic), not the answer body: a brand named
  // only in a trailing disclaimer sentence must not re-scope an earlier,
  // unrelated priced range, and a genuinely brand-scoped block names the brand
  // in its question ("How much does Sub-Zero or built-in refrigerator repair cost?").
  const SCOPE_RE = /\b(Sub-Zero|Wolf|Viking|Thermador|Miele|premium|built-in)\b/i;
  // A brand hub's OWN brand(s), so the skip below does not also swallow the
  // hub's OWN FAQ coverage: pages/viking-appliance-repair-orange-county.html
  // asks "How much does Viking oven repair cost?" in nearly every question,
  // and that is not brand-tier segmentation relative to ITS OWN .cost-table,
  // only relative to a DIFFERENT page's table (a generic hub's occasional
  // Sub-Zero aside). Flagged by the PR #795 Copilot review: the original
  // block-vs-name skip treated every brand-hub question as out-of-scope,
  // defeating this check's coverage on exactly the pages it exists to check.
  //
  // Filename first: the URL slug is a deliberate, stable signal an author
  // chose on purpose, unlike title prose which can drift or name a brand in
  // passing. Uses a dedicated OWN_BRAND_RE (the five brand names only, never
  // "premium"/"built-in", which are generic tiers, not a page's own brand)
  // and collects EVERY distinct match, so a page naming two brands in its
  // slug is scoped to both. <title> is used only as a fallback when the
  // filename names none, and only when the title names exactly ONE distinct
  // brand: a title naming two or more brands makes "own brand" ambiguous, and
  // the safe outcome is to skip those brand-named questions (a documented
  // coverage loss) rather than risk checking a question against the wrong
  // page's table. Per the 2026-09-03 enumeration of all 68 pages this check
  // scans, the title fallback is never load-bearing on the live corpus today:
  // every non-null own brand is already derivable from the filename. The one
  // behavioural difference is deliberate and measured: the old probe returned
  // "built-in" for articles/article-built-in-refrigerator-repair-orange-county.html
  // (a tier word, not a brand), which made that page's "built-in"/"premium"
  // questions own-scope; now they fall out of scope like any generic page's.
  // The whole-corpus summary (116 matched figures, 38 files) is identical
  // before and after, and that page matched 0 figures under both versions.
  const OWN_BRAND_RE = /\b(sub-zero|wolf|viking|thermador|miele)\b/gi;
  function pageOwnBrands(filePath, content) {
    const base = path.basename(filePath, '.html');
    const fromFilename = new Set((base.match(OWN_BRAND_RE) || []).map(b => b.toLowerCase()));
    if (fromFilename.size) return fromFilename;
    const titleMatch = content.match(/<title>([\s\S]*?)<\/title>/);
    const titleText = titleMatch ? titleMatch[1] : '';
    const fromTitle = new Set((titleText.match(OWN_BRAND_RE) || []).map(b => b.toLowerCase()));
    return fromTitle.size === 1 ? fromTitle : new Set();
  }
  // Deliberate scope exclusion: "compressor-based" / "thermoelectric-based" name
  // a wine-cooler TECHNOLOGY CATEGORY, not the "Compressor" table row, even
  // though the word "compressor" is shared (pages/wine-cooler-repair-orange-county.html).
  // Stripped from the window before word-matching so the category word can
  // never be mistaken for the row's part name.
  const CATEGORY_BASED_RE = /\b[a-z-]+-based\b/gi;
  // Deliberate scope exclusion: a range with this cue right in its own window is
  // explicitly stated to fall OUTSIDE the adjacent range, not to equal it, the
  // umbrella-vs-itemized shape check 20 already owns
  // (articles/article-freezer-cost-rancho-santa-margarita.html: "Most repairs
  // fall between $150 and $450, with sealed-system work sitting above that
  // range").
  const EXCLUSION_CUE_RE = /\b(?:above|outside|beyond|higher than|more than)\s+(?:that|this|the)\s+range\b/i;
  // Deliberate scope exclusion: pickColumns() above always selects the TOTAL
  // (parts + labor) column as priceIdx when a table has one, per its own
  // "totalOnes" preference. A FAQ sentence that explicitly prices PARTS ONLY
  // (a narrower, legitimately smaller figure) is therefore never comparable to
  // that column, whichever row it names. Found live on
  // articles/article-dryer-repair-cost-orange-county.html: "Gas-specific parts
  // like igniters and valve coils run $20 to $60; electric heating elements
  // run $30 to $80" (both figures match the table's own "Parts cost" column
  // exactly: $20-$60 spans the igniter/valve-coil parts rows, $30-$80 is the
  // heating-element parts row) is not a table contradiction, it is the same
  // number read from a different column. Tested against the whole PERIOD-
  // bounded sentence (semicolon-joined clauses share one "parts" cue), not
  // findWindow()'s narrower window, since that window is deliberately clipped
  // at the shared semicolon and would miss the cue in the second clause.
  //
  // FIXED 2026-09-04 (PR #799 review): the bare word "part(s)" anywhere in the
  // sentence is NOT enough on its own — a TOTAL figure that merely mentions
  // "parts" while explicitly including labor is not parts-only, and this same
  // PR's own edit to articles/article-washer-repair-cost-orange-county.html
  // proves the gap live: "Most washing machine repairs in Orange County run
  // between $110 and $490 all-in, parts and labor." names "parts" in the same
  // sentence as its TOTAL figure and was being silently skipped from
  // comparison as a false "parts-only" match, exactly the failure mode
  // flagged in review (Copilot comment 3929533076). LABOR_INCLUSIVE_RE
  // recognizes the phrasings this corpus actually uses to say a figure
  // already covers labor ("all-in", "parts and labor", "parts + labor",
  // "labor and parts") and vetoes the parts-only skip when present, so the
  // dryer's genuine parts-only sentence (no labor mention at all) still gets
  // skipped while the washer's total figure is still compared to the table.
  const LABOR_INCLUSIVE_RE = /\ball[- ]in\b|\bparts?\s*(?:,\s*|and\s+|\+\s*)labor\b|\blabor\s*(?:and\s+|\+\s*)parts?\b/i;
  const PARTS_ONLY_RE = /\bparts?\b/i;

  function singularize(w) {
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (w.length > 4 && /(?:ches|shes|xes|sses|zes)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
    return w;
  }
  function normalizeWords(text) {
    return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean).map(singularize);
  }
  function significantWords(text) {
    return normalizeWords(text).filter(w => w.length > 1 && !GENERIC_STOP.has(w) && !JOB_WORDS.has(w) && !/^\d+$/.test(w));
  }
  // Splits a table-row label into alternative part-name phrases ("Door gasket /
  // tub seal" -> ["door gasket", "tub seal"]) and keeps only phrases with
  // enough distinguishing vocabulary to match safely: at least two significant
  // words, or one that is long enough (>=4 chars) to not be a stray generic
  // noun. A phrase that reduces to nothing (a purely symptom-shaped label like
  // "Won't start") is dropped rather than matched loosely. Parenthetical
  // qualifiers ("Heating element (electric)", "Oven igniter (gas oven)") are
  // stripped BEFORE splitting: they are annotations, not part of the identifying
  // phrase, and requiring their words too caused false "no match" misses that
  // in turn narrowed the matched-rows envelope and produced false positives
  // (dryer-repair-cost-orange-county.html: "heating element" in the FAQ never
  // said "electric", so the row silently dropped out of the envelope).
  function labelSubphrases(label) {
    const stripped = label.replace(/\([^)]*\)/g, ' ');
    const alts = stripped.split(/\s*\/\s*|\bor\b/i).map(s => s.trim()).filter(Boolean);
    const phrases = [];
    for (const alt of alts) {
      const words = significantWords(alt);
      if (words.length >= 2 || (words.length === 1 && words[0].length >= 4)) phrases.push(words);
    }
    return phrases;
  }

  // Picks which column of a `.cost-table` is the label (part/job name) and
  // which is the price, from the header row. Most tables are the simple
  // 2-3 column "Repair | Typical Range | ..." shape, where the defaults
  // (label=0, price=1) are already right, this only matters for the handful
  // of wider or differently-ordered tables found live:
  //   - "Repair type | Parts cost | Labor | Total range" (the four *-cost
  //     articles): price must be the TOTAL column, not the parts-only one.
  //   - "Appliance | Typical Range | Most Common Repairs | Replacement Cost
  //     (new)" (the umbrella cost hub): two columns match /cost|range/i: the
  //     repair price and the brand-new-unit price. The new-unit one is
  //     excluded explicitly, comparing a FAQ repair figure against a
  //     replacement-unit price is the same false-positive class NEW_UNIT_RE
  //     guards against on the FAQ side.
  //   - Tables with NO column naming a cost/range at all (error-code decode
  //     tables sharing the `.cost-table` CSS class; a maintenance-vs-repair
  //     comparison table whose "Preventive task"/"Median major repair"
  //     columns never say cost/range) are skipped entirely, safer to see no
  //     rows than to guess which column is a price
  //     (articles/article-maintenance-skip-cost-statistics.html: guessing
  //     column 1 there paired an appliance NAME with its PREVENTIVE-task
  //     cost, not its repair cost, and produced three false positives).
  function pickColumns(theadHtml) {
    if (!theadHtml) return { labelIdx: 0, priceIdx: 1 }; // no header row at all, classic 2-3 col shape
    const ths = [...theadHtml.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(x => x[1].replace(/<[^>]+>/g, '').trim());
    if (!ths.length) return { labelIdx: 0, priceIdx: 1 };
    let candidates = ths.map((h, i) => ({ i, h })).filter(({ h }) => /cost|range/i.test(h));
    if (!candidates.length) return null; // no discernible price column, skip the whole table
    const nonNew = candidates.filter(({ h }) => !/\bnew\b|replacement/i.test(h));
    if (nonNew.length) candidates = nonNew;
    const totalOnes = candidates.filter(({ h }) => /total/i.test(h));
    if (totalOnes.length) candidates = totalOnes;
    const priceIdx = candidates[0].i;
    const labelMatch = ths.findIndex((h, i) => i !== priceIdx && /\b(repair|fault|component|problem)\b/i.test(h));
    return { labelIdx: labelMatch === -1 ? 0 : labelMatch, priceIdx };
  }

  // Extracts every `.cost-table` row on the page as { label, ranges, subphrases }.
  // Structure observed across all 65 `.cost-table` pages: <table class="cost-table">
  // ... <tbody><tr><td><strong>Label</strong></td><td><span class="cost-range">
  // $A-$B</span></td>...</tr></tbody></table>, see pickColumns() above for the
  // handful of pages that vary this shape. Rows whose price cell carries no
  // two-number range (a flat-fee row, if any) or whose label reduces to no safe
  // subphrase are skipped, nothing to compare against, conservatively. Both the
  // label and price cell are run through decodeEntities() before matching: some
  // `price-pill` spans write the range as `$95 &ndash; $150` rather than a
  // literal en dash, and RANGE_RE only matches literal connectors (fixed
  // 2026-09-03, see this check's docblock above).
  function extractCostTableRows(content) {
    const rows = [];
    for (const tableHtml of findCostTables(content)) {
      const theadMatch = tableHtml.match(/<thead[^>]*>([\s\S]*?)<\/thead>/);
      const cols = pickColumns(theadMatch ? theadMatch[1] : null);
      if (!cols) continue; // no discernible price column, skip this table
      const { labelIdx, priceIdx } = cols;
      const bodyMatch = tableHtml.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/);
      const body = bodyMatch ? bodyMatch[1] : tableHtml;
      for (const tr of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
        const tds = [...tr[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(d => d[1]);
        if (tds.length <= Math.max(labelIdx, priceIdx)) continue;
        const label = decodeEntities(tds[labelIdx].replace(/<[^>]+>/g, '')).trim();
        if (!label) continue;
        // The diagnostic/visit-fee row ("Service call / diagnostic: Orange
        // County market average (often credited toward repair)") is a
        // different CONCEPT from every other row: a flat visit fee, not a
        // repair-part price, site-wide (see .claude/skills/seo-content/SKILL.md's $99 diagnostic-fee
        // rule). Its own label's "service call" reduces to the single word
        // "call" once labelSubphrases strips "service" as a JOB_WORD, and
        // "call" alone is generic enough to match ordinary prose ("most
        // service calls run $X") that has nothing to do with the flat fee
        // row (pages/sub-zero-appliance-repair-orange-county.html). Excluded
        // by label rather than tightened via GENERIC_STOP, so this stays
        // scoped to the fee row and does not weaken "call"/"service" as
        // matchable words anywhere else.
        if (/\bdiagnostic\b|\bservice\s*call\b/i.test(label)) continue;
        RANGE_RE.lastIndex = 0;
        const ranges = [];
        let rm;
        const priceCell = decodeEntities(tds[priceIdx]);
        while ((rm = RANGE_RE.exec(priceCell))) ranges.push({ A: num(rm[1]), B: num(rm[2]) });
        if (!ranges.length) continue;
        const subphrases = labelSubphrases(label);
        if (!subphrases.length) continue;
        rows.push({ label, ranges, subphrases });
      }
    }
    return rows;
  }

  // A row subphrase matches if ALL its words are present in the window, OR if
  // some TAIL of it is (leading qualifier words dropped one at a time): "Oven
  // door hinge spring" still matches a FAQ mention of just "hinge springs",
  // the compound noun's head, without requiring "oven"/"door" too
  // (pages/viking-appliance-repair-orange-county.html). Order does not matter
  // within a candidate (a window's filtered word order does not reliably
  // reflect the source text's word order, and "door boot seal" must still
  // match the row "Door seal" even though "door" and "seal" are not adjacent
  // there). Tail-only, not arbitrary word-dropping: dropping from the front
  // models "qualifier prefix elided in shorthand", the shape actually observed
  // on this corpus; dropping from anywhere would make an unrelated shared word
  // (e.g. two rows both ending in "board") enough to match either one.
  //
  // A DROPPED tail must still be >=2 words, never fall all the way to one
  // bare word UNLESS that was the row's whole (undropped) phrase to begin
  // with. A single generic word is exactly the false-hit direction this check
  // must avoid: an earlier version allowed a length>=4 single-word tail and
  // matched "New disposal unit installed" against an unrelated "on a budget
  // unit" via the bare word "unit" alone
  // (pages/garbage-disposal-repair-orange-county.html), and separately failed
  // to notice that "Oven igniter" tail-dropped to bare "igniter" was ALSO too
  // permissive: it matched an "igniter and spark ignition" FAQ mention on its
  // own, producing an envelope too narrow to include the (unmatched) "Spark
  // module / ignition switch" row it was meant to combine with
  // (pages/oven-repair-cost-orange-county.html), the fix is not "no tail
  // matching," it is "no SINGLE-WORD tail matching."
  function matchedRowsFor(windowWords, rows) {
    return rows.filter(row => row.subphrases.some(ws => {
      for (let start = 0; start < ws.length; start++) {
        const tail = ws.slice(start);
        if (tail.length === 1 && (start > 0 || tail[0].length < 4)) continue;
        if (tail.every(w => windowWords.includes(w))) return true;
      }
      return false;
    }));
  }

  // The window a FAQ dollar-range instance is judged against. Three shapes,
  // narrowest first, because a wider-than-necessary window mixes several named
  // parts together and (per the "prefer a miss to a false hit" instruction)
  // that is a SAFE failure mode, not a dangerous one, it can only widen the
  // matched-rows envelope, never mis-narrow it:
  //   (a) parenthetical-adjacent, "worn door gasket/tub seal ($120-$250)": the
  //       range sits immediately inside "(...)" right after the naming phrase.
  //       Window = the text between the previous [,.;:] and the "(", i.e. just
  //       that one named phrase, not the whole (possibly multi-part) sentence.
  //   (b) "for"-adjacent, "$180 to $350 for a dishwasher drain pump, $250 to
  //       $450 for a control board, ...": one verb distributed across a
  //       comma-joined "$X to $Y for <phrase>" list (the same false-positive
  //       shape check 20's ROUND 2 finding names). Window = the phrase between
  //       "for" and the next [,.;], not the whole multi-clause sentence, so
  //       each range is judged only against ITS OWN named part. Found live on
  //       pages/bosch-appliance-repair-orange-county.html and
  //       pages/dcs-appliance-repair-orange-county.html: without this, every
  //       range in the list widened its envelope with every OTHER part in the
  //       list too, and one of the four ranges named a part absent from the
  //       table entirely, so its (wrongly widened) envelope came out too
  //       narrow and flagged a false contradiction.
  //   (c) fallback, the whole sentence containing the range, bounded by the
  //       nearest '.' or ';' on either side, further split on ", and " if
  //       present: "Most jobs fall in the $250-$1,400 range, and sealed-system
  //       or compressor work runs $1,200-$2,400" is an UMBRELLA figure and a
  //       specific-part figure sharing one sentence with no ';' between them
  //       (articles/article-sub-zero-repair-cost-orange-county.html); without
  //       the split, the umbrella figure's window widens to include
  //       "compressor" and gets wrongly held to the compressor row's much
  //       narrower envelope. Only ", and " is treated as a boundary here (not
  //       every ","), since a plain comma also separates ordinary list items
  //       within one shared clause (see shape (b) above), which must stay one
  //       window.
  function findWindow(text, idx, len) {
    const before = text.slice(0, idx);
    const openParen = before.match(/\(\s*$/);
    if (openParen) {
      const parenStart = before.length - openParen[0].length;
      const priorText = before.slice(0, parenStart);
      const boundary = Math.max(priorText.lastIndexOf(','), priorText.lastIndexOf('.'), priorText.lastIndexOf(';'), priorText.lastIndexOf(':'));
      return priorText.slice(boundary + 1);
    }
    const after = text.slice(idx + len);
    const forMatch = after.match(/^[^a-zA-Z]{0,12}for\s+/i);
    if (forMatch) {
      const afterFor = after.slice(forMatch[0].length);
      const stopMatch = afterFor.match(/[,.;]/);
      return afterFor.slice(0, stopMatch ? stopMatch.index : afterFor.length);
    }
    const sentStart = Math.max(text.lastIndexOf('.', idx), text.lastIndexOf(';', idx)) + 1;
    const relEndOffset = after.search(/[.;]/);
    const sentEnd = relEndOffset === -1 ? text.length : idx + len + relEndOffset;
    const sentence = text.slice(sentStart, sentEnd);
    const relIdx = idx - sentStart;
    const andSplitIdx = sentence.indexOf(', and ');
    if (andSplitIdx !== -1) {
      return relIdx < andSplitIdx ? sentence.slice(0, andSplitIdx) : sentence.slice(andSplitIdx + ', and '.length);
    }
    return sentence;
  }

  const flaggedDetails = [];
  const flaggedKeys = new Set();

  for (const filePath of filesToScan) {
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf8');
    const rows = extractCostTableRows(content);
    if (!rows.length) continue; // no .cost-table, nothing to cross-check
    const faqBlocks = extractFaqAiBlocks(content).filter(b => b.label === 'FAQ answer');
    if (!faqBlocks.length) continue; // no FAQPage JSON-LD, nothing to cross-check

    checked['faq-cost-table-parity'].files++;
    const ownBrands = pageOwnBrands(filePath, content);

    for (const { text, name } of faqBlocks) {
      checked['faq-cost-table-parity'].blocks++;
      // Premium/brand-scoped segmentation, same precedent as check 20: skip
      // the block when its QUESTION names a premium brand OTHER than the
      // page's own (pageOwnBrands above), that is the block's actual topic
      // ("How much does Sub-Zero or built-in refrigerator repair cost?" on the
      // GENERIC refrigerator-cost hub, "How much does Miele or Bosch washer
      // repair cost?" on the generic washer-cost hub). Deliberately narrower
      // than testing the whole answer body: a generic hub's answer may also
      // mention "Premium brands (Miele) generally cost more" as a trailing
      // aside, and that aside must NOT re-scope an earlier, unrelated
      // mid-range sentence in the same answer. Do NOT skip when the named
      // brand IS one of the page's own (or a generic "premium"/"built-in"
      // mention on a brand hub, which is that hub describing itself): a brand
      // hub's own .cost-table is exactly the standard this check must hold
      // that hub's own FAQ copy to. A "premium"/"built-in" question is only
      // ever treated as own-scope on a page that already has at least one
      // real own brand (ownBrands.size > 0); on a generic page with no own
      // brand, such a question stays out of scope, same as before.
      const scopeMatch = name.match(SCOPE_RE);
      if (scopeMatch) {
        const namedBrand = scopeMatch[1].toLowerCase();
        const isOwnBrand = ownBrands.size > 0 && (ownBrands.has(namedBrand) || namedBrand === 'premium' || namedBrand === 'built-in');
        if (!isOwnBrand) continue;
      }

      // Allow-marker, same wording PR #696 settled on and check 20 already
      // strips: a figure introduced by this phrase is a stated exception, not
      // a contradiction.
      const clean = text.replace(EXCEPTION_RE, ' ');

      RANGE_RE.lastIndex = 0;
      let m;
      while ((m = RANGE_RE.exec(clean))) {
        const window = findWindow(clean, m.index, m[0].length);
        if (NEW_UNIT_RE.test(window) || REPLACEMENT_UNIT_RE.test(window)) continue;
        if (EXCLUSION_CUE_RE.test(window)) continue; // "...sitting above that range", check 20's territory, not a table contradiction
        // Period-bounded sentence, wider than findWindow()'s semicolon-clipped
        // window on purpose, see PARTS_ONLY_RE above.
        const sentStartFull = clean.lastIndexOf('.', m.index) + 1;
        const relEndFull = clean.slice(m.index + m[0].length).search(/\./);
        const sentEndFull = relEndFull === -1 ? clean.length : m.index + m[0].length + relEndFull;
        const sentenceFull = clean.slice(sentStartFull, sentEndFull);
        if (PARTS_ONLY_RE.test(sentenceFull) && !LABOR_INCLUSIVE_RE.test(sentenceFull)) continue;

        const windowWords = significantWords(window.replace(CATEGORY_BASED_RE, ' '));
        const matched = matchedRowsFor(windowWords, rows);
        if (!matched.length) continue; // no table row named in this window, category bucket, generic prose, etc.

        checked['faq-cost-table-parity'].instancesChecked++;
        const allRanges = matched.flatMap(r => r.ranges);
        const envMin = Math.min(...allRanges.map(r => r.A));
        const envMax = Math.max(...allRanges.map(r => r.B));
        const x = num(m[1]), y = num(m[2]);

        if (x < envMin || y > envMax) {
          const phrase = window.replace(/\s+/g, ' ').trim();
          const key = `${relOrPath(filePath)}|${phrase}`;
          flaggedKeys.add(key);
          flaggedDetails.push({
            key, filePath, phrase,
            faqRange: `$${m[1]}-${m[2]}`,
            tableRows: matched.map(r => `${r.label} ($${r.ranges.map(rr => `${rr.A}-${rr.B}`).join(', $')})`).join('; '),
          });
        }
      }
    }
  }

  if (WRITE_BASELINE) {
    flaggedDetails.sort((a, b) => a.key.localeCompare(b.key));
    const baseline = {
      _README: [
        'BASELINE OF FAQ-ANSWER DOLLAR RANGES THAT NAME A PART ALSO PRICED IN THE SAME',
        "PAGE'S .cost-table, WHOSE FIGURE FALLS OUTSIDE THE UNION OF THE MATCHING TABLE",
        'ROW(S). This is a RATCHET, not an allowlist, matching test/tap-target-baseline.json',
        'and test/img-dimension-baseline.json.',
        '',
        'The check FAILS if: a page|phrase not listed here is flagged (new drift); or a',
        'listed entry is no longer flagged (fixed, or the page/phrase no longer exists):',
        'remove it. The baseline can only shrink. Do NOT add an entry to make a failing run',
        'pass: a newly-contradicting FAQ figure is a bug in the page, not a number to',
        'record here (see P6-34 in tasks/backlog.md).',
        '',
        'Regenerate from the current tree with:',
        '  node test/content-integrity.js faq-cost-table-parity --write-faq-cost-baseline',
        '',
        'Keyed by "<page path>|<the matched FAQ phrase, verbatim>". `faqRange` is the',
        'contradicting figure; `tableRows` names the .cost-table row(s) it was matched',
        'against and their own range(s).',
      ],
      recorded: new Date().toISOString().slice(0, 10),
      entries: Object.fromEntries(flaggedDetails.map(d => [d.key, {
        faqRange: d.faqRange,
        tableRows: d.tableRows,
      }])),
    };
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(baseline, null, 2) + '\n');
    console.log(`[FAQ-COST-TABLE-PARITY] wrote ${flaggedDetails.length} page|phrase entries to test/faq-cost-table-baseline.json`);
  } else if (debugFile) {
    // Debug mode: report directly, do not consult or require the baseline -
    // the fixture lives outside the repo and was never meant to be baselined.
    for (const d of flaggedDetails) {
      issues.push(`[FAQ-COST-TABLE-PARITY] ${relOrPath(d.filePath)}, FAQ says ${d.faqRange} for "...${d.phrase}..." but the .cost-table row(s) say ${d.tableRows}`);
    }
  } else {
    const baselineRaw = fs.existsSync(BASELINE_PATH)
      ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'))
      : { entries: {} };
    const baselineEntries = baselineRaw.entries || {};
    const baselineKeySet = new Set(Object.keys(baselineEntries));
    checked['faq-cost-table-parity'].baselineCount = baselineKeySet.size;

    for (const d of flaggedDetails) {
      if (!baselineKeySet.has(d.key)) {
        issues.push(`[FAQ-COST-TABLE-PARITY] ${rel(d.filePath)}, FAQ says ${d.faqRange} for "...${d.phrase}..." but the .cost-table row(s) say ${d.tableRows}; not in test/faq-cost-table-baseline.json. Fix the contradiction, or run --write-faq-cost-baseline if this is pre-existing debt.`);
      }
    }
    for (const key of baselineKeySet) {
      if (flaggedKeys.has(key)) continue;
      const [pageRel] = key.split('|');
      const pageExists = fs.existsSync(path.join(root, pageRel));
      issues.push(`[FAQ-COST-TABLE-PARITY] ${key}, listed in test/faq-cost-table-baseline.json but ${pageExists ? 'is no longer flagged (fixed, or the phrase no longer appears)' : 'the page no longer exists'}. Remove it from the baseline.`);
    }
  }
}

// ── Check 26: mojibake ────────────────────────────────────────────────────────
// See the docblock above for the full rationale (backlog P6-40 follow-up). Scans
// every .html file this script already enumerates (allHtml already covers root,
// pages/, pages/blog/ and articles/) plus every data/*.json file, for a UTF-8 BOM
// or one of the classic cp1252-double-encoding signatures.
//
// DEBUG: `--file <path>` restricts the scan to exactly one file (which may live
// outside the repo, e.g. a scratch fixture), for adversarially proving the check
// fails on a corrupted copy without touching a real page. Only honored in this
// check.
if (run('mojibake')) {
  checked['mojibake'] = { files: 0 };

  const fileArgIdx = process.argv.indexOf('--file');
  const fileArgVal = fileArgIdx !== -1 ? process.argv[fileArgIdx + 1] : null;
  if (fileArgIdx !== -1 && (!fileArgVal || fileArgVal.startsWith('--') || !fs.existsSync(fileArgVal))) {
    console.error('usage: node test/content-integrity.js mojibake --file <path>  (the path must exist)');
    process.exit(2);
  }
  const debugFile = fileArgVal;
  const dataDir = path.join(root, 'data');
  const dataJson = fs.existsSync(dataDir)
    ? fs.readdirSync(dataDir).filter(f => f.endsWith('.json')).map(f => path.join(dataDir, f))
    : [];
  const filesToScan = debugFile ? [debugFile] : [...allHtml, ...dataJson];
  const relOrPath = (p) => (debugFile ? p : rel(p));

  // Text-level signatures, matched against the decoded UTF-8 string. Each one
  // is a fingerprint that only appears when an already-UTF-8 file has been
  // re-interpreted and re-saved as cp1252/Windows-1252 (or vice versa), never
  // in legitimate site copy (this site's content is English-only). Narrowed
  // per-signature to avoid flagging a bare accented letter that could occur in
  // a real loanword (e.g. Portuguese "Ã", French "Â"):
  //   - Ã (U+00C3) is only flagged when immediately followed by a character in
  //     U+0080-U+00BF, the range a UTF-8 continuation byte lands in when a
  //     lead byte 0xC3 is misread as cp1252 (the "Ã©"/"Ã±" shape).
  //   - Â (U+00C2) is only flagged before nbsp/(c)/degree, the three glyphs
  //     that actually turn up on this site (nbsp entities, copyright lines,
  //     temperature figures) once misdecoded.
  //   - "ï»¿" is a real UTF-8 BOM (EF BB BF) misread as cp1252/Latin-1 and
  //     re-saved, i.e. the BOM survived as three ordinary characters instead
  //     of three invisible bytes. Caught separately from the raw-BOM check
  //     below because this shape can appear mid-file, not just at byte 0.
  //   - "â€" is the classic curly-quote/em-dash/ellipsis corruption shape
  //     (â€™, â€œ, â€", â€"...).
  //   - "ðŸ" is an emoji lead-byte (U+1F4XX etc.) misread the same way.
  // Swept across the full live corpus before adding this check (2026-09-03):
  // zero matches on any of the five, so none of this is a live false positive
  // today; it stays a pure regression guard.
  const SIGNATURES = [
    { name: 'embedded-bom',  re: /\u00EF\u00BB\u00BF/,               label: 'embedded BOM misread as text (U+00EF U+00BB U+00BF)' },
    { name: 'a-tilde-cont',  re: /\u00C3[\u0080-\u00BF]/,            label: 'U+00C3 followed by a UTF-8 continuation byte (double-encoded accented letter)' },
    { name: 'a-circ-narrow', re: /\u00C2[\u00A0\u00A9\u00B0]/,      label: 'U+00C2 before nbsp/copyright/degree (double-encoded symbol)' },
    { name: 'curly-corrupt', re: /\u00E2\u20AC/,                     label: 'U+00E2 U+20AC sequence (double-encoded curly quote/dash/ellipsis)' },
    { name: 'emoji-lead',    re: /\u00F0\u0178/,                     label: 'U+00F0 U+0178 emoji lead-byte (double-encoded emoji)' },
  ];

  for (const filePath of filesToScan) {
    const buf = fs.readFileSync(filePath);
    checked['mojibake'].files++;

    if (buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
      issues.push(`[MOJIBAKE] ${relOrPath(filePath)} — file starts with a UTF-8 BOM (EF BB BF); see AGENTS.md "UTF-8 Without BOM"`);
    }

    const content = buf.toString('utf8');
    for (const sig of SIGNATURES) {
      const m = content.match(sig.re);
      if (m) {
        issues.push(`[MOJIBAKE] ${relOrPath(filePath)} — ${sig.label}: "${m[0]}"`);
      }
    }
  }
}

// ── Check 27: testimonial-hub-cap ───────────────────────────────────────────────
// See the docblock above for the full rationale (P6-49, tasks/backlog.md). Enforces
// the "a review may appear on at most 2 hubs" rule and the "never invent a
// testimonial" rule from ground-truth live HTML, instead of by hand via
// tasks/testimonial-usage.md.
//
// DEBUG: `--file <path>` (may live outside the repo) is ADDED to the real hub
// scan as one more hub, not a restriction to it alone, unlike this file's other
// `--file` checks, so a fixture can supply the 3rd use of an already-at-cap
// review. Only honored in this check. In `--file` mode, findings are reported
// directly and neither baseline is consulted or required to pass. Because the
// real corpus is always scanned too, `--file` against any page resurfaces the
// verbatim mismatches the committed baseline already carries; read the cap and
// verbatim sections separately rather than the exit code alone.
if (run('testimonial-hub-cap')) {
  checked['testimonial-hub-cap'] = { hubFiles: 0, reviews: 0 };

  const fileArgIdx = process.argv.indexOf('--file');
  const fileArgVal = fileArgIdx !== -1 ? process.argv[fileArgIdx + 1] : null;
  if (fileArgIdx !== -1 && (!fileArgVal || fileArgVal.startsWith('--') || !fs.existsSync(fileArgVal))) {
    console.error('usage: node test/content-integrity.js testimonial-hub-cap --file <path-to-html>  (the path must exist)');
    process.exit(2);
  }
  // Resolved to absolute so a relative --file value (e.g. "pages/foo.html") can
  // never collide with the already-absolute hubFiles entries below and get
  // scanned twice, once under each spelling.
  const debugFile = fileArgVal ? path.resolve(fileArgVal) : null;

  const BASELINE_PATH = path.join(root, 'test', 'testimonial-hub-cap-baseline.json');
  const WRITE_BASELINE = process.argv.includes('--write-testimonial-baseline');
  if (WRITE_BASELINE && debugFile) {
    console.error('usage: --write-testimonial-baseline cannot be combined with --file: the baseline must be regenerated from the real tree only, never from a fixture.');
    process.exit(2);
  }

  // HUB SET, derived from a pattern rather than a literal list. Matches
  // AGENTS.md's three hub families: per-city (`appliance-repair-<city>-ca.html`),
  // luxury per-city (`luxury-appliance-repair-<city>-ca.html`), and per-
  // appliance/brand/cost (`<slug>-orange-county.html`, which also covers
  // appliance-repair-cost-orange-county.html). index.html and
  // pages/testimonials.html match none of these and are excluded automatically,
  // per the rule ("homepage + testimonials page don't count").
  const HUB_NAME_PATTERNS = [
    /^appliance-repair-.*-ca\.html$/,
    /^luxury-appliance-repair-.*-ca\.html$/,
    /-orange-county\.html$/,
    // Brand x city pages (`<brand>-appliance-repair-<city>-ca.html`, e.g.
    // viking-appliance-repair-pico-rivera-ca.html). They end in `-ca.html` but do not
    // start with `appliance-repair-` or `luxury-`, so none of the patterns above reach
    // them. The negative lookahead keeps this from re-matching those two families.
    /^(?!appliance-repair-|luxury-)[a-z0-9-]+-appliance-repair-[a-z0-9-]+-ca\.html$/,
  ];
  const hubFiles = pages.filter(f => HUB_NAME_PATTERNS.some(re => re.test(path.basename(f))));
  // debugFile is already resolved to an absolute path above, so this dedupe
  // catches the case where --file names a real hub page (e.g. a relative
  // spelling of one already in hubFiles) rather than an external fixture;
  // without it that hub would be scanned twice and its real 1-2 uses would
  // read as a false cap breach or a false verbatim mismatch.
  const scanFiles = debugFile && !hubFiles.includes(debugFile) ? [...hubFiles, debugFile] : hubFiles;
  const relOrPath = (p) => (debugFile && p === debugFile ? p : rel(p));

  // The four reviews grandfathered onto 3 hubs by the rule itself
  // (.claude/skills/testimonial-selection/SKILL.md, tasks/testimonial-usage.md). Every other review
  // is capped at 2.
  const GRANDFATHERED = new Set(['molla islam', 'joellyn meadows', 'lilya raupova', 'katie anne salen']);

  const testimonialsJson = JSON.parse(fs.readFileSync(path.join(root, 'data', 'testimonials.json'), 'utf8'));
  const poolByName = new Map(); // normalized name -> pool record (every name in the pool is unique, verified 2026-09-03)
  for (const r of testimonialsJson.reviews) {
    if (typeof r.name === 'string') poolByName.set(r.name.trim().toLowerCase(), r);
  }

  // Word-only normalization: decode the entities this corpus actually carries
  // (reusing decodeEntities from the shared dollar-range helpers above), then
  // collapse every remaining punctuation character to a space so a missing
  // space after a period, or an em dash rendered as a comma, is not mistaken
  // for a real wording change.
  const stripPunct = (s) => decodeEntities(s)
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  function walkHubReviews(node, out) {
    if (Array.isArray(node)) { node.forEach(n => walkHubReviews(n, out)); return; }
    if (!node || typeof node !== 'object') return;
    if (node['@type'] === 'Review' && node.author && typeof node.author.name === 'string') {
      out.push({ name: node.author.name, body: typeof node.reviewBody === 'string' ? node.reviewBody : '' });
    }
    for (const v of Object.values(node)) if (v && typeof v === 'object') walkHubReviews(v, out);
  }

  const hubsByName = new Map(); // normalized name -> Set of hub relPaths
  const verbatimFindings = []; // { key, filePath, name, body, poolBody }

  for (const filePath of scanFiles) {
    checked['testimonial-hub-cap'].hubFiles++;
    const content = fs.readFileSync(filePath, 'utf8');
    const relPath = relOrPath(filePath);
    const reviewsOnPage = [];
    for (const m of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      let parsed; try { parsed = JSON.parse(m[1]); } catch { continue; } // jsonld-valid reports parse errors
      walkHubReviews(parsed, reviewsOnPage);
    }
    for (const rv of reviewsOnPage) {
      checked['testimonial-hub-cap'].reviews++;
      const nameKey = rv.name.trim().toLowerCase();

      if (!hubsByName.has(nameKey)) hubsByName.set(nameKey, new Set());
      hubsByName.get(nameKey).add(relPath);

      const poolRec = poolByName.get(nameKey);
      if (!poolRec || typeof poolRec.body !== 'string') {
        verbatimFindings.push({ key: `${relPath}|${nameKey}`, filePath, relPath, name: rv.name, body: rv.body, poolBody: null });
        continue;
      }
      const cardWords = stripPunct(rv.body);
      const poolWords = stripPunct(poolRec.body);
      // A shortened display quote must be a WORD-level prefix of the pool body.
      // A raw string startsWith() would accept a quote cut mid-word ("whirlp"
      // against "whirlpool"), which is a truncation defect, not a shortening
      // (PR #806 review).
      const isWordPrefix = cardWords.length > 0
        && (poolWords === cardWords || poolWords.startsWith(cardWords + ' '));
      const ok = cardWords === poolWords
        || poolRec.bodyHasTypos === true
        || isWordPrefix;
      if (!ok) {
        verbatimFindings.push({ key: `${relPath}|${nameKey}`, filePath, relPath, name: rv.name, body: rv.body, poolBody: poolRec.body });
      }
    }
  }

  const capFindings = [];
  for (const [nameKey, hubSet] of hubsByName) {
    const cap = GRANDFATHERED.has(nameKey) ? 3 : 2;
    if (hubSet.size > cap) {
      capFindings.push({ key: nameKey, count: hubSet.size, cap, hubs: [...hubSet].sort() });
    }
  }

  if (WRITE_BASELINE) {
    const baseline = {
      _README: [
        'BASELINE FOR THE testimonial-hub-cap CHECK (P6-49, tasks/backlog.md). This is a',
        'RATCHET, not an allowlist, matching test/faq-cost-table-baseline.json and',
        'test/img-dimension-baseline.json.',
        '',
        'capEntries: a reviewer name (normalized) already rendered on MORE hubs than the',
        '≤2-hubs rule allows (≤3 for the four grandfathered exceptions in',
        '.claude/skills/testimonial-selection/SKILL.md). The check FAILS on any name over cap not listed here,',
        'and on any listed entry no longer over cap (fixed; remove it). Do NOT add an',
        'entry to make a failing run pass; a new overage is a bug on the hub page, not a',
        'number to record here.',
        '',
        'verbatimEntries: a "<hub page>|<normalized reviewer name>" whose rendered Review',
        'body does not trace back to data/testimonials.json (see the check\'s docblock for',
        'the three allowed forms: exact modulo punctuation, bodyHasTypos:true, or a',
        'punctuation-normalized prefix). Same ratchet semantics.',
        '',
        'Regenerate from the current tree with:',
        '  node test/content-integrity.js testimonial-hub-cap --write-testimonial-baseline',
      ],
      recorded: new Date().toISOString().slice(0, 10),
      capEntries: Object.fromEntries(capFindings.map(f => [f.key, { count: f.count, cap: f.cap, hubs: f.hubs }])),
      verbatimEntries: Object.fromEntries(verbatimFindings.map(f => [f.key, { name: f.name, body: f.body, poolBody: f.poolBody }])),
    };
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(baseline, null, 2) + '\n');
    console.log(`[TESTIMONIAL-HUB-CAP] wrote ${capFindings.length} capEntries + ${verbatimFindings.length} verbatimEntries to test/testimonial-hub-cap-baseline.json`);
  } else if (debugFile) {
    // Debug mode: report directly, do not consult or require the baseline. The
    // fixture lives outside the repo (or is a real page copied in) and was never
    // meant to be baselined.
    for (const f of capFindings) {
      issues.push(`[TESTIMONIAL-HUB-CAP] "${f.name || f.key}" appears on ${f.count} hubs (cap ${f.cap}): ${f.hubs.join(', ')}`);
    }
    for (const f of verbatimFindings) {
      issues.push(`[TESTIMONIAL-HUB-CAP] ${f.relPath}: "${f.name}"'s reviewBody does not match data/testimonials.json verbatim (nor bodyHasTypos, nor a punctuation-normalized prefix)`);
    }
  } else {
    const baselineRaw = fs.existsSync(BASELINE_PATH)
      ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'))
      : { capEntries: {}, verbatimEntries: {} };
    const capBaselineKeys = new Set(Object.keys(baselineRaw.capEntries || {}));
    const verbatimBaselineKeys = new Set(Object.keys(baselineRaw.verbatimEntries || {}));
    checked['testimonial-hub-cap'].capBaselineCount = capBaselineKeys.size;
    checked['testimonial-hub-cap'].verbatimBaselineCount = verbatimBaselineKeys.size;

    const capFoundKeys = new Set(capFindings.map(f => f.key));
    for (const f of capFindings) {
      if (!capBaselineKeys.has(f.key)) {
        issues.push(`[TESTIMONIAL-HUB-CAP] "${f.name || f.key}" appears on ${f.count} hubs (cap ${f.cap}): ${f.hubs.join(', ')}; not in test/testimonial-hub-cap-baseline.json capEntries. Move it off a hub, or run --write-testimonial-baseline if this is pre-existing debt.`);
      }
    }
    for (const key of capBaselineKeys) {
      if (capFoundKeys.has(key)) continue;
      issues.push(`[TESTIMONIAL-HUB-CAP] "${key}" listed in test/testimonial-hub-cap-baseline.json capEntries but is no longer over cap. Remove it from the baseline.`);
    }

    const verbatimFoundKeys = new Set(verbatimFindings.map(f => f.key));
    for (const f of verbatimFindings) {
      if (!verbatimBaselineKeys.has(f.key)) {
        issues.push(`[TESTIMONIAL-HUB-CAP] ${f.relPath}: "${f.name}"'s reviewBody does not match data/testimonials.json verbatim; not in test/testimonial-hub-cap-baseline.json verbatimEntries. Fix the body text, or run --write-testimonial-baseline if this is pre-existing debt.`);
      }
    }
    for (const key of verbatimBaselineKeys) {
      if (verbatimFoundKeys.has(key)) continue;
      const [pageRel] = key.split('|');
      const pageExists = fs.existsSync(path.join(root, pageRel));
      issues.push(`[TESTIMONIAL-HUB-CAP] "${key}" listed in test/testimonial-hub-cap-baseline.json verbatimEntries but ${pageExists ? 'is no longer flagged (fixed, or the review was removed)' : 'the page no longer exists'}. Remove it from the baseline.`);
    }
  }
}

// ── Check 28: hub-redesign ───────────────────────────────────────────────────
// See the docblock above. Every tracked page with a `hub-hero` must carry the
// `expect-strip`, or be listed (with a reason) in test/hub-redesign-baseline.json.
// The baseline only shrinks: it fails when a listed page has the strip, or does
// not exist.
if (run('hub-redesign')) {
  checked['hub-redesign'] = { hubs: 0, baselined: 0, v2: 0 };
  // A v2 hub (2026-11 template, `<main class="v2">`) is a class TOKEN match: exact
  // `v2-hero`, never `v2-hero-grid` / `v2-hero-photo` / `v2-hero-lead`.
  const V2_HERO_RE = /\bclass="(?:[^"]*\s)?v2-hero(?:\s[^"]*)?"/;

  let tracked;
  try {
    tracked = require('child_process')
      .execFileSync('git', ['ls-files', '*.html'], { cwd: root, encoding: 'utf8' })
      .split('\n').map(l => l.trim()).filter(Boolean);
  } catch (e) {
    tracked = allHtml.map(rel);
  }

  const BASELINE_PATH = path.join(root, 'test', 'hub-redesign-baseline.json');
  let baseline = {};
  try {
    baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  } catch (e) {
    issues.push(`[HUB-REDESIGN] cannot read test/hub-redesign-baseline.json: ${e.message}`);
  }
  checked['hub-redesign'].baselined = Object.keys(baseline).length;

  const trackedSet = new Set(tracked);
  for (const relPath of tracked) {
    const abs = path.join(root, relPath);
    if (!fs.existsSync(abs)) continue;
    const content = fs.readFileSync(abs, 'utf8');
    const hasLegacy = content.includes('class="hub-hero"');
    const hasV2 = V2_HERO_RE.test(content);
    if (!hasLegacy && !hasV2) continue;
    checked['hub-redesign'].hubs++;
    const listed = Object.prototype.hasOwnProperty.call(baseline, relPath);
    if (hasV2) {
      checked['hub-redesign'].v2++;
      if (hasLegacy) {
        issues.push(`[HUB-REDESIGN] ${relPath} has BOTH class="hub-hero" and a v2-hero section (half-migrated). A v2 page carries the v2 hero only; remove the legacy hub-hero markup.`);
      }
      if (listed) {
        issues.push(`[HUB-REDESIGN] ${relPath} uses the v2 hub template (v2-hero) but is still listed in test/hub-redesign-baseline.json. Remove it from the baseline.`);
      }
      continue;
    }
    const hasStrip = content.includes('class="expect-strip"');
    if (!hasStrip && !listed) {
      issues.push(`[HUB-REDESIGN] ${relPath} has class="hub-hero" but no class="expect-strip" (legacy hub layout). Copy the new hub design from a redesigned hub (see .claude/commands/seo-hub.md), or, for a deliberate hold, add it to test/hub-redesign-baseline.json with a reason.`);
    }
    if (hasStrip && listed) {
      issues.push(`[HUB-REDESIGN] ${relPath} already has class="expect-strip" but is still listed in test/hub-redesign-baseline.json. Remove it from the baseline.`);
    }
  }
  for (const relPath of Object.keys(baseline)) {
    if (!trackedSet.has(relPath) && !fs.existsSync(path.join(root, relPath))) {
      issues.push(`[HUB-REDESIGN] ${relPath} is listed in test/hub-redesign-baseline.json but the file does not exist. Remove it from the baseline.`);
    }
  }
}

// ── Check 29: brand-tile-links ───────────────────────────────────────────────
// See the docblock above.
if (run('brand-tile-links')) {
  checked['brand-tile-links'] = { pages: 0, tiles: 0, linked: 0 };
  const rrSrc = fs.readFileSync(path.join(root, 'pages', 'recent-repairs.html'), 'utf8').replace(/\r\n/g, '\n');
  const stemOf = u => u.split('/').pop().replace(/\.(?:jpg|png|webp)$/, '').replace(/-(?:480w|800w|1024w)$/, '');
  const idByStem = {};
  for (const c of rrSrc.matchAll(/<div class="repair-card"([^>]*)>([\s\S]*?)(?=<div class="repair-card"|<\/section>|<\/main>)/g)) {
    const id = (c[1].match(/id="([^"]+)"/) || [])[1];
    if (!id) continue;
    for (const m of c[2].matchAll(/src="([^"]+\.(?:jpg|png|webp))"/g)) {
      const st = stemOf(m[1]);
      if (!idByStem[st]) idByStem[st] = id;
    }
  }
  for (const f of pages) {
    const src = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
    if (!/class="v2-cross"/.test(src)) continue;
    checked['brand-tile-links'].pages++;
    for (const t of src.match(/<article class="v2-job[\s\S]*?<\/article>/g) || []) {
      const im = t.match(/<img[^>]*src="([^"]+)"/);
      if (!im) continue;
      checked['brand-tile-links'].tiles++;
      const id = idByStem[stemOf(im[1])];
      if (!id) continue;
      const a = t.match(/<a class="v2-link" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
      const want = 'recent-repairs.html#' + id;
      if (!a || a[1] !== want || !/^See this repair\b/.test(a[2].replace(/<[^>]*>/g, '').trim())) {
        issues.push(`[BRAND-TILE-LINKS] ${rel(f)}: the tile for ${stemOf(im[1])} has an entry on pages/recent-repairs.html (#${id}) but links to ${a ? a[1] : 'nothing'}; it must link to ${want} with the label "See this repair".`);
      } else checked['brand-tile-links'].linked++;
    }
  }
}

// ── Check 30: picture-source-parity ─────────────────────────────────────────
// See the docblock above.
if (run('picture-source-parity')) {
  checked['picture-source-parity'] = { files: 0, pictures: 0 };
  const stemOf = u => u.split('/').pop().split('?')[0]
    .replace(/\.(?:jpe?g|png|webp|avif)$/i, '')
    .replace(/-(?:\d+w|card-\d+w)$/, '');
  for (const f of allHtml) {
    const src = fs.readFileSync(f, 'utf8');
    let any = false;
    for (const p of src.matchAll(/<picture[^>]*>([\s\S]*?)<\/picture>/g)) {
      const img = p[1].match(/<img[^>]*\ssrc="([^"]+)"/);
      if (!img) continue;
      any = true;
      checked['picture-source-parity'].pictures++;
      const want = stemOf(img[1]);
      const others = new Set();
      for (const s of p[1].matchAll(/<source[^>]*\ssrcset="([^"]+)"/g)) {
        for (const cand of s[1].split(',')) {
          const url = cand.trim().split(/\s+/)[0];
          if (url && stemOf(url) !== want) others.add(stemOf(url));
        }
      }
      if (others.size) {
        issues.push(`[PICTURE-SOURCE-PARITY] ${rel(f)}: a <picture> whose <img> is ${want} serves ${[...others].join(', ')} in its <source>; browsers show the <source>, so both must be the same image.`);
      }
    }
    if (any) checked['picture-source-parity'].files++;
  }
}

// ── Check 31: jobs-lead ─────────────────────────────────────────────────────
// See the docblock above. Rules (a) length and (b) wording are ratcheted via
// test/jobs-lead-baseline.json; (c) link count and (d) link resolution are not.
if (run('jobs-lead')) {
  checked['jobs-lead'] = { pages: 0, leads: 0, links: 0, baselined: 0 };
  const MAX_WORDS = 60;
  const MAX_LINKS = 3;
  const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december';
  const BANNED_RE = new RegExp('\\b(latest|newest|this week|this month|this year|this (?:' + MONTHS + '))\\b', 'i');

  let tracked;
  try {
    tracked = require('child_process')
      .execFileSync('git', ['ls-files', 'pages/*.html'], { cwd: root, encoding: 'utf8' })
      .split('\n').map(l => l.trim()).filter(Boolean);
  } catch (e) {
    tracked = allHtml.map(rel).filter(p => p.startsWith('pages/'));
  }
  tracked = tracked.filter(p => /^pages\/[^/]+\.html$/.test(p));

  const rrSrc = fs.readFileSync(path.join(root, 'pages', 'recent-repairs.html'), 'utf8');
  const rrIds = new Set([...rrSrc.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));

  const BASELINE_PATH = path.join(root, 'test', 'jobs-lead-baseline.json');
  let baseline = {};
  try {
    baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  } catch (e) {
    issues.push(`[JOBS-LEAD] cannot read test/jobs-lead-baseline.json: ${e.message}`);
  }
  checked['jobs-lead'].baselined = Object.keys(baseline).length;

  for (const relPath of tracked) {
    const abs = path.join(root, relPath);
    if (!fs.existsSync(abs)) continue;
    const content = fs.readFileSync(abs, 'utf8');
    const h2 = content.indexOf('<h2 id="jobs-title"');
    if (h2 === -1) continue;
    checked['jobs-lead'].pages++;
    const headEnd = content.indexOf('</div>', h2);
    const head = content.slice(h2, headEnd === -1 ? content.length : headEnd);
    const lead = head.match(/<p\b[^>]*>([\s\S]*?)<\/p>/);
    const listed = Object.prototype.hasOwnProperty.call(baseline, relPath);
    let softFail = false;
    if (lead) {
      checked['jobs-lead'].leads++;
      const text = lead[1].replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
      const words = text ? text.split(' ').length : 0;
      if (words > MAX_WORDS) {
        softFail = true;
        if (!listed) issues.push(`[JOBS-LEAD] ${relPath}: rule a (length), lead is ${words} words, limit ${MAX_WORDS}. Shorten it to name at most a few highlighted jobs, or, for a deliberate hold, list the page in test/jobs-lead-baseline.json with a reason.`);
      }
      const banned = text.match(BANNED_RE);
      if (banned) {
        softFail = true;
        if (!listed) issues.push(`[JOBS-LEAD] ${relPath}: rule b (wording), lead contains "${banned[1]}"; a lead must never claim to be current. Reword it, or list the page in test/jobs-lead-baseline.json with a reason.`);
      }

      const leadLinks = [...lead[1].matchAll(/<a\b[^>]*\shref="recent-repairs\.html#([^"]*)"/g)].map(m => m[1]);
      checked['jobs-lead'].links += leadLinks.length;
      if (leadLinks.length > MAX_LINKS) {
        issues.push(`[JOBS-LEAD] ${relPath}: rule c (link count), lead links ${leadLinks.length} jobs, limit ${MAX_LINKS}.`);
      }
      if (leadLinks.length) {
        // The page's own tiles: a.v2-link hrefs inside article.v2-job elements.
        const tileIds = new Set();
        for (const art of content.matchAll(/<article class="v2-job[^"]*"[^>]*>([\s\S]*?)<\/article>/g)) {
          for (const m of art[1].matchAll(/<a\b[^>]*class="v2-link"[^>]*\shref="recent-repairs\.html#([^"]*)"|<a\b[^>]*\shref="recent-repairs\.html#([^"]*)"[^>]*class="v2-link"/g)) {
            tileIds.add(m[1] || m[2]);
          }
        }
        for (const id of leadLinks) {
          if (!rrIds.has(id)) {
            issues.push(`[JOBS-LEAD] ${relPath}: rule d (resolves), lead links recent-repairs.html#${id} but no id="${id}" exists on pages/recent-repairs.html.`);
          }
          if (!tileIds.has(id)) {
            issues.push(`[JOBS-LEAD] ${relPath}: rule d (is a tile), lead links recent-repairs.html#${id} but no v2-link tile on this page points to it; a highlighted job must be one of the page's own tiles.`);
          }
        }
      }
    }
    if (listed && !softFail) {
      issues.push(`[JOBS-LEAD] ${relPath} passes rules a and b but is still listed in test/jobs-lead-baseline.json. Remove it from the baseline.`);
    }
  }
  const trackedSet = new Set(tracked);
  for (const relPath of Object.keys(baseline)) {
    if (!trackedSet.has(relPath) && !fs.existsSync(path.join(root, relPath))) {
      issues.push(`[JOBS-LEAD] ${relPath} is listed in test/jobs-lead-baseline.json but the file does not exist. Remove it from the baseline.`);
    }
  }
}

// ── Check 32: v2-reviews-grid ───────────────────────────────────────────────
// See the docblock above.
if (run('v2-reviews-grid')) {
  checked['v2-reviews-grid'] = { files: 0, containers: 0 };
  const vg_idx = process.argv.indexOf('--file');
  const vg_val = vg_idx !== -1 ? process.argv[vg_idx + 1] : null;
  if (vg_idx !== -1 && (!vg_val || vg_val.startsWith('--') || !fs.existsSync(vg_val))) {
    console.error('usage: node test/content-integrity.js v2-reviews-grid --file <path-to-html>  (the path must exist)');
    process.exit(2);
  }
  for (const f of (vg_val ? [vg_val] : allHtml)) {
    const src = fs.readFileSync(f, 'utf8');
    let any = false;
    for (const m of src.matchAll(/<div class="(v2-reviews(?:\s[^"]*)?)">/g)) {
      const start = m.index + m[0].length;
      const divRe = /<(\/?)div\b[^>]*>/g;
      divRe.lastIndex = start;
      let depth = 1, end = src.length, d;
      while ((d = divRe.exec(src))) {
        depth += d[1] ? -1 : 1;
        if (!depth) { end = d.index; break; }
      }
      const cards = (src.slice(start, end).match(/<figure class="v2-review"/g) || []).length;
      const has3 = /(?:^|\s)v2-reviews--3(?:\s|$)/.test(m[1]);
      any = true;
      checked['v2-reviews-grid'].containers++;
      const where = vg_val ? f : rel(f);
      if (cards % 3 === 0 && !has3) {
        issues.push(`[V2-REVIEWS-GRID] ${where}: a .v2-reviews container holds ${cards} cards but lacks the v2-reviews--3 modifier, so it renders as 2 columns and leaves an orphan card. Add class "v2-reviews--3" (a multiple of 3 needs the 3-column grid).`);
      } else if (cards % 3 !== 0 && has3) {
        issues.push(`[V2-REVIEWS-GRID] ${where}: a .v2-reviews container holds ${cards} cards (not a multiple of 3) but carries v2-reviews--3, which leaves an orphan on a 3-column row. Remove "v2-reviews--3", or change the card count to a multiple of 3.`);
      }
    }
    if (any) checked['v2-reviews-grid'].files++;
  }
}

// ── Report ────────────────────────────────────────────────────────────────────
// Informational title-length report — printed regardless of enforced-check
// outcome, and never affects the exit code.
if (checked['title-length'] && checked['title-length'].offenders.length) {
  const { limit, offenders } = checked['title-length'];
  console.log(`\nℹ️  title-length (informational, not enforced): ${offenders.length} <title> tag(s) exceed ${limit} chars (SERP truncation):`);
  offenders.slice(0, 80).forEach(o => console.log(`     ${o.len}  ${o.file}`));
  if (offenders.length > 80) console.log(`     ... and ${offenders.length - 80} more`);
  console.log('');
}

if (issues.length) {
  const groups = {};
  for (const i of issues) {
    const tag = i.match(/^\[([A-Z-]+)\]/);
    const key = tag ? tag[1] : 'OTHER';
    (groups[key] = groups[key] || []).push(i);
  }
  for (const [key, lines] of Object.entries(groups)) {
    console.error(`\n${key} failures (${lines.length}):`);
    lines.slice(0, 30).forEach(l => console.error('  ' + l));
    if (lines.length > 30) console.error(`  ... and ${lines.length - 30} more`);
  }
  console.error('');
  process.exit(1);
}

const parts = [];
if (checked['review-count'])         parts.push(`review-count matches JSON (${checked['review-count'].expected}) across ${checked['review-count'].files} pages`);
if (checked['testimonial-pill-count']) parts.push(`testimonials All pill (${checked['testimonial-pill-count'].pill}) matches ${checked['testimonial-pill-count'].cards} rendered cards`);
if (checked['testimonial-review-schema']) parts.push(`all ${checked['testimonial-review-schema'].quotedCards} quoted testimonial cards have a Review JSON-LD node`);
if (checked['business-tenure'])      parts.push(`no stale "8+ years" tenure claims in ${checked['business-tenure'].files} files`);
if (checked['meta-desc-len'])        parts.push(`meta descriptions ≤ ${checked['meta-desc-len'].limit} chars on ${checked['meta-desc-len'].files} articles + pages`);
if (checked['og-desc-sync'])         parts.push(`og:description + twitter:description = name="description" on ${checked['og-desc-sync'].files} articles + pages`);
if (checked['schema-headline-sync']) parts.push(`schema headline = H1 on ${checked['schema-headline-sync'].files} articles`);
if (checked['modified-time-sync'])   parts.push(`modified_time meta = dateModified JSON-LD on ${checked['modified-time-sync'].files} articles`);
if (checked['analytics-present'])    parts.push(`analytics.js present on all ${checked['analytics-present'].files} nav pages`);
if (checked['ga-tag'])               parts.push(`Google tag first in <head> on all ${checked['ga-tag'].files} nav pages`);
if (checked['jsonld-valid'])         parts.push(`${checked['jsonld-valid'].blocks} JSON-LD blocks valid across ${checked['jsonld-valid'].files} files`);
if (checked['footer-self-contained']) parts.push(`footer self-contained (no var()) across ${checked['footer-self-contained'].files} pages`);
if (checked['iso8601-timestamps'])   parts.push(`Google timestamps ISO 8601 w/ offset: ${checked['iso8601-timestamps'].stamps} stamps across ${checked['iso8601-timestamps'].files} files`);
if (checked['article-mobile-chrome']) parts.push(`article mobile chrome (.nav-cta hidden + sticky bar) on all ${checked['article-mobile-chrome'].files} articles`);
if (checked['sticky-bar-a11y']) parts.push(`sticky bar named region + aria-hidden emoji on all ${checked['sticky-bar-a11y'].files} pages with one`);
if (checked['testimonial-label-format']) parts.push(`${checked['testimonial-label-format'].labels} reviewer labels (${checked['testimonial-label-format'].v2Labels} on v2 cards) on ${checked['testimonial-label-format'].files} pages: no em dash, trailing city+state joined with &nbsp;`);
if (checked['hamburger-cascade'])    parts.push(`hamburger nav cascade order (unconditional rule before @media override) held on ${checked['hamburger-cascade'].files} files with an inline .nav-hamburger rule`);
if (checked['nav-phone-mobile'])     parts.push(`header .nav-phone class + hide-below-480px rule held on ${checked['nav-phone-mobile'].files} pages with a header tel: link`);
if (checked['non-person-reviewers']) parts.push(`no do-not-display reviewers on ${checked['non-person-reviewers'].files} pages`);
if (checked['contrast-aa'])          parts.push(`WCAG AA contrast on ${checked['contrast-aa'].pairs} same-rule colour pairs across ${checked['contrast-aa'].files} files, var() resolved (${checked['contrast-aa'].skippedVar} rgba()/keyword rules unresolvable; cross-rule + inline-style pairs NOT covered, see P6-15)`);
if (checked['faq-schema-presence']) parts.push(`FAQPage schema present on all ${checked['faq-schema-presence'].pages} pages with a real FAQ accordion`);
if (checked['faq-jsonld-parity']) {
  const c = checked['faq-jsonld-parity'];
  parts.push(`FAQ/JSON-LD parity ratchet held on ${c.pairs} Q&A pairs across ${c.files} pages (debt measured ${c.measuredFields} fields in ${c.measuredFiles} files, baseline declares ${c.baselineFields}/${c.baselineFiles}, see P6-12)`);
}
if (checked['gallery-parity'])       parts.push(`ImageGallery schema matches rendered photos exactly on ${checked['gallery-parity'].pages} page(s) (${checked['gallery-parity'].images} listed images)`);
if (checked['brand-tier'])           parts.push(`brand tiers + fee values match seo-content.md across ${checked['brand-tier'].pages} pages (${checked['brand-tier'].lists} premium lists, ${checked['brand-tier'].fees} fee statements, ${checked['brand-tier'].costTableFlatFees} cost-table rows flagged for stating a flat fee instead of a range, across ${checked['brand-tier'].costTables} cost tables incl. v2-table)`);
if (checked['tel-target'])           parts.push(`all ${checked['tel-target'].links} tel: links dial ${checked['tel-target'].canonical} (${checked['tel-target'].distinct} distinct target${checked['tel-target'].distinct === 1 ? '' : 's'})`);
if (checked['umbrella-range'])       parts.push(`umbrella price ranges hold on ${checked['umbrella-range'].rangesChecked} itemized range(s) against ${checked['umbrella-range'].governingRanges} governing range(s) across ${checked['umbrella-range'].blocks} FAQ/AI-answer blocks in ${checked['umbrella-range'].files} files`);
if (checked['srcset-width'])         parts.push(`srcset width descriptors match decoded pixel width on ${checked['srcset-width'].checkedEntries} entries across ${checked['srcset-width'].files} files (${checked['srcset-width'].skippedDensity} x-density + ${checked['srcset-width'].skippedImplicit1x} implicit-1x + ${checked['srcset-width'].skippedSvg} svg + ${checked['srcset-width'].skippedRemote} remote/data skipped)`);
if (checked['area-served-parity'])   parts.push(`areaServed JSON-LD matches ${checked['area-served-parity'].cities} rendered city cards across ${checked['area-served-parity'].pages} city-card grid page(s) (County, CA region entries exempt)`);
if (checked['hero-preload'])         parts.push(`hero preload <link> present + resolves to the hero image on all ${checked['hero-preload'].files} pages with a hero (${checked['hero-preload'].v2} v2 <picture> heroes matched on srcset + sizes, eager-loaded)`);
if (checked['img-dimensions']) {
  const c = checked['img-dimensions'];
  // Two distinct units, both stated explicitly so neither reads as the other:
  // `flagged` counts <img> OCCURRENCES (a page can repeat the same src on
  // several tags), while `flaggedKeys`/`baselineCount` count unique
  // "page|src" KEYS, the unit the baseline is sized in. In --write-img-baseline
  // mode there is no separate baselineCount (nothing was read back), so fall
  // back to flaggedKeys — the key count just written — never to `flagged`.
  const keyCount = c.baselineCount !== undefined ? c.baselineCount : c.flaggedKeys;
  parts.push(`img width/height ratchet held on ${c.checkedEntries} decoded <img> entries across ${c.files} files (${c.flagged} flagged occurrences = ${c.flaggedKeys} unique page|src keys; baseline covers ${keyCount} keys; ${c.withinTolerance} in-tolerance mismatches, informational)`);
}
if (checked['faq-cost-table-parity']) {
  const c = checked['faq-cost-table-parity'];
  parts.push(`FAQ/cost-table parity ratchet held on ${c.instancesChecked} matched FAQ figure(s) across ${c.blocks} FAQ answers in ${c.files} files with both FAQPage + cost table, old .cost-table or v2-table (baseline covers ${c.baselineCount ?? 0} page|phrase keys, see P6-34)`);
}
if (checked['mojibake'])             parts.push(`no BOM or cp1252-double-encoding signatures across ${checked['mojibake'].files} files`);
if (checked['testimonial-hub-cap']) {
  const c = checked['testimonial-hub-cap'];
  parts.push(`testimonial hub-cap + verbatim ratchet held on ${c.reviews} rendered reviews across ${c.hubFiles} hub pages (cap baseline covers ${c.capBaselineCount ?? 0}, verbatim baseline covers ${c.verbatimBaselineCount ?? 0}, see P6-49)`);
}
if (checked['hub-redesign'])         parts.push(`hub redesign ratchet held: ${checked['hub-redesign'].hubs} hub pages (${checked['hub-redesign'].v2} on the v2 template), ${checked['hub-redesign'].baselined} baselined as not yet redesigned`);
if (checked['brand-tile-links'])     parts.push(`brand-hub job tiles whose photo has a recent-repairs entry link to it: ${checked['brand-tile-links'].linked} of ${checked['brand-tile-links'].tiles} tiles on ${checked['brand-tile-links'].pages} brand hubs`);
if (checked['picture-source-parity']) parts.push(`<picture> source and img show the same image on ${checked['picture-source-parity'].pictures} pictures across ${checked['picture-source-parity'].files} files`);
if (checked['jobs-lead'])            parts.push(`jobs-lead: ${checked['jobs-lead'].leads} Recent Repairs leads checked on ${checked['jobs-lead'].pages} pages with a jobs section (${checked['jobs-lead'].links} highlighted-job links, each a tile with a recent-repairs card; ${checked['jobs-lead'].baselined} pages baselined for length/wording)`);
if (checked['v2-reviews-grid'])      parts.push(`v2-reviews grid modifier matches card count on ${checked['v2-reviews-grid'].containers} containers across ${checked['v2-reviews-grid'].files} files`);
if (checked['title-length'])         parts.push(`title-length: ${checked['title-length'].offenders.length}/${checked['title-length'].scanned} titles > ${checked['title-length'].limit} chars (informational)`);
console.log(`content-integrity: ${parts.join('; ')}.`);
