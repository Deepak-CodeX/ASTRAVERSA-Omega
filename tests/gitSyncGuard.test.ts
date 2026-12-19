import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  EXPECTED_BRANCH,
  EXPECTED_REMOTE_URL,
  isExpectedRemoteUrl,
  validateTargetBranch,
  verifyRemoteMatchesLocalHead,
} from '../scripts/git-hooks/syncUtils.mjs';

describe('Repository Git & GitHub Synchronization Guards', () => {
  it('validates the canonical ASTRAVERSA-Omega GitHub remote URL', () => {
    expect(isExpectedRemoteUrl(EXPECTED_REMOTE_URL)).toBe(true);
    expect(isExpectedRemoteUrl('https://github.com/Deepak-CodeX/ASTRAVERSA-Omega')).toBe(true);
    expect(isExpectedRemoteUrl('https://github.com/other/repo.git')).toBe(false);
  });

  it('rejects non-main or detached branch targets', () => {
    expect(validateTargetBranch(EXPECTED_BRANCH).ok).toBe(true);
    expect(validateTargetBranch('feature/test').ok).toBe(false);
    expect(validateTargetBranch('').ok).toBe(false);
  });

  it('verifies remote refs/heads/main SHA exactly matches local HEAD', () => {
    const sha = '3400d3a8273fcf711710c84db8e97f84c81fd613';
    const mismatch = '0000000000000000000000000000000000000000';

    expect(verifyRemoteMatchesLocalHead(`${sha}\trefs/heads/main\n`, sha)).toEqual({
      ok: true,
      remoteSha: sha,
    });

    const bad = verifyRemoteMatchesLocalHead(`${mismatch}\trefs/heads/main\n`, sha);
    expect(bad.ok).toBe(false);

    const missing = verifyRemoteMatchesLocalHead('', sha);
    expect(missing.ok).toBe(false);
  });

  it('includes durable synchronization scripts and documentation without force-push', () => {
    const root = process.cwd();
    const prePush = fs.readFileSync(path.join(root, 'scripts/git-hooks/pre-push.mjs'), 'utf8');
    const postCommit = fs.readFileSync(path.join(root, 'scripts/git-hooks/post-commit.mjs'), 'utf8');
    const syncMain = fs.readFileSync(path.join(root, 'scripts/sync-main.mjs'), 'utf8');
    const doc = fs.readFileSync(path.join(root, 'docs/GIT_SYNC_WORKFLOW.md'), 'utf8');

    expect(prePush).toContain('npm');
    expect(prePush).toContain('tsc');
    expect(prePush).not.toContain("'--force'");
    expect(postCommit).toContain('sync:main');
    expect(syncMain).toContain('ls-remote');
    expect(syncMain).toContain("['push', EXPECTED_REMOTE_NAME, EXPECTED_BRANCH]");
    expect(syncMain).not.toContain("'--force'");
    expect(doc).toContain('Deepak-CodeX/ASTRAVERSA-Omega');
  });
});
