import fs from 'node:fs';
import path from 'node:path';

const repoRoot = process.cwd();
const hooksDir = path.join(repoRoot, '.git', 'hooks');

if (!fs.existsSync(hooksDir)) {
  console.error('Error: .git/hooks directory not found. Run from repository root.');
  process.exit(1);
}

const hooks = [
  {
    name: 'pre-push',
    script: `#!/bin/sh
# ASTRAVERSA Ω — Safe pre-push verification gate
node scripts/git-hooks/pre-push.mjs "$1" "$2"
`,
  },
  {
    name: 'post-commit',
    script: `#!/bin/sh
# ASTRAVERSA Ω — Non-destructive post-commit sync reminder
node scripts/git-hooks/post-commit.mjs
`,
  },
];

for (const h of hooks) {
  const target = path.join(hooksDir, h.name);
  fs.writeFileSync(target, h.script, { encoding: 'utf8', mode: 0o755 });
  console.log(`Installed Git hook: .git/hooks/${h.name}`);
}
