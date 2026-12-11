import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('game/i18n.js');
const bundle = read('game/i18n/fallback.js');

function makeContext(protocol, locale, fetch) {
  const document = { documentElement: {} };
  const window = { location: { protocol, search: '?lang=' + locale } };
  const context = { window, document, navigator: { language: 'en' }, URLSearchParams, fetch };
  loadCases(window);
  runInNewContext(bundle, context);
  runInNewContext(source, context);
  return { i18n: window.i18n, locales: window.DEBATE_LOCALE_FALLBACK, document };
}

test('the bundled fallback exactly matches each canonical locale JSON file', () => {
  const { locales } = makeContext('file:', 'en');
  for (const lang of ['en', 'zh-CN']) {
    assert.deepEqual(JSON.parse(JSON.stringify(locales[lang])), JSON.parse(read('game/i18n/' + lang + '.json')));
  }
});

test('direct local files use bilingual translations without attempting fetch', async () => {
  let requests = 0;
  const { i18n, document } = makeContext('file:', 'zh-CN', async () => { requests++; });
  await i18n.init();
  assert.equal(document.documentElement.lang, 'zh-CN');
  assert.equal(i18n.t('title'), '辩论竞技场');
  assert.match(i18n.t('judgeRole.evidence'), /证据/);
  await i18n.loadLocale('en');
  assert.equal(document.documentElement.lang, 'en');
  assert.equal(i18n.t('title'), 'Debate Arena');
  assert.equal(requests, 0);
});

test('a missing file or partial HTTP locale cannot remove bundled strings', async () => {
  const { i18n } = makeContext('https:', 'zh-CN', async path => {
    if (path.endsWith('zh-CN.json')) return { ok: false };
    return { ok: true, json: async () => ({ title: 'Custom preview' }) };
  });
  await i18n.init();
  assert.equal(i18n.t('title'), '辩论竞技场');
  await i18n.loadLocale('en');
  assert.equal(i18n.t('title'), 'Custom preview');
  assert.match(i18n.t('verdictScores'), /Target/);
});

test('documented first-look and level targets match the standard kernel target', () => {
  const window = {};
  loadCases(window);
  runInNewContext(read('game/ga-kernel.js'), { window });
  window.__GA__.reset(1);
  const target = window.__GA__.state().targetScore;
  const spec = JSON.parse(read('ga.json'));
  const levels = JSON.parse(read('design/levels.json'));
  assert.equal(target, 160);
  assert.ok(spec.firstlook.en.goal.some(text => text.includes(String(target))));
  assert.ok(spec.firstlook['zh-CN'].goal.some(text => text.includes(String(target))));
  assert.match(levels.beats.at(-1).goal, new RegExp(String(target)));
});
