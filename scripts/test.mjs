import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { root } from './build.mjs';

const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const tests = readdirSync(resolve(root, 'tests')).filter(file => /^test_.*\.py$/.test(file)).sort();
const requested = process.argv.slice(2);
const selected = tests.filter(file => !requested.length || requested.some(term => file.includes(term)));
if (!selected.length) throw Error('No matching tests: '+requested.join(', '));
let failed = 0;
for (const file of selected) {
  console.log('\n--- '+file+' ---');
  const result = spawnSync(python, [resolve(root, 'tests', file)], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) failed++;
}
console.log('\n'+(selected.length-failed)+'/'+selected.length+' test files passed.');
if (failed) process.exitCode = 1;
