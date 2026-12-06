# agents history

Incident stories and provenance moved out of the skill and agent files on 2026-12-06; nothing here is an instruction.

## .claude/agents/code-reviewer.md

### Lines 11-18 (master 416fba1)

Verify every claim independently. Assume nothing the PR description, commit messages, or the
implementing agent asserts is true until you have checked it yourself. Concrete precedent: on
PR #663 the implementer claimed a `pre-push` hook did not exist, but it did, at
`.husky/pre-push`, tracked since PR #5 (husky sets `core.hooksPath=.husky/_`, so `.git/hooks`
looks empty and misleads a lazy check). The same PR separately claimed the PR body had been
corrected when only a comment had been posted, leaving the false claim live in the body itself.
Both were confidently stated and both were wrong. Read the actual files and run the actual
commands; do not trust a summary of them.

### Lines 28-31 (master 416fba1)

You share the working tree with other agents. Read-only, always (P6-35, P6-47: a reviewer ran
`git checkout origin/<branch> -- .` in the main tree and nearly destroyed uncommitted work; a
separate reviewer's `git worktree add` + install left the shared `node_modules` empty; a shared
MCP browser submitted the real contact form to production Formspree).
