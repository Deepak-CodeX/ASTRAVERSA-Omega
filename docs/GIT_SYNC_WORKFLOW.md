# ASTRAVERSA Ω — Git & GitHub Synchronization Workflow

## Repository Identity

- **GitHub Repository:** `https://github.com/Deepak-CodeX/ASTRAVERSA-Omega.git`
- **Remote Name:** `origin`
- **Primary Branch:** `main` (tracks `origin/main`)
- **GitHub Account:** `Deepak-CodeX`
- **Credential Mechanism:** Git Credential Manager (`credential.helper = manager`, username `Deepak-CodeX`)

---

## Mandatory Development Completion Protocol

Every completed feature, bug fix, refactor, documentation update, or milestone must complete **all** steps below before being declared done:

1. Inspect `git status --short --branch` and `git diff`.
2. Run full verification:
   - `npm run test`
   - `npx tsc --noEmit`
   - `npm run build`
3. Stage only intended project files (`git add <files>`).
4. Commit on `main` with a descriptive conventional commit message.
5. Push fast-forward only (`git push origin main` — **never** `--force`) or run `npm run sync:main`.
6. Verify remote alignment:
   - `git rev-parse HEAD`
   - `git ls-remote origin refs/heads/main`
   - Confirm full 40-character SHAs match and working tree is clean.

---

## Repository-Local Safeguards & Git Hooks

### 1. Safe Sync Command (`npm run sync:main`)
Executes [scripts/sync-main.mjs](../../scripts/sync-main.mjs) to enforce:
- Active branch is `main` and `origin` points to `Deepak-CodeX/ASTRAVERSA-Omega`.
- Clean working tree (aborts safely without modifying, stashing, or discarding local work).
- Passing `npm run test`, `npx tsc --noEmit`, and `npm run build`.
- Fast-forward `git push origin main`.
- Post-push `git ls-remote origin refs/heads/main` SHA equality check against `HEAD`.

### 2. Local Git Hooks (`npm run hooks:install`)
Installs repository hooks into `.git/hooks/`:
- **`pre-push`** ([scripts/git-hooks/pre-push.mjs](../../scripts/git-hooks/pre-push.mjs)): Blocks pushes to wrong remotes, wrong branches, or branch deletions, and blocks pushing unverified code unless tests, TypeScript check, and production build succeed.
- **`post-commit`** ([scripts/git-hooks/post-commit.mjs](../../scripts/git-hooks/post-commit.mjs)): Non-destructive reminder printed when `main` is ahead of `origin/main` so commits are never left unpushed unintentionally. Never auto-pushes unverified code and never alters working files or history.

---

## Machine & Agent Operational Dependencies

- On a fresh clone, run `npm run hooks:install` once to activate `.git/hooks/pre-push` and `.git/hooks/post-commit` (Git does not track `.git/hooks/*` automatically for security).
- Pushing requires valid `Deepak-CodeX` credentials in the host's Git Credential Manager and outbound HTTPS connectivity to `github.com`.
- Because `post-commit` intentionally avoids pushing unverified code automatically, committing and running `npm run sync:main` (or `git push origin main`) remains an explicit final step performed by the developer or agent after verification passes.
