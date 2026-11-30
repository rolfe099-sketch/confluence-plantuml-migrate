// docs/TARGET.md describes what the script writes. These tests keep the
// document and src/target.js in step: a change to one fails until the
// other matches.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { DEFAULT_TARGET, KNOWN_APPS, buildMacro, findTargetMacros } = require('../src/target');

const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'TARGET.md'), 'utf8');

test('TARGET.md lists exactly the app IDs the script accepts, for the same clouds', () => {
  const rows = [...doc.matchAll(/^\s*\| (Atlassian [A-Za-z ]+?) \| `([0-9a-f-]{36})` \|$/gm)].map((m) => [m[2], m[1]]);
  assert.deepEqual(Object.fromEntries(rows), { ...KNOWN_APPS });
});

test('TARGET.md names the default key and environment the script uses', () => {
  const [app, env] = DEFAULT_TARGET.extensionKey.split('/');
  assert.ok(doc.includes(app.slice(0, 8)) && doc.includes(env), 'default key');
  assert.ok(doc.includes(`key="forge-environment">${DEFAULT_TARGET.environment}<`));
  assert.ok(doc.includes(`key="extension-title">${DEFAULT_TARGET.title}<`));
});

test('TARGET.md shows every attribute and setting the script writes, in the same order', () => {
  const built = buildMacro('A -> B', DEFAULT_TARGET, '00000000-0000-4000-8000-000000000000').xml;
  const node = built.slice(0, built.indexOf('<ac:adf-fallback>'));
  const keys = (xml) => [...xml.matchAll(/<ac:adf-(attribute|parameter) key="([^"]+)">/g)].map((m) => `${m[1]}:${m[2]}`);
  const sample = doc.slice(doc.indexOf('```xml'), doc.indexOf('<ac:adf-fallback>'));
  assert.deepEqual(keys(sample), keys(node));
  for (const [k, v] of [['lang', 'plantuml'], ['theme', 'auto'], ['size', 'auto']]) {
    assert.ok(node.includes(`key="${k}">${v}<`) && sample.includes(`key="${k}">${v}<`), k);
  }
  assert.equal(findTargetMacros(built)[0].source, 'A -> B');
});
