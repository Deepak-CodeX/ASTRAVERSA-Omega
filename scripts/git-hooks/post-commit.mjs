import { execFileSync } from 'node:child_process';
import { EXPECTED_BRANCH } from './syncUtils.mjs';

function runGit(args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

const branch = runGit(['branch', '--show-current']);
const statusLine = runGit(['status', '--short', '--branch']).split(/\r?\n/)[0] || '';

if (branch !== EXPECTED_BRANCH) {
  console.warn(
    `[post-commit] NOTICE: Committed on '${branch || 'detached HEAD'}' (expected '${EXPECTED_BRANCH}').`
  );
  process.exit(0);
}

if (statusLine.includes('ahead')) {
  console.log(
    `[post-commit] Local '${EXPECTED_BRANCH}' is ahead of origin/${EXPECTED_BRANCH} (${statusLine}).`
  );
  console.log(
    `[post-commit] Run 'npm run sync:main' (or 'git push origin main') to verify and synchronize with GitHub.`
  );
}
process.exit(0);
