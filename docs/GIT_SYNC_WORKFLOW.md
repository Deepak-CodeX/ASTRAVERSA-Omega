# ASTRAVERSA Ω — Git & GitHub Synchronization Workflow

## Repository Identity

- **GitHub Repository:** `https://github.com/Deepak-CodeX/ASTRAVERSA-Omega.git`
- **Remote Name:** `origin`
- **Primary Branch:** `main` (tracks `origin/main`)
- **GitHub Account:** `Deepak-CodeX`
- **Credential Mechanism:** Git Credential Manager (`credential.helper = manager`, username `Deepak-CodeX`)

---

## Mandatory Final Workflow (`npm run sync:main`)

Every completed feature, bug fix, refactor, documentation update, or milestone must execute `npm run sync:main` as its mandatory final step (governed by repository-root [AGENTS.md](../AGENTS.md)):

1. Inspect `git status --short --branch` and `git diff`.
2. Run verification (`npm run test`, `npx tsc --noEmit`, `npm run build`) and resolve all errors before committing.
3. Stage only intended project files (`git add <files>`) and commit on `main`.
4. **Immediately execute `npm run sync:main`** (do not rely passively on the `post-commit` reminder).
5. Verify post-sync state (`git rev-parse HEAD`, `git ls-remote origin refs/heads/main`, exact full-SHA match, clean working tree).

If synchronization fails, preserve the local commit and explicitly report that the task is **committed locally on `main` (`<sha>`) but NOT synchronized with GitHub**.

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

- `npm install` automatically installs `.git/hooks/pre-push` and `.git/hooks/post-commit` via the `prepare` lifecycle script in `package.json`, and `npm run sync:main` checks/installs missing hooks automatically as well.
- Pushing requires valid `Deepak-CodeX` credentials in the host's Git Credential Manager and outbound HTTPS connectivity to `github.com`.
- Because `post-commit` intentionally avoids pushing unverified code automatically, the coding agent or developer **must** invoke `npm run sync:main` before declaring any task complete.
