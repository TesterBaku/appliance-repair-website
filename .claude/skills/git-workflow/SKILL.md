---
name: git-workflow
description: Use whenever a task in this repository is about to produce a git branch, a commit, or a pull request, or whenever deciding whether a code/design review is needed before a change can merge. Applies even when the request never says "PR" or "git" and only says something like "fix this bug", "make the tests pass", "ship this", or "commit that". Also use when a test is failing and needs to be driven to green.
---

**When NOT to use this skill:** this skill governs process only (branch, commit, PR, review, and
which design check a PR needs), never the content of the change itself. For what to write or
build, use the matching domain skill instead: `seo-content` for site copy/schema, `mobile-design`
for HTML/CSS layout, `testimonial-selection` for review cards, `gbp-platform-policy` for
external-platform copy, `trusted-sources` for web research.

# Git Workflow

## Branch Naming
Format: `<type>/<short-description>`

Types:
- `feat/` — new page, section, or feature
- `fix/` — bug or visual mismatch fix
- `chore/` — refactor, cleanup, dependency update
- `content/` — copy or asset changes only

Examples:
- `feat/services-page`
- `fix/nav-mobile-layout`
- `content/update-blog-articles`

Rules:
- Use lowercase and hyphens only (no spaces, no underscores)
- Keep descriptions short (2–4 words)
- Branch off `master` unless told otherwise

## Commit Messages
Follow Conventional Commits format:
```
<type>(<scope>): <short description>
```

Types: `feat`, `fix`, `chore`, `content`, `style`, `refactor`, `docs`

(`docs` covers changes to `AGENTS.md`, skills and commands.)

Examples:
- `feat(services): add services page layout`
- `fix(nav): correct mobile menu alignment`
- `content(blog): add fridge maintenance article`
- `style(index): adjust hero section spacing`

Rules:
- Use present tense ("add" not "added")
- Keep the subject line under 72 characters
- No period at the end

## Pull Requests

### Title
Same format as commit messages:
```
feat(about): add team section with cards
```

### Body Template
```
## Summary
- What changed and why

## Pages / Files Affected
- List changed files

## Visual Changes
- Attach before/after screenshots if layout changed

## Test Checklist
- [ ] CI "Validate site" green on head <sha> (run <id>): `npm test`, `npm run screenshot`, `npm run test:functional`
- [ ] Impeccable — full `/impeccable critique` with its `??/40` score. Required on every HTML/CSS PR; there is no detector-only tier. Never report `detect.mjs` output under the critique's name, and never report a `⚠️ DEGRADED: single-context` score as a clean one.
- [ ] Opened in browser and checked visually
- [ ] Tested on mobile viewport (375px)
```

## Bug Fix Workflow

When a test (`npm test` or `npm run screenshot`) reports a failure, follow this loop until all tests pass:

### Fix Loop
1. **Run tests** — identify failing test(s) and capture the exact error output
2. **Diagnose** — locate the root cause in the relevant HTML, CSS, or test script
3. **Fix** — make the minimal change needed to address the root cause
4. **Validate** — re-run the same test immediately after the fix
   - If it passes → mark fixed, move to next failure
   - If it still fails → do NOT re-run the same fix; change approach and repeat from step 2
5. **Repeat** until all three test commands exit with code 0

### Rules
- The fix loop may use targeted local runs of the failing test; the final evidence is the CI "Validate site" run on the pushed head commit.
- Never skip validation after a fix — always re-run the test before moving on
- Never apply the same fix twice; a repeated failure means a different root cause
- Fix one issue at a time; do not batch unrelated fixes in a single commit
- Commit each fix separately using `fix(<scope>): <description>` format

The three test commands, and the owner rule (2026-11-04) to cite the green CI "Validate site" run instead of repeating them locally, are in AGENTS.md, standing rule "PR on Every Change".

---

## UI/UX Development Requirement

Any PR that touches `.html` or `.css` files **must** use the impeccable skill before creating the PR.

Name the tool you actually ran: `/impeccable critique` is the gate and `detect.mjs` is only its Assessment B, never a substitute. The definitions and reporting rules are in AGENTS.md standing rule "Impeccable for UI/UX Work".
**The full `/impeccable critique`, with its `/40` score in the PR description, on every PR that touches an `.html` or `.css` file.** No size threshold and no lighter tier (owner decision, 2026-08-20). The four owner-defined page-level exceptions (review-count sync, 2026-11-03, PR #940; scripted button-label rename, 2026-11-11, PR #967; `sameAs` profile URL, 2026-12-15, PR #1084; `areaServed` sync, 2026-12-16, PR #1087) are defined, with their re-runnable tests and sample requirements, only in `.claude/skills/git-workflow/references/critique-exceptions.md` (AGENTS.md standing rule "Impeccable for UI/UX Work" lists them and holds the gate rule).
**One duty the critique does not discharge for you:**

1. **Read the copy you changed.** Assessment A judges copy, but it judges what is on the page, not
   whether you meant it. Read your own wording for tone and clarity before opening the PR.

**Never suppress the critique's sub-agents, and never paste a no-subagents instruction into a critique agent's prompt.** A degraded critique does not satisfy the gate; the contract and the two legitimate triggers are in AGENTS.md ("A degraded critique does not satisfy this gate").
**State the score in the PR description**, e.g. `Impeccable: 34/40, 0 FAILs`. You must be able to
produce the report. A PR that names a tool the author did not run is a `/review` FAIL, and so is a
PR that reports a degraded score as though it were a clean one.

Then, on the critique's report:

1. **Fix all FAIL items.** Do not open the PR until zero FAILs remain on all changed pages.
2. **Fix WARN items and P1-P3 points too** (owner, 2026-11-23), except a point that would reverse an owner decision or needs new copy from the owner; list each one you leave, with the reason, in the PR description.

The FAIL rules are the detector's and `DESIGN.md`'s (`node .agents/skills/impeccable/scripts/detect.mjs`); do not restate them here.
## Code Review

Resolve every review comment before merging; squash merge into `master`. Approval rules are in "PR on Every Change" below.
## PR on Every Change

Every request that results in any code or file change — however small — must follow the full workflow:

1. Create a branch off `master`
2. Make the change and commit it
3. Push and create a PR
4. Wait for CI's "Validate site" job to pass on the PR's head commit; it runs all three test commands (see AGENTS.md; do not run them locally as well, owner rule 2026-11-04).
5. **Run `/review` as an independent subagent** — spawn a fresh Agent with no context from the implementation conversation. The reviewer must not be the same agent that wrote the code.
6. The `/review` subagent **must verify** that all three tests passed: a green "Validate site" run on the PR's head commit (`gh pr checks <n>`) is the evidence, and the PR description should cite it. Flag as **FAIL** if no green "Validate site" run exists on the PR's current head commit (that one run covers `npm test`, `npm run screenshot` and `npm run test:functional`), or if the PR description's checklist does not cite it. A checklist that uses the single CI "Validate site" line from the template above is correct; do not fail it for lacking a separate `npm run test:functional` line.
7. Fix any blockers the reviewer raises, push, wait for CI to pass again on the new head, then re-run `/review`
8. Merge only after the reviewer outputs `✅ APPROVED`

No direct commits to `master`. No skipping steps for "small" changes. No self-merging without a reviewer verdict.

**Push every fix commit before `gh pr merge`:** it merges the remote branch tip, not local `HEAD`. Use `gh pr merge --squash --match-head-commit <sha>` so a stale tip is refused, and `git fetch origin` before spot-checking `origin/master` afterwards.

---

## Protected Branches

**Never push directly to `master` or `main`.** All changes must go through a pull request.

- The `pre-push` git hook enforces this automatically — a direct push is rejected.
  It is **`.husky/pre-push`**, tracked in the repo and installed by `npm install`
  (via `"prepare": "husky"` in `package.json`), so it arrives with a clone.
  ⚠️ Do not look in `.git/hooks` to confirm it: husky sets `core.hooksPath=.husky/_`,
  so `.git/hooks` holds only `.sample` files and looks empty. Check with
  `git config --get core.hooksPath` and `cat .husky/pre-push` instead.
- Deliberate override, when you actually mean it: `git push --no-verify`
- `.husky/pre-commit` also refuses commits on `master` or `main` (override:
  `git commit --no-verify`), so branch before you start work, not after.
