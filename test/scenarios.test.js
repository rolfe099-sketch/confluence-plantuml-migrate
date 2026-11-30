// Scenario tests: what happens in a large migration when something goes
// wrong halfway. All SIMULATED against a fake Confluence (below) that pages
// its search results, answers 429 like a busy site, refuses saves on
// restricted pages and can lose the answer to a save. No real site is used.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { client } = require('../src/confluence');
const { dryRun, apply, undo, Stop } = require('../src/run');
const { findTargetMacros } = require('../src/target');
const F = require('./fixtures');

const SITE = 'https://example.atlassian.net';
const res = (status, body, headers = {}) => ({ status, headers: { get: (h) => headers[h.toLowerCase()] ?? null }, text: async () => JSON.stringify(body) });

/**
 * A fake Confluence with `n` pages, each holding old PlantUML macros.
 * pageSize: search results per page (cursor paging, as Confluence does).
 * every429: every k-th request is answered 429 with Retry-After: 1.
 * forbidden: page ids whose saves get 403. gone: page ids whose reads get 404.
 * loseAnswerOf: a page id whose save is stored, but whose answer is lost.
 */
function bigFake(n, { pageSize = 25, every429 = 0, forbidden = [], gone = [], loseAnswerOf = null, storage = null } = {}) {
  const store = new Map();
  for (let i = 0; i < n; i++) {
    const id = String(1000 + i);
    const s = storage || `<p>Page ${i}</p>${F.avono(`${F.SEQ}\n' page ${i}`)}<table><tbody><tr><td>${F.power(F.CLASS)}</td></tr></tbody></table>`;
    store.set(id, { id, history: [{ version: 1, storage: s, title: `Page ${i}` }] });
  }
  const stats = { requests: 0, searches: 0, puts: 0, sleeps: [] };
  // Faults that a test can switch off once the failure has happened.
  const faults = { loseAnswerOf };
  const fetch = async (url, init) => {
    stats.requests++;
    if (every429 && stats.requests % every429 === 0) return res(429, { message: 'Rate limited' }, { 'retry-after': '1' });
    const u = new URL(url);
    if (init.method === 'GET' && u.pathname === '/wiki/rest/api/content/search') {
      stats.searches++;
      const from = Number(u.searchParams.get('cursor') || 0);
      const ids = [...store.keys()].filter((id) => /ac:name="(plantuml|power-plant-uml-macro)"/.test(store.get(id).history.at(-1).storage));
      const slice = ids.slice(from, from + pageSize);
      const next = from + pageSize < ids.length ? { next: `/rest/api/content/search?cql=x&cursor=${from + pageSize}` } : {};
      return res(200, { results: slice.map((id) => ({ id })), _links: next });
    }
    if (init.method === 'GET' && u.pathname === '/wiki/api/v2/spaces') return res(200, { results: [{ id: '1', key: 'DOCS' }] });
    const m = /^\/wiki\/api\/v2\/pages\/(\d+)$/.exec(u.pathname);
    if (init.method === 'GET' && m) {
      if (gone.includes(m[1])) return res(404, { message: 'Not found' });
      const p = store.get(m[1]);
      const want = u.searchParams.get('version');
      const h = want ? p.history.find((x) => x.version === Number(want)) : p.history.at(-1);
      return res(200, { id: p.id, title: h.title, status: 'current', spaceId: '1', version: { number: h.version }, body: { storage: { value: h.storage } } });
    }
    const w = /^\/wiki\/rest\/api\/content\/(\d+)$/.exec(u.pathname);
    if (init.method === 'PUT' && w) {
      stats.puts++;
      if (forbidden.includes(w[1])) return res(403, { message: 'Not permitted to edit this page' });
      const p = store.get(w[1]);
      const b = JSON.parse(init.body);
      if (b.version.number !== p.history.at(-1).version + 1) return res(409, { message: 'Version conflict' });
      p.history.push({ version: b.version.number, storage: b.body.storage.value, title: b.title });
      if (w[1] === faults.loseAnswerOf) throw Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }) });
      return res(200, { version: { number: b.version.number } });
    }
    return res(400, { message: 'unexpected' });
  };
  const api = client({ site: SITE, fetch, sleep: async (ms) => stats.sleeps.push(ms) });
  const lines = [];
  const io = { print: (l) => lines.push(l), now: () => `2026-11-30T00:00:00.${String(Math.random()).slice(2, 5)}Z`, sleep: async () => {}, redact: (s) => String(s) };
  const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pum-scn-'));
  const base = { spaces: ['DOCS'], pages: [], macros: ['plantuml', 'power-plant-uml-macro', 'plantuml-svg'], pauseMs: 0, notify: false };
  const original = new Map([...store].map(([id, p]) => [id, p.history[0].storage]));
  return { store, stats, faults, api, io, lines, dir, base, original };
}

const changed = (store) => [...store.values()].filter((p) => p.history.length > 1).map((p) => p.id);

test('simulated: a 1,000-page space is searched page by page; every page is planned once, nothing is written', async () => {
  const s = bigFake(1000, { pageSize: 25 });
  const d = await dryRun({ ...s.base, limit: 1000, outDir: s.dir() }, s.api, s.io);
  assert.equal(d.plan.pages.length, 1000);
  assert.equal(new Set(d.plan.pages.map((p) => p.id)).size, 1000, 'no page twice');
  assert.equal(d.plan.pages.reduce((n, p) => n + p.moves.length, 0), 2000, 'two macros on every page');
  assert.equal(s.stats.searches, 40, 'followed all 40 result pages');
  assert.equal(s.stats.puts, 0);
});

test('simulated: the dry-run limit stops the search early, and a later dry run finds the rest', async () => {
  const s = bigFake(120, { pageSize: 25 });
  const d1 = await dryRun({ ...s.base, limit: 50, outDir: s.dir() }, s.api, s.io);
  assert.equal(d1.plan.pages.length, 50);
  assert.ok(s.stats.searches <= 3, 'did not read the whole space');
  await apply({ ...s.base, limit: null, planFile: d1.planFile, outDir: path.dirname(d1.planFile) }, s.api, s.io);
  const d2 = await dryRun({ ...s.base, limit: 1000, outDir: s.dir() }, s.api, s.io);
  assert.equal(d2.plan.pages.length, 70, 'only the pages still to move');
});

test('simulated: 429 answers during a 200-page apply are waited out; every page is saved once and checked', async () => {
  const s = bigFake(200, { every429: 7 });
  const d = await dryRun({ ...s.base, limit: 1000, outDir: s.dir() }, s.api, s.io);
  const a = await apply({ ...s.base, limit: null, planFile: d.planFile, outDir: path.dirname(d.planFile) }, s.api, s.io);
  assert.equal(a.done, 200);
  for (const p of s.store.values()) assert.equal(p.history.length, 2, `page ${p.id} saved exactly once`);
  assert.ok(s.stats.sleeps.length > 100, 'it waited');
  assert.ok(s.stats.sleeps.every((ms) => ms === 1000), 'as long as Retry-After asked');
  const log = fs.readFileSync(a.logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(log.filter((e) => e.type === 'check' && e.ok).length, 200);
});

test('simulated: a run cut off during a save stops at once; undo restores every page it changed, the cut one included', async () => {
  const s = bigFake(30, { loseAnswerOf: '1014' });
  const d = await dryRun({ ...s.base, limit: 1000, outDir: s.dir() }, s.api, s.io);
  await assert.rejects(apply({ ...s.base, limit: null, planFile: d.planFile, outDir: path.dirname(d.planFile) }, s.api, s.io), Stop);
  assert.equal(changed(s.store).length, 15, '14 saved and answered, 1 saved with the answer lost');
  assert.ok(s.lines.some((l) => /Stopped after 14 page\(s\).*network error/.test(l)));
  s.faults.loseAnswerOf = null; // the network is back
  const logFile = fs.readdirSync(path.dirname(d.planFile)).find((f) => /^changes-.*\.jsonl$/.test(f));
  const u = await undo({ ...s.base, undoLog: path.join(path.dirname(d.planFile), logFile), apply: true }, s.api, s.io);
  assert.equal(u.done, 15);
  for (const [id, storage] of s.original) assert.equal(s.store.get(id).history.at(-1).storage, storage, `page ${id} as before`);
});

test('simulated: a page the account cannot edit stops the run with nothing written to it; a new dry run with --skip-page finishes the job', async () => {
  const s = bigFake(30, { forbidden: ['1009'] });
  const d = await dryRun({ ...s.base, limit: 1000, outDir: s.dir() }, s.api, s.io);
  await assert.rejects(apply({ ...s.base, limit: null, planFile: d.planFile, outDir: path.dirname(d.planFile) }, s.api, s.io), Stop);
  assert.equal(changed(s.store).length, 9);
  assert.equal(s.store.get('1009').history.length, 1, 'nothing written to the restricted page');
  assert.ok(s.lines.some((l) => /cannot edit this page \(HTTP 403\).*--skip-page 1009/.test(l)));
  const d2 = await dryRun({ ...s.base, limit: 1000, skipPages: ['1009'], outDir: s.dir() }, s.api, s.io);
  assert.equal(d2.plan.pages.length, 20, 'only the 20 pages after it');
  const a2 = await apply({ ...s.base, limit: null, planFile: d2.planFile, outDir: path.dirname(d2.planFile) }, s.api, s.io);
  assert.equal(a2.done, 20);
  assert.equal(changed(s.store).length, 29);
});

test('simulated: --skip-page with --apply leaves a planned page alone and says so', async () => {
  const s = bigFake(5);
  const d = await dryRun({ ...s.base, limit: 1000, outDir: s.dir() }, s.api, s.io);
  const a = await apply({ ...s.base, limit: null, skipPages: ['1002'], planFile: d.planFile, outDir: path.dirname(d.planFile) }, s.api, s.io);
  assert.equal(a.done, 4);
  assert.equal(s.store.get('1002').history.length, 1);
  assert.ok(s.lines.some((l) => /--skip-page: 1 page\(s\) of the plan left alone/.test(l)));
});

test('simulated: undo after a stopped run restores exactly the pages that run changed', async () => {
  const s = bigFake(12, { forbidden: ['1006'] });
  const d = await dryRun({ ...s.base, limit: 1000, outDir: s.dir() }, s.api, s.io);
  await assert.rejects(apply({ ...s.base, limit: null, planFile: d.planFile, outDir: path.dirname(d.planFile) }, s.api, s.io), Stop);
  const dir = path.dirname(d.planFile);
  const logFile = path.join(dir, fs.readdirSync(dir).find((f) => /^changes-.*\.jsonl$/.test(f)));
  const log = fs.readFileSync(logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(log.some((e) => e.type === 'refused' && e.pageId === '1006' && e.status === 403), 'the refusal is logged');
  const u = await undo({ ...s.base, undoLog: logFile, apply: true }, s.api, s.io);
  assert.equal(u.done, 6);
  assert.ok(!s.lines.some((l) => /check by hand: page 1006/.test(l)), 'a refused save is not sent to a person to check');
  for (const [id, storage] of s.original) assert.equal(s.store.get(id).history.at(-1).storage, storage);
  const untouched = [...s.store.values()].filter((p) => p.history.length === 1).map((p) => p.id);
  assert.deepEqual(untouched, ['1006', '1007', '1008', '1009', '1010', '1011']);
});

test('simulated: a page deleted between the search and the read is noted, and the dry run goes on', async () => {
  const s = bigFake(10, { gone: ['1003'] });
  const d = await dryRun({ ...s.base, limit: 1000, outDir: s.dir() }, s.api, s.io);
  assert.equal(d.plan.pages.length, 9);
  assert.ok(s.lines.some((l) => /page 1003: could not be read \(HTTP 404\): left out/.test(l)));
  assert.match(fs.readFileSync(d.reportFile, 'utf8'), /- Page 1003: could not be read \\\(HTTP 404\\\); left out\./);
});

test('simulated: 40 macros on one page, in layouts, tables, expands and between other macros, all moved exactly', async () => {
  const info = (t) => `<ac:structured-macro ac:name="info"><ac:rich-text-body><p>${t}</p></ac:rich-text-body></ac:structured-macro>`;
  const expand = (inner) => `<ac:structured-macro ac:name="expand"><ac:parameter ac:name="title">More</ac:parameter><ac:rich-text-body>${inner}</ac:rich-text-body></ac:structured-macro>`;
  let body = '';
  for (let i = 0; i < 10; i++) {
    body += `<ac:layout><ac:layout-section ac:type="two_equal"><ac:layout-cell>${F.avono(`@startuml\nA -> B : ${i}\n@enduml`, F.p('title', `T${i}`))}</ac:layout-cell><ac:layout-cell>${info(i)}</ac:layout-cell></ac:layout-section></ac:layout>`;
    body += `<table><tbody><tr><td>${F.power(`class C${i}`)}</td><td>${expand(F.avonoLegacy(`@startuml\nX${i} -> Y\n@enduml`))}</td></tr></tbody></table>`;
    body += `<p>Text ${i} &amp; more</p>${F.grovr(`@startuml\nZ${i} -> W\n@enduml`)}${info(`after ${i}`)}`;
  }
  const s = bigFake(1, { storage: body });
  const d = await dryRun({ ...s.base, limit: 1000, outDir: s.dir() }, s.api, s.io);
  assert.equal(d.plan.pages[0].moves.length, 40);
  await apply({ ...s.base, limit: null, planFile: d.planFile, outDir: path.dirname(d.planFile) }, s.api, s.io);
  const saved = s.store.get('1000').history.at(-1).storage;
  const sources = findTargetMacros(saved).map((t) => t.source);
  assert.equal(sources.length, 40);
  assert.ok(sources.includes('@startuml\nA -> B : 7\n@enduml') && sources.includes('class C3') && sources.includes('@startuml\nZ9 -> W\n@enduml'));
  assert.equal((saved.match(/ac:name="info"/g) || []).length, 20, 'every other macro still there');
  assert.equal((saved.match(/ac:name="expand"/g) || []).length, 10);
  assert.ok(!/ac:name="(plantuml|power-plant-uml-macro|plantuml-svg)"/.test(saved), 'no old macro left');
});

test('command line: --skip-page takes page ids, for the dry run and apply, not for undo', () => {
  const { parseArgs } = require('../bin/confluence-plantuml-migrate');
  assert.deepEqual(parseArgs(['--site', SITE, '--space', 'DOCS', '--skip-page', '12', '--skip-page', '34']).skipPages, ['12', '34']);
  assert.deepEqual(parseArgs(['--site', SITE, '--apply', '--plan', 'x/plan.json', '--skip-page', '12']).skipPages, ['12']);
  assert.throws(() => parseArgs(['--site', SITE, '--space', 'DOCS', '--skip-page', 'abc']), /page id/);
  assert.throws(() => parseArgs(['--site', SITE, '--undo', 'x/changes.jsonl', '--skip-page', '12']), /--undo takes only/);
});
