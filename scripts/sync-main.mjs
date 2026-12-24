import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  EXPECTED_BRANCH,
  EXPECTED_REMOTE_NAME,
  isExpectedRemoteUrl,
  validateTargetBranch,
  verifyRemoteMatchesLocalHead,
} from './git-hooks/syncUtils.mjs';

function runGit(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function runCommand(cmd, args, label, extraEnv = {}) {
  console.log(`\n[sync:main] Running ${label}...`);
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...extraEnv },
  });
  if (res.status !== 0) {
    console.error(`[sync:main] FAILED at '${label}' (exit ${res.status ?? 1}).`);
    process.exit(res.status ?? 1);
  }
}

// 1. Verify branch is main
const currentBranch = runGit(['branch', '--show-current']);
const branchCheck = validateTargetBranch(currentBranch);
if (!branchCheck.ok) {
  console.error(`[sync:main] ABORTED: ${branchCheck.reason}`);
  process.exit(1);
}

// 2. Verify origin URL
const remoteUrl = runGit(['remote', 'get-url', EXPECTED_REMOTE_NAME]);
if (!isExpectedRemoteUrl(remoteUrl)) {
  console.error(`[sync:main] ABORTED: Unexpected origin URL '${remoteUrl}'.`);
  process.exit(1);
}

// 3. Ensure local Git hooks are installed automatically
const hooksDir = path.join(process.cwd(), '.git', 'hooks');
if (
  fs.existsSync(hooksDir) &&
  (!fs.existsSync(path.join(hooksDir, 'pre-push')) ||
    !fs.existsSync(path.join(hooksDir, 'post-commit')))
) {
  runCommand('node', ['scripts/install-git-hooks.mjs'], 'ensure Git hooks installed');
}

// 4. Require clean working tree (never discard, reset, or auto-commit uncommitted changes)
const porcelain = runGit(['status', '--porcelain=v1']);
if (porcelain.length > 0) {
  console.error('[sync:main] ABORTED: Working tree is not clean. Commit or review changes first:');
  console.error(porcelain);
  process.exit(1);
}

// 4. Run full verification gates (tests, typecheck, build)
runCommand('npm', ['run', 'test'], 'npm run test');
runCommand('npx', ['tsc', '--noEmit'], 'npx tsc --noEmit');
runCommand('npm', ['run', 'build'], 'npm run build');

// 6. Fast-forward push to origin main (never --force)
console.log('\n[sync:main] Running git push origin main...');
const pushRes = spawnSync('git', ['push', EXPECTED_REMOTE_NAME, EXPECTED_BRANCH], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, ASTRAVERSA_SYNC_VERIFIED: '1' },
});
if (pushRes.status !== 0) {
  const preservedHead = runGit(['rev-parse', 'HEAD']);
  console.error(
    `[sync:main] FAILED at 'git push origin main' (exit ${pushRes.status ?? 1}). Local commit ${preservedHead} on '${currentBranch}' is preserved, but NOT synchronized with GitHub ${EXPECTED_REMOTE_NAME}/${EXPECTED_BRANCH}.`
  );
  process.exit(pushRes.status ?? 1);
}

// 6. Verify remote HEAD matches local HEAD exact SHA
const localHead = runGit(['rev-parse', 'HEAD']);
const lsRemote = runGit(['ls-remote', EXPECTED_REMOTE_NAME, `refs/heads/${EXPECTED_BRANCH}`]);
const check = verifyRemoteMatchesLocalHead(lsRemote, localHead);

if (!check.ok) {
  console.error(`[sync:main] VERIFICATION FAILED: ${check.reason}`);
  process.exit(1);
}

console.log(`\n[sync:main] SUCCESS`);
console.log(`  Branch:      ${currentBranch}`);
console.log(`  Remote:      ${remoteUrl}`);
console.log(`  Local HEAD:  ${localHead}`);
console.log(`  Remote HEAD: ${check.remoteSha}`);
console.log(`  Working tree: clean`);
