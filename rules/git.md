# Git Rules

## Branches

- Never commit directly to `main` or `staging`. Every change goes through a pull request,
  except in projects with `direct_push: true` (see below).
- Branch from and target the integration branch: `staging` where the repository
  has one, otherwise `main`.
- Name branches `<type>/<issue>-<short-description>`; omit the issue number if there is none.
- Release: pull request from `staging` to `main`.
- Hotfix: branch `hotfix/...` from `main`, target `main`, then bring the fix back to `staging`.

## Direct push

Only the user may set `direct_push: true` for a project in the project files. There:

- Push finished work straight to `main`, without a pull request or another approval.
- The quality gates still apply: checks and review must pass before the push.
- Workers still commit to a task branch when they run in parallel. Only the coordinator
  brings it into `main` and pushes.
- Fetch first and push only a fast-forward. Never force-push.
- Deploys, releases, and destructive or security-sensitive changes still need approval.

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

## Worktrees

Worktrees use a lot of storage: each has its own dependencies and build output.

- Create one only when a task changes code. Reading and reviewing need none of their own.
- The coordinator removes a worktree when its pull request is merged or closed,
  or its work is pushed to `main` in a `direct_push` project. While
  the pull request waits, delete only dependencies and build output that can be rebuilt.
- Before removing, check that:
  - `git status --porcelain` is empty and every commit is on the remote;
  - no agent or program still runs in it;
  - `git status --porcelain --ignored` shows nothing worth keeping, such as `.env` files
    or local databases. Git deletes ignored files without a warning.
- Use `git worktree remove <path>`, never `--force` or `rm -rf`, then `git worktree prune`.
  If Git refuses or a check fails, keep the worktree and tell the user.
- Remove only worktrees of your own task. Ask the user before removing any other.
- Delete the local branch with `git branch -d` after the merge. Leave remote branches alone.
