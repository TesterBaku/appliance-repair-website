# Create Pull Request

Follow these steps to create a pull request for the current branch:

1. Run `git status` and `git diff master...HEAD --stat` to understand what changed.
2. Read the changed HTML/CSS files to understand the actual modifications.
3. Draft a PR title in Conventional Commits format (types and examples: `.claude/skills/git-workflow/SKILL.md`, "Commit Messages"; scope is the page or area changed).
4. Draft the PR body using the "Body Template" in `.claude/skills/git-workflow/SKILL.md` (it carries the CI "Validate site" run line and the `??/40` impeccable critique line).
5. Run `gh pr create --title "<title>" --body "<body>"` to create the PR.
6. After the PR is open, wait for CI "Validate site" on the head commit, then edit the body (`gh pr edit <n> --body-file <file>`, never `-f body=@file`) so the checklist cites that run (id and head SHA) and, for HTML/CSS changes, the critique's `??/40` score.
7. Output the PR URL to the user.

If the branch has no upstream, run `git push -u origin <branch>` first.
