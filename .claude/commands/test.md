# Run Tests

CI's "Validate site" job runs these three commands on every PR, and a green run on the PR's head commit is the merge evidence (owner rule 2026-11-04). Use this command only when CI is unavailable or for a targeted local check, never to repeat a CI run. When you do run it locally, all three must exit 0.

## Steps

1. **`npm test`**: the static checks listed in `scripts.test` in `package.json` (no server needed).
2. **`npm run screenshot`** — Playwright batch screenshots; report any page that fails to render.

3. **`npm run test:functional`** — Playwright functional suite (nav, dropdowns, forms,
   accordions, articles, hubs). Auto-starts a server on :8788.

   (`npm run test:all` runs all three in sequence.)

5. Report results:
   - List any failures with file name and line number.
   - If all pass: "All tests passed."
   - If failures: "X issues found — fix before merging."

---

## When to run /visual-review

Run `/visual-review` after `/test` for visual or mobile changes; scope and when-to-run are defined in `.claude/commands/visual-review.md`.
