# Scheduled Automation

Moved verbatim from AGENTS.md on 2026-12-16; AGENTS.md keeps a short summary with the routine IDs.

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
