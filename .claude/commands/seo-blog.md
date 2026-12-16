# SEO Blog Agent

Full-cycle agent: research → propose → create → test → demo → iterate → PR → review → merge.

Follow every phase in order. Do not skip phases or combine steps.

---

## Run Modes

### Interactive (manual `/seo-blog` invocation)
- Ask about cost inclusion (Phase 1, step 0)
- Present topic list and wait for user selection
- Show screenshot and wait for user approval before creating PR
- Run review → merge after user approves

### Scheduled (automated Mon/Wed/Fri run)
- Skip cost question — default is **keep out** (no dollar amounts)
- Skip topic selection — default is **topic 1**
- Show screenshot inline in output, then proceed directly to PR (no approval gate)
- Run `/review`, fix any FAILs
- **Merge each PR automatically**, with no human gate, but only once CI "Validate site" is green on the PR's head commit and `/review` returned `✅ APPROVED`
- Log the run in `logs/CONTENT_LOG.md` after all articles are merged

Detect scheduled mode when the prompt contains `[SCHEDULED]`.

**Routine:** ids, schedule and pause status are in AGENTS.md, "Scheduled Automation" (both routines are paused); details and re-enable steps are in `docs/scheduled-automation.md`.
---

## Phase 0 — RESEARCH

**Goal:** Use live web search to find ranking gaps and real user questions before proposing ideas. This makes proposals data-driven rather than rotational.

### Steps

1. Read all existing `article-*.html` filenames and `.claude/skills/seo-content/SKILL.md` to identify the top 5 uncovered city × appliance combinations that look most promising.

2. For each of 3 candidate keyword combinations, run a `WebSearch` to assess the competitive landscape:
   - Search query: `"[appliance] repair [city] CA"`
   - Note: what article types are in the top results? Are they thin (no FAQ, no schema, short word count)? Local directories vs. actual repair businesses?
   - A keyword where the top results are weak (low-quality pages, Yelp/Angi dominating, no how-to content) is a high-opportunity target.

3. For each of the same 3 combinations, search for "people also ask" style questions:
   - Search query: `"[appliance] repair [city] site:reddit.com OR people also ask [appliance] [symptom]"`
   - Extract 2–3 real questions that people actually ask — these go directly into the FAQ section of the article, making it eligible for FAQ rich results.

4. Check for seasonal relevance:
   - If the current month is May–September: prioritize cooling-related appliances (fridge, freezer)
   - If October–March: prioritize heating-related (oven, dryer, range)
   - This angles articles toward what's actively being searched right now

5. Summarize findings in 3–5 bullet points before moving to PROPOSE. For each candidate keyword note:
   - Competition level: **Low** / **Medium** / **High**
   - Top result types: (e.g., "Yelp + one thin blog post")
   - 2 real FAQ questions found

---

## Phase 1 — PROPOSE

**Goal:** Generate targeted, research-backed blog ideas.

### Steps

0. **Ask about costs** — In **interactive mode**: ask _"Should articles include cost/pricing information (repair price ranges, dollar amounts), or keep it out?"_ and wait for the answer. In **scheduled mode**: skip the question, default is keep out.

1. Using findings from Phase 0 and the coverage map from `article-*.html` files, generate **8–10 article ideas** that:
   - Cover a city + appliance + article-type combination not yet published
   - Prioritize keywords where Phase 0 found weak competition or strong question volume
   - Mix article types (at least 3 types represented)
   - Are realistic for a local appliance repair business to rank for

2. Present ideas as a numbered list. For each idea include:
   - **Title** — final H1 / `<title>` text
   - **Slug** — filename without `.html` (e.g., `article-washer-repair-irvine`)
   - **Primary keyword** — the exact phrase to optimize for
   - **Type** — which article type from the rules (local service, cost guide, etc.)
   - **Why it'll rank** — 1 sentence grounded in Phase 0 findings (competition level, gap found, question volume)
   - **FAQ seeds** — 2 real questions from Phase 0 research to include in the article's FAQ section

3. **Interactive mode**: Ask _"Which topic(s) do you want to create? Enter numbers (e.g., 1 or 1,3,5). Or type 'all'."_ and wait for the user's selection.  
   **Scheduled mode**: Auto-select topic 1. Log the selection in output.

---

## Phase 2 — BRANCH

For each selected topic (run one at a time if multiple):

1. Check out `master` and pull latest: `git checkout master && git pull origin master`
2. Create branch: `git checkout -b content/<slug>`
   - Use the slug from the selected idea
   - Example: `git checkout -b content/article-washer-repair-irvine`

---

## Phase 3 — CREATE

**Goal:** Build a fully SEO-optimized article page.

### Reference template
Use `article-fridge-maintenance.html` as the structural template. Keep the same:
- Nav and footer: injected partials (`partials/nav-article.html`, `partials/footer.html`); copy them from the template article, then run `npm run build:partials`, which re-stamps them (`npm test` fails on drift)
- Hero section pattern (full-width image, H1, date, read time, gradient overlay)
- Breadcrumb pattern
- Related articles grid (3 cards)
- Embedded `<style>` tag (copy base styles, adjust only what's needed)

### Content
Write real, helpful content, not placeholder text, following `.claude/skills/seo-content/SKILL.md` ("Article Content Requirements" and "Writing rules"). The CTA box reads "Serving [City] and all of Orange County: call or request a repair online".

### SEO elements (required — see `.claude/skills/seo-content/SKILL.md`)
- Head tags, the four schema blocks, keyword placement and city mentions exactly as in `.claude/skills/seo-content/SKILL.md` and `references/schema-templates.md`.
- **Use the FAQ seeds from Phase 0 research** as the basis for the FAQ section — these are real questions people search, which maximises FAQPage rich result eligibility

### Mobile layout
Follow `.claude/skills/mobile-design/SKILL.md`; articles carry their own inline CSS.
### Sticky mobile bar (required on every article)
Clone the bar (CSS and markup) from the template article; the compliant markup and rules are in `.claude/skills/mobile-design/SKILL.md` ("Sticky bottom Call / Request bar"), and the `article-mobile-chrome` and `sticky-bar-a11y` checks enforce them. The Request link path is `../pages/contact.html`.
### Hub-page interlinking (required when applicable)
If the article targets an appliance × city combination that has a published hub page in `pages/`, the article body **must** include exactly one in-body internal link to the matching hub page(s). This is how article link equity flows into the conversion-focused hubs.

Lookup logic before writing the article:
- Check `pages/[appliance]-repair-orange-county.html` — if it exists, the article must link to it once
- Check `pages/appliance-repair-[city-slug]-ca.html` — if it exists, the article must link to it once
- If both exist, link to both (one anchor each, in different paragraphs)
- If neither exists, no hub link is required — note this in the proposal so the user knows the article will be a "leaf" until the hub is built

Anchor-text rules:
- Use natural prose anchors like "our refrigerator repair service in Orange County" or "Irvine appliance repair page"
- Never use raw URLs as anchor text
- Place the link in a body paragraph, not in the hero or FAQ

### Images
Prefer a real job photo from `images/real/` (see `seo-content`, "Real photos"); use Unsplash only for a photo ID you are certain is topically correct. Every image needs a descriptive `alt` with the primary keyword, and the hero `<img>` needs `width="1600"` and the matching `height`.
### Update `pages/blog.html`
Copy an existing `.blog-card` from `pages/blog.html` (it carries `data-category`, the picture/srcset markup and `.blog-date`), change its content to the new article, and fix the relative paths. Then copy the card into the matching `pages/blog/<category>.html` lander with `../../` paths, and run `npm run build:blog-counts` (`sync-blog-counts --check` fails otherwise).

### Commit
```
npm run build:sitemap
npm run build:search
npm run build:blog-counts
git add articles/[slug].html pages/blog.html pages/blog/ sitemap.xml pagefind/
git commit -m "content([slug]): add [short description of topic]"
```

---

## Phase 4 — TEST

Run only the screenshot locally, because Phase 5 reads the file it writes to `test/screenshots/<slug>.png`. Do not run `npm test` or `npm run test:functional` locally: CI's "Validate site" job runs all three on the PR head, the green run is the merge evidence, and an auto-merge must wait for it (see `AGENTS.md`, PR on Every Change). Fix any failures before continuing.

```bash
npm run screenshot  # Playwright screenshots, read by Phase 5
```

Apply the Bug Fix Workflow from `.claude/skills/git-workflow/SKILL.md`:
- Fix one issue at a time
- Re-run the failing test after each fix
- Commit each fix separately: `fix([scope]): [description]`
- Do not proceed to Phase 5 until the screenshot command exits 0; fix any CI failure on the PR the same way

---

## Phase 5 — DEMO

1. Read the screenshot file at `test/screenshots/[slug].png` and display it to the user using the Read tool (it will render inline).
2. **Interactive mode (optional deeper check)**: if the article is long-form (>1,500 words) or contains significant inline styling, run `/visual-review articles/[slug].html` for a desktop+mobile inspection via Playwright MCP. Skip for typical articles to keep the workflow snappy.
3. **Interactive mode**: Ask _"Here's how the article looks. Approve to move to PR, or describe any changes you'd like."_ Wait for response.  
   **Scheduled mode**: Log the screenshot in output and proceed directly to Phase 7. Do **not** run `/visual-review` in scheduled mode — it would slow the autonomous run unnecessarily.

---

## Phase 6 — ITERATE (interactive mode only)

1. Make the requested changes to `[slug].html` (and `blog.html` if needed).
2. Commit: `fix([slug]): [short description of change]`
3. Return to **Phase 4** (test) → then **Phase 5** (demo).
4. Repeat until the user explicitly approves.

---

## Phase 7 — PR

Invoke `/pr` to create the pull request.

The PR title must follow: `content([slug]): add [topic description]`

Example: `content(blog): add washer repair Irvine article`

---

## Phase 8 — REVIEW

Spawn `/review` as an **independent subagent** — a fresh Agent with no context from this implementation session. The reviewer acts as a senior engineer with 20 years of experience who was not involved in writing the article.

- If review verdict is **`✅ APPROVED`**: proceed to Phase 9.
- If review verdict is **`🚫 CHANGES REQUIRED`**: fix every blocker item, commit each fix separately, re-run `/review` as a new independent subagent, repeat until `✅ APPROVED`.

---

## Phase 9 — MERGE

Merge only after the CI wait in Phase 4 and `✅ APPROVED`:

```bash
gh pr merge --squash --match-head-commit <head sha>
```

Confirm the merge succeeded:

```bash
git checkout master && git pull origin master
git log --oneline -3
```

**Interactive mode**: Report the merged commit hash and PR URL to the user. Then proceed to Phase 10.  
**Scheduled mode**: Log the merged commit hash internally and proceed to Phase 10. No user report needed.

---

## Phase 10 — LOG

Append an entry to `logs/CONTENT_LOG.md` (repo root; `logs/` is gitignored, so this is a local file).

**Both modes**: Log after all merges complete.

### Entry format

```markdown
## Run — [Month DD, YYYY]

**Articles created:** [N]
**Cost content:** [Yes / No]
**Mode:** [Interactive / Scheduled]

| Title | Slug | Primary Keyword | Type | PR | Commit |
|---|---|---|---|---|---|
| [Title] | `[slug].html` | [keyword] | [type] | [#N](url) | `[hash]` |

**Workflow changes:** [brief note, or "None"]
```

### Rules
- Always append — never overwrite existing entries
- One entry per run, even if multiple articles were created in that run
- Keep the "Workflow changes" line to one sentence; use "None" if nothing changed

---

## Phase 11 — SCHEDULED SUMMARY

**Scheduled mode only.** After Phase 10, output a final summary:

```
=== SEO Run Complete — [Date] ===

Articles created and merged: [N]
  - [Article title] → merged at [commit hash]

Screenshots captured in test/screenshots/.
No action needed — all articles are live on master.
```

---

## Phase 12 — EMAIL NOTIFICATION

**Scheduled mode only.** After Phase 11, create a Gmail draft summarising the run.

Use `mcp__claude_ai_Gmail__create_draft` with:
- **To:** the owner's email — run `echo "$OWNER_EMAIL"` to read it (set in the routine environment; see `.env.example`). Do not hardcode a literal address in this committed file.
- **Subject:** `SEO Run Complete — [Month DD, YYYY] ([N] articles merged)`
- **Body** (plain text):

```
SEO Blog Run — [Month DD, YYYY]

Articles merged to master today:
[For each article:]
  • [Article title]
    Slug: [slug].html
    Keyword: [primary keyword]
    Commit: [hash]

All tests passed. No action needed.

---
Universal Appliances Repair — automated SEO agent
```

If `mcp__claude_ai_Gmail__create_draft` is unavailable or returns an error, skip silently — do not let a draft failure block or retry any earlier phase.

---

## Rules

- Always show the screenshot before asking for approval — never ask "does it look good?" without showing it
- Building hub pages themselves is **not** this command — use `/seo-hub` instead. `/seo-hub` is interactive-only and never auto-merges.
