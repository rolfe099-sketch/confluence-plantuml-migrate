// Regression tests for the 0.2.0 quality review (29 Nov 2026).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { client, networkReason } = require('../src/confluence');
const { dryRun, apply } = require('../src/run');
const { parseArgs } = require('../bin/confluence-plantuml-migrate');
const F = require('./fixtures');

const SITE = 'https://example.atlassian.net';

function fake(pages) {
  const store = new Map(pages.map((p) => [p.id, { ...p, history: [{ version: 1, storage: p.storage, title: p.title }] }]));
  const res = (status, body) => ({ status, headers: { get: () => null }, text: async () => JSON.stringify(body) });
  const fetch = async (url, init) => {
    const u = new URL(url);
    if (init.method === 'GET' && u.pathname === '/wiki/rest/api/content/search') return res(200, { results: [...store.keys()].map((id) => ({ id })), _links: {} });
    if (init.method === 'GET' && u.pathname === '/wiki/api/v2/spaces') return res(200, { results: [{ id: '1', key: 'DOCS' }] });
    const m = /^\/wiki\/api\/v2\/pages\/(\d+)$/.exec(u.pathname);
    if (init.method === 'GET' && m) {
      const p = store.get(m[1]);
      const want = u.searchParams.get('version');
      const h = want ? p.history.find((x) => x.version === Number(want)) : p.history.at(-1);
      return res(200, { id: p.id, title: h.title, status: 'current', spaceId: '1', version: { number: h.version }, body: { storage: { value: h.storage } } });
    }
    const w = /^\/wiki\/rest\/api\/content\/(\d+)$/.exec(u.pathname);
    if (init.method === 'PUT' && w) {
      const p = store.get(w[1]);
      const b = JSON.parse(init.body);
      if (b.version.number !== p.history.at(-1).version + 1) return res(409, { message: 'conflict' });
      p.history.push({ version: b.version.number, storage: b.body.storage.value, title: b.title });
      return res(200, { version: { number: b.version.number } });
    }
    return res(400, { message: 'unexpected' });
  };
  return { store, fetch };
}

function setup(pages) {
  const f = fake(pages);
  const api = client({ site: SITE, fetch: f.fetch, sleep: async () => {} });
  const lines = [];
  const io = { print: (l) => lines.push(l), now: () => '2026-11-29T00:00:00.000Z', sleep: async () => {}, redact: (s) => String(s) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pum-'));
  const base = { spaces: ['DOCS'], pages: [], macros: ['plantuml', 'power-plant-uml-macro', 'plantuml-svg'], pauseMs: 0, outDir: dir, notify: false };
  return { f, api, io, lines, base };
}

const pagesOf = (n) => Array.from({ length: n }, (_, i) => ({ id: String(100 + i), title: `Page ${i}`, storage: `<p>x</p>${F.avono(F.SEQ)}` }));

test('apply does the whole plan by default, even when it is longer than 25 pages', async () => {
  const { f, api, io, base } = setup(pagesOf(30));
  const d = await dryRun({ ...base, limit: 40 }, api, io);
  assert.equal(d.plan.pages.length, 30);
  // What the command line gives apply when --limit is left out.
  const r = await apply({ ...base, limit: null, planFile: d.planFile }, api, io);
  assert.equal(r.done, 30);
  for (const p of f.store.values()) assert.equal(p.history.length, 2);
});

test('apply with --limit does the first N pages and says so before it starts', async () => {
  const { f, api, io, base, lines } = setup(pagesOf(4));
  const d = await dryRun({ ...base, limit: 25 }, api, io);
  const r = await apply({ ...base, limit: 3, planFile: d.planFile }, api, io);
  assert.equal(r.done, 3);
  assert.equal([...f.store.values()].filter((p) => p.history.length === 2).length, 3);
  const announce = lines.findIndex((l) => /--limit 3: applying the first 3 of the plan's 4 pages/.test(l));
  const first = lines.findIndex((l) => /1\/3 page/.test(l));
  assert.ok(announce !== -1 && announce < first);
});

test('command line: --limit defaults to 25 for the dry run and to the whole plan for apply', () => {
  assert.equal(parseArgs(['--site', SITE, '--space', 'DOCS']).limit, 25);
  assert.equal(parseArgs(['--site', SITE, '--space', 'DOCS', '--limit', '7']).limit, 7);
  assert.equal(parseArgs(['--site', SITE, '--apply', '--plan', 'x/plan.json']).limit, null);
  assert.equal(parseArgs(['--site', SITE, '--apply', '--plan', 'x/plan.json', '--limit', '5']).limit, 5);
  assert.throws(() => parseArgs(['--site', SITE, '--apply', '--plan', 'x/plan.json', '--limit', '0']), /--limit must be/);
});

test('a network error names its cause and what to check', async () => {
  const err = (code) => Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('x'), { code }) });
  assert.match(networkReason(err('ENOTFOUND')), /ENOTFOUND.*check --site/);
  assert.match(networkReason(err('SELF_SIGNED_CERT_IN_CHAIN')), /certificate.*company proxy/);
  assert.match(networkReason(err('UNABLE_TO_GET_ISSUER_CERT_LOCALLY')), /certificate/);
  assert.match(networkReason(err('ECONNREFUSED')), /ECONNREFUSED.*proxy/);
  assert.equal(networkReason(new Error('boom')), 'boom');
  const api = client({ site: SITE, fetch: async () => { throw err('ENOTFOUND'); } });
  await assert.rejects(api.getPage('5'), /network error \(fetch failed: ENOTFOUND/);
});

test('HTTP 401 says what to check; other statuses get no such hint', async () => {
  const answer = (status) => client({ site: SITE, sleep: async () => {}, fetch: async () => ({ status, headers: { get: () => null }, text: async () => JSON.stringify({ message: 'Unauthorized' }) }) });
  await assert.rejects(answer(401).getPage('5'), /HTTP 401 .*CONFLUENCE_EMAIL and CONFLUENCE_API_TOKEN/);
  await assert.rejects(answer(403).getPage('5'), (e) => /HTTP 403/.test(e.message) && !/CONFLUENCE_API_TOKEN/.test(e.message));
});
