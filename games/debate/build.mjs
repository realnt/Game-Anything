// #63. Only the standard, self-contained game is a release input.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { build, transform } from 'esbuild';

const offline = process.argv.includes('--offline');
const out = fileURLToPath(new URL(offline ? '../../dist-offline/' : '../../dist/', import.meta.url));
const source = new URL('./standalone/Debate-Arena-v2.8.html', import.meta.url);
let html = (await readFile(source, 'utf8')).replaceAll('\r\n', '\n');
const options = { minify: true, sourcemap: false, charset: 'utf8', target: 'es2022', legalComments: 'none' };
const files = new Map();

function asset(name, ext, data) {
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 16);
  const path = 'assets/' + name + '-' + hash + '.' + ext;
  files.set(path, data);
  return './' + path;
}

// Fail explicitly when an upstream change invalidates a release boundary.
function replaceOnce(text, pattern, replacement = '') {
  const result = text.replace(pattern, () => replacement);
  assert.notEqual(result, text, 'Missing release boundary: ' + pattern);
  return result;
}

const styles = [];
html = html.replace(/<!--[^]*?-->/g, '').replace(/<style>([^]*?)<\/style>/g, (_, css) => {
  styles.push(css);
  return '';
});
assert(styles.length);
const css = (await transform(styles.join('\n').replace(/\.test-row(?:\.fail)?\s*\{[^}]*\}/g, ''),
  { ...options, loader: 'css' })).code;
const head = offline ? '<style>' + css + '</style>' :
  '<link rel="stylesheet" href="' + asset('game', 'css', css) + '">';
html = replaceOnce(html, '</head>', head + '</head>');

const scripts = [...html.matchAll(/<script>([^]*?)<\/script>/g)];
assert.equal(scripts.length, 1);
let js = scripts[0][1];
html = replaceOnce(html, scripts[0][0], '<!--entry-->');
// The editable source also has an embedded QA suite. Remove the suite, its
// settings card and its binding together while preserving custom case import.
js = replaceOnce(js, /function runSelfTests\(\) \{[^]*?(?=function render\(preserveText)/);
js = replaceOnce(js, /<div class="setting-card">\s*<strong[^>]*>[^<]*自检[^]*?id="m-test-out"[^]*?<\/div>\s*<\/div>/);
js = replaceOnce(js, 'cards[2],cards[3]', 'cards[2]');
js = replaceOnce(js, /document\.getElementById\("m-run-tests"\)\.onclick[^]*?\n \};/);

let classic;
html = html.replace(/<script ([^>]*type="application\/json"[^>]*)>([^]*?)<\/script>/g, (_, attrs, raw) => {
  const value = JSON.parse(raw);
  if (!offline && attrs.includes('id="four-source"')) {
    classic = value;
    return '';
  }
  return '<script ' + attrs + '>' + JSON.stringify(value).replaceAll('<', '\\u003c') + '</script>';
});

let entry;
if (offline) {
  const { code } = await transform(js, { ...options, format: 'iife', supported: { 'inline-script': true } });
  entry = '<script>' + code + '</script>';
} else {
  // Keep unvisited portraits out of the first download. Paths resolve against index.html.
  js = js.replace(/(\w+):"data:image\/webp;base64,([A-Za-z0-9+/=]+)"/g, (_, id, bytes) =>
    id + ':' + JSON.stringify(asset(id, 'webp', Buffer.from(bytes, 'base64'))));
  assert(!js.includes('data:image/webp') && files.size > 1);
  assert(classic?.includes('<script'));
  // Defer the complete classic investigation (including its own JS) until requested.
  js = replaceOnce(js, 'function openFour(){', 'function openFour(investigation){');
  js = replaceOnce(js, "JSON.parse(document.getElementById('four-source').textContent)", 'investigation');
  js = replaceOnce(js, "el.querySelector('#play-four').onclick=openFour;", `
    el.querySelector('#play-four').onclick=async ({currentTarget: button})=>{
      button.disabled=true;
      try {
        const {default: investigation}=await import('classic');
        if(button.isConnected && state.screen==='hub')openFour(investigation);
      } catch {
        button.textContent=ui('调查加载失败，点此重试','Investigation unavailable. Tap to retry.');
      } finally {button.disabled=false}
    };`);
  const result = await build({
    ...options, stdin: { contents: js, sourcefile: 'game.js' }, outdir: out,
    bundle: true, write: false, format: 'esm', splitting: true, metafile: true,
    entryNames: 'assets/game-[hash]', chunkNames: 'assets/[name]-[hash]',
    plugins: [{ name: 'classic', setup(ctx) {
      ctx.onResolve({ filter: /^classic$/ }, () => ({ path: 'classic', namespace: 'embedded' }));
      ctx.onLoad({ filter: /.*/, namespace: 'embedded' }, () => ({ contents: classic, loader: 'text' }));
    } }],
  });
  for (const file of result.outputFiles) {
    const path = relative(out, file.path).replaceAll('\\', '/');
    if (path.startsWith('assets/game-')) entry = '<script type="module" src="./' + path + '"></script>';
    files.set(path, file.contents);
  }
  assert(entry && Object.values(result.metafile.outputs).some(o => o.imports.some(i => i.kind === 'dynamic-import')));
}
files.set(offline ? 'OPEN_ME.html' : 'index.html', replaceOnce(html, '<!--entry-->', entry));
for (const [name, data] of files) {
  assert(offline ? name === 'OPEN_ME.html' : /^(index\.html|assets\/[\w-]+\.(js|css|webp))$/.test(name), name);
  if (!name.endsWith('.webp')) assert.doesNotMatch(Buffer.from(data).toString(), /sourceMappingURL|m-run-tests|m-test-out|runSelfTests/);
}
await rm(out, { recursive: true, force: true });
await mkdir(offline ? out : join(out, 'assets'), { recursive: true });
for (const [name, data] of files) await writeFile(join(out, name), data);
console.log('Created', files.size, 'file(s) in', relative(process.cwd(), out));
