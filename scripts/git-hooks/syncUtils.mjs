/**
 * ASTRAVERSA Ω — Git Synchronization Constants & Validation Helpers
 *
 * Shared, dependency-free validation utilities used by:
 * - scripts/sync-main.mjs
 * - scripts/git-hooks/pre-push.mjs
 * - scripts/git-hooks/post-commit.mjs
 * - tests/gitSyncGuard.test.ts
 */

export const EXPECTED_REMOTE_NAME = 'origin';
export const EXPECTED_REMOTE_URL = 'https://github.com/Deepak-CodeX/ASTRAVERSA-Omega.git';
export const EXPECTED_BRANCH = 'main';
export const EXPECTED_GITHUB_OWNER = 'Deepak-CodeX';

/**
 * Normalize Git remote URLs (handling trailing .git or slash differences cleanly).
 * @param {string} url
 * @returns {boolean}
 */
export function isExpectedRemoteUrl(url) {
  const normalized = String(url).trim().replace(/\/+$/, '');
  const expected = EXPECTED_REMOTE_URL.replace(/\/+$/, '');
  const expectedNoGit = expected.replace(/\.git$/i, '');
  return (
    normalized.toLowerCase() === expected.toLowerCase() ||
    normalized.toLowerCase() === expectedNoGit.toLowerCase()
  );
}

/**
 * Validate that the active branch matches the required main branch.
 * @param {string} branchName
 * @returns {{ ok: boolean; reason?: string }}
 */
export function validateTargetBranch(branchName) {
  const trimmed = String(branchName).trim();
  if (trimmed !== EXPECTED_BRANCH) {
    return {
      ok: false,
      reason: `Active branch is '${trimmed || '(detached)'}', expected '${EXPECTED_BRANCH}'.`,
    };
  }
  return { ok: true };
}

/**
 * Parse a `git ls-remote origin refs/heads/main` line and compare against local HEAD SHA.
 * @param {string} lsRemoteOutput
 * @param {string} localHeadSha
 * @returns {{ ok: boolean; remoteSha: string | null; reason?: string }}
 */
export function verifyRemoteMatchesLocalHead(lsRemoteOutput, localHeadSha) {
  const line = String(lsRemoteOutput)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.includes('refs/heads/main'));

  if (!line) {
    return {
      ok: false,
      remoteSha: null,
      reason: 'refs/heads/main not found in git ls-remote output.',
    };
  }

  const [remoteSha] = line.split(/\s+/);
  const local = String(localHeadSha).trim();

  if (!remoteSha || remoteSha !== local) {
    return {
      ok: false,
      remoteSha: remoteSha ?? null,
      reason: `Remote SHA (${remoteSha}) does not match local HEAD (${local}).`,
    };
  }

  return { ok: true, remoteSha };
}
