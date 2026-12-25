import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { posix } from 'node:path';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), page = read('index.html');
test('the page fetches every module at once, and none that is not used', () => {
  const need = new Set(), walk = f => { if (need.has(f)) return; need.add(f); for (const [, m] of read(f).matchAll(/^\s*import\s[^;]*?from\s*'(\.[^']+)'/gm)) walk(posix.join(posix.dirname(f), m)); }; walk('src/main.js');
  assert.deepEqual([...page.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]).sort(), [...need].sort());
});
test('every element the program asks for by name is on the page', () => { const ids = new Set([...page.matchAll(/\bid="?([\w-]+)/g)].map(m => m[1])); for (const [, id] of read('src/main.js').matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(ids.has(id), id); });
test('every picture in the guide exists', () => { const ids = new Set([...page.matchAll(/<g id="([\w-]+)"/g)].map(m => m[1])); for (const [, id] of page.matchAll(/<use href="#([\w-]+)"/g)) assert.ok(ids.has(id), id); });
