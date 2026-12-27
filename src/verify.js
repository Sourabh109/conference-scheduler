import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap'], {
  cwd: root, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024,
});
if (run.error) throw run.error;
process.stdout.write(run.stdout ?? '');
process.stderr.write(run.stderr ?? '');
const count = label => Number((run.stdout ?? '').match(new RegExp(`^# ${label} (\\d+)`, 'm'))?.[1] ?? 0);
const verification = {
  tests: count('tests'), passed: count('pass'), failed: count('fail'),
  skipped: count('skipped'), exitCode: run.status,
  environment: { platform: os.platform(), release: os.release(), node: process.version },
};
writeFileSync(new URL('../verification.json', import.meta.url), JSON.stringify(verification, null, 2) + '\n');
process.exitCode = run.status ?? 1;
