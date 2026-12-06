# Create Pull Request

Follow these steps to create a pull request for the current branch:

1. Run `git status` and `git diff master...HEAD --stat` to understand what changed.
2. Read the changed HTML/CSS files to understand the actual modifications.
3. Draft a PR title using Conventional Commits format: `<type>(<scope>): <short description>`
   - Types: `feat`, `fix`, `chore`, `content`, `style`
   - Scope: the page or area changed (e.g., `blog`, `nav`, `services`)
4. Draft the PR body using the "Body Template" in `.claude/skills/git-workflow/SKILL.md` (it carries the CI "Validate site" run line and the `??/40` impeccable critique line).
5. Run `gh pr create --title "<title>" --body "<body>"` to create the PR.
6. Output the PR URL to the user.

If the branch has no upstream, run `git push -u origin <branch>` first.
