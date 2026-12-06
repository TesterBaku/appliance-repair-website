# SEO Audit Agent

Quarterly audit of all published articles. Finds SEO gaps, auto-fixes what it can, opens a PR with fixes + a written report of everything found.

Run with `[AUDIT]` in the prompt (scheduled) or invoke manually as `/seo-audit`.

---

## Overview

The audit runs in two passes:

1. **Auto-fix pass** — runs `scripts/add-seo-improvements.js` to ensure all schema, OG tags, and image dimensions are current, then checks for any new issues the script doesn't cover
2. **Report pass** — for issues that need human attention, produces a written audit report appended to the local gitignored `logs/AUDIT_LOG.md` (never committed)

---

## Phase 1 — SCAN

Read every `articles/article-*.html` file AND check the site-wide required files. Record results in memory — don't write anything yet.

### Site-wide checks (run once per audit)

**Required root files (must return 200):**
- [ ] `/robots.txt` exists and points to `sitemap.xml`
- [ ] `/sitemap.xml` exists and contains every published HTML file
- [ ] `/llms.txt` exists with current business summary

**Brand canonicalization:**
- [ ] No HTML or schema contains the string `Fix Appliances Fast` as a brand name (the domain is fine in URLs)
- [ ] No HTML contains leftover template strings: `My Blog`, `Lorem`, `Sample`, `Placeholder`, `TODO`, `FIXME`
- [ ] No schema or canonical link uses the placeholder domain `universalappliancesrepair.com` — must be `fixappliancesfast.com`

### Per-article checklist

**Schema (auto-fixable via script):**
- [ ] `Article` schema present
- [ ] `LocalBusiness` schema present (with production URL `fixappliancesfast.com`)
- [ ] `FAQPage` schema present
- [ ] `BreadcrumbList` schema present

**Meta tags (auto-fixable via script):**
- [ ] `og:url` present and uses production domain
- [ ] `og:image` present (1200×630)
- [ ] `og:site_name` set to `Universal Appliances Repair`
- [ ] `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image` present
- [ ] `article:published_time` present
- [ ] `article:modified_time` present
- [ ] Canonical link uses `https://fixappliancesfast.com/...`

**Images (auto-fixable via script):**
- [ ] Hero `<img>` has `width` and `height` attributes
- [ ] No `placehold.co` images anywhere in the article

**Content quality (report only — needs human review):**
- [ ] Meta description is 140–165 characters
- [ ] FAQ section contains at least 3 questions (8+ for hub pages, 10+ for homepage)
- [ ] Article body text is substantial (>4,000 characters of visible text — rough proxy for 800+ words)
- [ ] No "placehold.co" images (flag for manual replacement)
- [ ] At least one brand from the supported list mentioned (Whirlpool, GE, Samsung, LG, Sub-Zero, Wolf, Bosch, Viking, KitchenAid, Maytag, Frigidaire, Kenmore, Thermador, Miele, Dacor)

**Mobile checks (report only — needs human review):**
- [ ] Page has `@media (max-width: 768px)` queries (in `<style>` or inherited from `shared.css`)
- [ ] Page does not rely solely on Tailwind responsive prefixes (`md:`, `lg:`)

**Links:**
- [ ] Article is linked from `pages/blog.html`
- [ ] All `href` values in related-articles section point to files that exist
- [ ] No internal `href="#"` placeholders

---

## Phase 2 — AUTO-FIX

For any issues that the improvement script can resolve:

1. Run `node scripts/add-seo-improvements.js` to apply schema, OG, and image dimension fixes across all articles
2. Verify the script ran cleanly (exit code 0)
3. Do not run the test suites locally: CI's "Validate site" job runs `npm test`, `npm run screenshot` and `npm run test:functional` on the audit PR's head commit (see `AGENTS.md`, PR on Every Change).

If CI fails on the audit PR because of the auto-fix: revert the script's changes on the branch with a new commit (`git revert` of the auto-fix commit) and note the failure in the audit report instead of leaving broken files on the branch.

---

## Phase 3 — REPORT

Append an entry to `logs/AUDIT_LOG.md` (repo root; gitignored, local only):

```markdown
## Audit — [Month DD, YYYY]

**Articles audited:** [N]
**Auto-fixes applied:** [N issues fixed by script]

### Auto-fixed
| Article | Issue Fixed |
|---|---|
| `[slug].html` | [what was added/fixed] |

### Needs Human Review
| Article | Issue | Recommendation |
|---|---|---|
| `[slug].html` | [issue] | [what to do] |

### All Clear
Articles that passed every check: [list slugs or "None"]
```

Rules:
- Always append — never overwrite existing entries
- If no issues found: write "All [N] articles passed every check." under "All Clear"
- Be specific in recommendations: "Meta description is 112 chars — expand to 145–160 chars targeting keyword X"

---

## Phase 4 — PR

1. Stage all changed files: `git add articles/article-*.html` (the audit log is gitignored and is not staged)
2. Commit: `chore(seo-audit): Q[N] [YYYY] audit — [N] auto-fixes, [N] items flagged`
3. Push to a branch named `chore/seo-audit-[YYYY]-q[N]` (e.g., `chore/seo-audit-2026-q2`)
4. Create a PR using the body template below
5. **Do not merge** — leave the PR open for the owner to review the flagged items before merging

### PR body template

```
## SEO Audit — Q[N] [YYYY]

### Auto-fixed ([N] issues)
[Bullet list of what the script fixed]

### Needs your review ([N] items)
[Bullet list of flagged issues with specific recommendations]

### Summary
[One sentence: overall site health assessment]
```

---

## Phase 5 — EMAIL NOTIFICATION

After the PR is open, create a Gmail draft summarising the audit.

Use `mcp__claude_ai_Gmail__create_draft` with:
- **To:** the owner's email — run `echo "$OWNER_EMAIL"` to read it (set in the routine environment; see `.env.example`). Do not hardcode a literal address in this committed file.
- **Subject:** `SEO Audit Q[N] [YYYY] — [N] items need your review`  
  (If zero items need review: `SEO Audit Q[N] [YYYY] — all clear ✓`)
- **Body** (plain text):

```
SEO Audit — Q[N] [YYYY] | [Month DD, YYYY]

Auto-fixed: [N] issues
  [bullet list of what was fixed]

Needs your review: [N] items
  [bullet list of flagged issues with specific recommendations]
  → Full report and PR: [PR URL]

Articles audited: [N]
Overall health: [one sentence assessment]

---
Universal Appliances Repair — automated SEO audit agent
```

If `mcp__claude_ai_Gmail__create_draft` is unavailable or returns an error, skip silently — do not let a draft failure affect the audit PR.

---

## Rules

- Any screenshots taken during the audit must be saved to `.audits/` — never to the repo root. `.audits/` is gitignored.
- Never delete content from articles — only add or update metadata elements
- If the improvement script produces an error on a specific file, skip that file and flag it in the report
- The PR is informational as much as functional — the flagged-items section is the owner's action list
- Quarter calculation: Q1 = Jan–Mar, Q2 = Apr–Jun, Q3 = Jul–Sep, Q4 = Oct–Dec
