# Git Rules

## Branches

- Never commit directly to `main` or `staging`. Every change goes through a pull request.
- Branch from and target the integration branch: `staging` where the repository
  has one, otherwise `main`.
- Name branches `<type>/<issue>-<short-description>`; omit the issue number if there is none.
- Release: pull request from `staging` to `main`.
- Hotfix: branch `hotfix/...` from `main`, target `main`, then bring the fix back to `staging`.

## Commits

- Use the Commitizen (Conventional Commits) format: `<type>(<scope>): <summary>`. Scope is optional.
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Mark breaking changes with `!` and a `BREAKING CHANGE:` footer.
- Keep each commit to one logical change. Follow the project's language for the summary.

## Pull requests

- Title uses the commit format. Body states what changed, why, and the test results.
- Search for a related issue before opening. Link only a real match; never invent
  a number or create an issue just to have one.
- Use `Closes #N` when the change fully resolves the issue, otherwise `Refs #N`.
  Across repositories, use `owner/repo#N`.
- GitHub closes issues only when the change reaches the default branch. For work
  merged into `staging`, repeat `Closes #N` in the release pull request.
