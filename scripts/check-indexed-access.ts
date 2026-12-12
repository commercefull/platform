/**
 * check-indexed-access — ratchet for `noUncheckedIndexedAccess` (staff review,
 * L7 row 14). The flag can't go into tsconfig yet: the existing code produces
 * ~1786 strict errors. This script re-runs tsc with the flag enabled and fails
 * when an error appears at a file:line that isn't in the baseline snapshot —
 * new violations are blocked while the backlog is worked down.
 *
 * Regenerate the baseline (rarely, and only to *shrink* it):
 *   npx tsc --noEmit --noUncheckedIndexedAccess 2>&1 | grep -oE '^.+\([0-9]+,[0-9]+\)' | cut -d'(' -f1-2 | tr '(,' ':' | cut -d: -f1,2 | sort -u > scripts/indexed-access-baseline.txt
 */

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = join(__dirname, '..');
const BASELINE_FILE = join(__dirname, 'indexed-access-baseline.txt');

let output: string;
try {
  execFileSync('node_modules/tsgo/bin/tsc', ['--noEmit', '--noUncheckedIndexedAccess'], { cwd: ROOT, encoding: 'utf8' });
  output = '';
} catch (e) {
  output = (e as { stdout?: string }).stdout ?? '';
}

// tsgo/tsc error lines: "file.ts(12,34): error TSxxxx: ..." → "file.ts:12"
const current = new Set<string>();
for (const line of output.split('\n')) {
  const m = /^(.+?)\((\d+),\d+\): error TS/.exec(line);
  if (m) current.add(`${m[1]}:${m[2]}`);
}

const baseline = new Set<string>();
if (existsSync(BASELINE_FILE)) {
  for (const line of readFileSync(BASELINE_FILE, 'utf8').split('\n')) {
    if (line.trim()) baseline.add(line.trim());
  }
}

const newViolations = [...current].filter(v => !baseline.has(v));
if (newViolations.length > 0) {
  console.error(`✗ check-indexed-access: ${newViolations.length} new noUncheckedIndexedAccess violation(s):`);
  for (const v of newViolations.slice(0, 20)) console.error(`  ${v}`);
  process.exit(1);
}

const regressed = current.size;
console.log(`✓ check-indexed-access: ${regressed} violation(s) within baseline ${baseline.size}`);
if (regressed < baseline.size) {
  console.log(`  ↓ baseline can shrink by ${baseline.size - regressed} — regenerate scripts/indexed-access-baseline.txt`);
}
