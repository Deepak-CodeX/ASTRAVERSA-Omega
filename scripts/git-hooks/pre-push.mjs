import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import {
  EXPECTED_BRANCH,
  EXPECTED_REMOTE_NAME,
  isExpectedRemoteUrl,
  validateTargetBranch,
} from './syncUtils.mjs';

function runGit(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function runCheck(cmd, args, label) {
  console.log(`[pre-push] Running ${label}...`);
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    console.error(`[pre-push] FAILED: ${label} exited with code ${res.status ?? 1}. Push aborted.`);
    process.exit(res.status ?? 1);
  }
}

const remoteName = process.argv[2] || '';
const remoteUrl = process.argv[3] || '';

// 1. Validate remote identity
if (remoteName && remoteName !== EXPECTED_REMOTE_NAME) {
  console.error(
    `[pre-push] BLOCKED: Target remote '${remoteName}' does not match required '${EXPECTED_REMOTE_NAME}'.`
  );
  process.exit(1);
}

if (remoteUrl && !isExpectedRemoteUrl(remoteUrl)) {
  console.error(
    `[pre-push] BLOCKED: Remote URL '${remoteUrl}' does not match expected ASTRAVERSA-Omega repository.`
  );
  process.exit(1);
}

// 2. Validate active branch is main
const currentBranch = runGit(['branch', '--show-current']);
const branchCheck = validateTargetBranch(currentBranch);
if (!branchCheck.ok) {
  console.error(`[pre-push] BLOCKED: ${branchCheck.reason}`);
  process.exit(1);
}

// 3. Read pushed ref updates from stdin (<local ref> <local oid> <remote ref> <remote oid>)
let stdinText = '';
try {
  stdinText = fs.readFileSync(0, 'utf8');
} catch {
  stdinText = '';
}

const ZERO_OID = '0000000000000000000000000000000000000000';
for (const line of stdinText.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed) continue;
  const [localRef, localOid, remoteRef] = trimmed.split(/\s+/);
  if (localOid === ZERO_OID) {
    console.error(`[pre-push] BLOCKED: Ref deletion (${remoteRef}) is prohibited by repository policy.`);
    process.exit(1);
  }
  if (remoteRef !== `refs/heads/${EXPECTED_BRANCH}` || localRef !== `refs/heads/${EXPECTED_BRANCH}`) {
    console.error(
      `[pre-push] BLOCKED: Only '${EXPECTED_BRANCH}' -> 'refs/heads/${EXPECTED_BRANCH}' pushes are permitted (got ${localRef} -> ${remoteRef}).`
    );
    process.exit(1);
  }
}

// 4. Refuse to push unverified code (skip duplicate run only if sync-main already verified in this invocation)
if (process.env.ASTRAVERSA_SYNC_VERIFIED === '1') {
  console.log('[pre-push] Verification already passed in sync:main workflow.');
  process.exit(0);
}

runCheck('npm', ['run', 'test'], 'npm run test');
runCheck('npx', ['tsc', '--noEmit'], 'npx tsc --noEmit');
runCheck('npm', ['run', 'build'], 'npm run build');

console.log('[pre-push] All verification gates passed. Allowing push to origin/main.');
process.exit(0);
