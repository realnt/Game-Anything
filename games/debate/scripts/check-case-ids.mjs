import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd, encoding:'utf8' }).trimEnd();
const baseRef = process.argv[2] ?? 'origin/main';
const base = git('rev-parse', '--verify', '--end-of-options', baseRef + '^{commit}');
const previous = JSON.parse(git('show', base + ':games/debate/content/cases.json'));
const current = JSON.parse(readFileSync(new URL('../content/cases.json', import.meta.url), 'utf8'));

for (const [group, existing] of Object.entries(previous.cards)) {
  assert.deepEqual(current.cards[group].slice(0, existing.length).map(c => [c.id,c.topic,c.type]),
    existing.map(c => [c.id,c.topic,c.type]), 'Existing card IDs, topics, types and action order must not change: ' + group);
}
assert.deepEqual(current.motions.slice(0, previous.motions.length).map(m => m.id),
  previous.motions.map(m => m.id), 'Existing motion IDs and order must not change');
console.log('Stable motion and card IDs verified against ' + base);
