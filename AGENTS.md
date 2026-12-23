# ASTRAVERSA Ω — Repository Engineering & Git Synchronization Mandate

This file governs all AI coding agents (including Antigravity) and developers working in `ASTRAVERSA-Ω`.

---

## 1. Repository Identity

- **GitHub Repository:** `https://github.com/Deepak-CodeX/ASTRAVERSA-Omega.git`
- **Remote Name:** `origin`
- **Primary Branch:** `main` (tracks `origin/main`)
- **Required GitHub Account:** `Deepak-CodeX`

---

## 2. Mandatory Final Operation (`npm run sync:main`)

**For every completed feature, bug fix, refactor, documentation update, or migration, executing `npm run sync:main` is MANDATORY before declaring the task complete.**

Agents MUST NOT rely passively on the `post-commit` reminder and MUST actively run the full completion protocol:

1. Inspect `git status --short --branch` and the complete `git diff`.
2. Run verification (`npm run test`, `npx tsc --noEmit`, `npm run build`) and resolve all failures before committing.
3. Stage **only** the intended project files (`git add <files>`) — never secrets, credentials, `.env` files, or unrelated user edits.
4. Commit on `main` with a clear conventional commit message.
5. Run `npm run sync:main` (which enforces clean tree, branch/remote checks, full test/typecheck/build gates, fast-forward `git push origin main`, and remote SHA verification).
6. Independently confirm after `npm run sync:main`:
   - `git rev-parse HEAD`
   - `git ls-remote origin refs/heads/main`
   - Exact full 40-character SHA equality between local `HEAD` and GitHub `refs/heads/main`.
   - Clean working tree (`git status --short --branch`).

---

## 3. Non-Negotiable Safety Rules

- **Never** push unfinished or unverified changes.
- **Never** use `git push --force`, `git reset --hard`, `git clean`, or rewrite shared Git history.
- **Never** discard, overwrite, or silently revert user changes.
- **Never** claim synchronization succeeded unless `git push origin main` and `git ls-remote origin refs/heads/main` both succeed with matching SHAs.
- **Failure Reporting:** If synchronization fails (auth, network, or conflict), preserve the local commit and clearly report that the work is **committed locally on `main` (`<sha>`) but NOT synchronized with GitHub `origin/main`**, along with the exact error.

---

## 4. Automatic Hook Setup

- `npm install` automatically installs `.git/hooks/pre-push` and `.git/hooks/post-commit` via the `prepare` lifecycle script in `package.json`.
- `npm run sync:main` also verifies hook presence before pushing. Manual `npm run hooks:install` is only needed if `.git/hooks/` is manually cleared.
