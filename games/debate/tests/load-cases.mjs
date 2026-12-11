import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const bundle = readFileSync(new URL('../game/cases.bundle.js', import.meta.url), 'utf8');
export function loadCases(window) {
  runInNewContext(bundle, { window });
}
