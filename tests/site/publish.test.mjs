// The check at the end of a build finds what must not go online, and the skill's catalogue is up to date. cd site && npm run build && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { problems } from '../../site/src/publish.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), DIST = process.env.SITE_DIST || join(ROOT, 'site/dist');
const folder = mkdtempSync(join(tmpdir(), 'site-'));
test.after(() => rmSync(folder, { recursive: true }));

test('a finished build has no problems, and each planted one is found', () => {
  const copy = join(folder, 'dist'); cpSync(DIST, copy, { recursive: true });
  assert.deepEqual(problems(copy), []);
  const about = join(copy, 'about.html'), whole = readFileSync(about, 'utf8');
  for (const [planted, found] of [
    ['<p>[NEEDS: a phone number]</p>', /contains .*NEEDS/], ['<a href="nowhere">x</a>', /missing nowhere/], ['<a href="./#nowhere">x</a>', /missing place #nowhere/],
    ['<a href="interactions#nowhere">x</a>', /missing place interactions#nowhere/], ['<img src="https://example.com/x.png">', /loads https:\/\/example\.com/],
    ['<script>localStorage.x = 1</script>', /stores something/],
  ]) {
    writeFileSync(about, whole + planted);
    const got = problems(copy); assert.equal(got.length, 1, planted + ' ' + got); assert.match(got[0], found);
  }
  writeFileSync(about, whole);
  // The demos are written by hand, one plain file each.
  const demo = join(copy, 'entries/ripple/demo.html'), own = readFileSync(demo, 'utf8'), outside = 'https://example.com/x';
  for (const [planted, found] of [
    [`<img src='${outside}'>`, /loads https/], [`<img src=${outside}>`, /loads https/], [`<style>a { background: url(${outside}) }</style>`, /another host/], [`<style>@import '${outside}';</style>`, /another host/],
    [`<script>fetch("${outside}")</script>`, /another host/], [`<script>import('${outside}')</script>`, /another host/], ['<script>sessionStorage.x = 1</script>', /stores something/],
  ]) {
    writeFileSync(demo, own + planted);
    const got = problems(copy); assert.equal(got.length, 1, planted + ' ' + got); assert.match(got[0], found);
  }
  writeFileSync(demo, own);
  writeFileSync(about, whole.replace('static.cloudflareinsights.com', '')); assert.match(problems(copy).join(), /visitor counter/);
  writeFileSync(about, whole); rmSync(join(copy, 'imprint.html')); assert.match(problems(copy).join(), /imprint\.html is missing/);
});

test('styles come before the scripts and the facts, site.ts before the stage, and what the scripts import is asked for early', () => {
  for (const name of ['index', 'interactions', 'about']) {
    const text = readFileSync(join(DIST, name + '.html'), 'utf8'), at = part => { const i = text.indexOf(part); assert.ok(i > 0, `${name}: ${part}`); return i; };
    const page = at('src="/_astro/Page'), styles = text.lastIndexOf('rel="stylesheet"');
    assert.ok(styles > 0 && styles < page && styles < at('application/ld+json'), name);
    if (name !== 'about') assert.ok(page < at('src="/_astro/WorldScript'), name);
    assert.doesNotMatch(text, /_astro\/manbun[^"]*\.js/, 'Manbun is loaded later');
    for (const [, src] of text.matchAll(/<script type="module" src="(\/_astro\/[^"]+)"/g)) for (const [, file] of readFileSync(join(DIST, src), 'utf8').matchAll(/(?:from|\bimport)\s*["']\.\/([^"']+\.js)["']/g)) assert.ok(at(`rel="modulepreload" href="/_astro/${file}"`) < page, file);
  }
});

test('the catalogue of the skill matches the entries', () => {
  const out = join(folder, 'catalogue.md'); execFileSync(process.execPath, [join(ROOT, 'tools/build_skill.ts'), out]);
  const read = path => readFileSync(path, 'utf8').replace(/tools\/build_skill\.\w+/, '');
  assert.equal(read(out), read(join(ROOT, 'skills/ui-interactions/references/catalogue.md')), 'run node tools/build_skill.ts');
});
