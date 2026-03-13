import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import os from 'os';

import {
  loadDocTypes,
  loadDocTypesFromString,
  DEFAULT_DOCTYPE_PATH,
  DEFAULT_KIND_OPTS,
  NODE_TYPE_DEFAULT,
  resolve,
  prefixes,
  suffixes,
  hasAffix,
  addAffixes,
  stripAffixes,
  padZero,
  convertPlaceholderToRegex,
  fillPlaceholderData,
} from '../src/index';

import type { DocOptsIndex, DocTypeData, PlaceholderData } from '../src/index';


describe('almanac-types', () => {

  describe('defaults', () => {

    it('DEFAULT_DOCTYPE_PATH', () => {
      assert.strictEqual(DEFAULT_DOCTYPE_PATH, './t.doc.toml');
    });

    it('DEFAULT_KIND_OPTS has doc, zombie, template', () => {
      assert.ok(DEFAULT_KIND_OPTS.doc);
      assert.strictEqual(DEFAULT_KIND_OPTS.doc.color, '#31AF31');
      assert.ok(DEFAULT_KIND_OPTS.zombie);
      assert.strictEqual(DEFAULT_KIND_OPTS.zombie.emoji, '🧟');
      assert.ok(DEFAULT_KIND_OPTS.template);
      assert.strictEqual(DEFAULT_KIND_OPTS.template.emoji, '🧩');
    });

  });

  describe('loadDocTypesFromString()', () => {

    describe('toml', () => {

      it('parses type definitions', () => {
        const content = `
[entry]
prefix = "e."
color = "#FF0000"

[journal]
prefix = ":date."
path = "/journal"
`;
        const data: DocTypeData = loadDocTypesFromString(content, '.toml');
        assert.strictEqual(data.entry?.prefix, 'e.');
        assert.strictEqual(data.entry?.color, '#FF0000');
        assert.strictEqual(data.journal?.prefix, ':date.');
        assert.strictEqual(data.journal?.path, '/journal');
      });

      it('parses kind overrides', () => {
        const content = `
[kind.doc]
color = "#0000FF"
`;
        const data: DocTypeData = loadDocTypesFromString(content, '.toml');
        assert.ok(data.kind);
        assert.strictEqual((data.kind as DocOptsIndex).doc?.color, '#0000FF');
      });

    });

    describe('yaml', () => {

      it('parses type definitions', () => {
        const content = `
entry:
  prefix: "e."
  color: "#FF0000"
journal:
  prefix: ":date."
  path: "/journal"
`;
        const data: DocTypeData = loadDocTypesFromString(content, '.yaml');
        assert.strictEqual(data.entry?.prefix, 'e.');
        assert.strictEqual(data.journal?.path, '/journal');
      });

    });

  });

  describe('loadDocTypes()', () => {

    let tmpDir: string;

    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'almanac-types-test-'));
    });

    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('loads toml file', () => {
      const filePath = path.join(tmpDir, 't.doc.toml');
      fs.writeFileSync(filePath, `
[entry]
prefix = "e."
`);
      const data: DocTypeData = loadDocTypes(filePath);
      assert.strictEqual(data.entry?.prefix, 'e.');
    });

    it('returns empty for nonexistent file', () => {
      const data = loadDocTypes('/nonexistent/t.doc.toml');
      assert.deepStrictEqual(data, {});
    });

  });

  describe('resolve()', () => {

    const typeOpts: DocOptsIndex = {
      entry: { prefix: 'e.' },
      journal: { prefix: ':date.' },
      note: { path: '/notes' },
      tagged: { attr: 'type' },
    };

    it('resolves by prefix (highest precedence)', () => {
      const result = resolve(typeOpts, 'e.my-entry');
      assert.strictEqual(result, 'entry');
    });

    it('resolves by attr (second precedence)', () => {
      const result = resolve(typeOpts, 'some-file', undefined, undefined, { type: 'tagged' });
      assert.strictEqual(result, 'tagged');
    });

    it('resolves by path (lowest precedence)', () => {
      const result = resolve(typeOpts, 'my-note', '/ws/notes/my-note', '/ws');
      assert.strictEqual(result, 'note');
    });

    it('returns default when no match', () => {
      const result = resolve(typeOpts, 'random-file');
      assert.strictEqual(result, NODE_TYPE_DEFAULT);
    });

    it('returns default for empty typeOpts', () => {
      const result = resolve({}, 'anything');
      assert.strictEqual(result, NODE_TYPE_DEFAULT);
    });

    it('prefix takes precedence over attr', () => {
      const result = resolve(typeOpts, 'e.my-entry', undefined, undefined, { type: 'tagged' });
      assert.strictEqual(result, 'entry');
    });

    it('resolves placeholder prefix', () => {
      const result = resolve(typeOpts, '2024-01-15.daily');
      assert.strictEqual(result, 'journal');
    });

  });

  describe('affix utilities', () => {

    const typeOpts: DocOptsIndex = {
      entry: { prefix: 'e.' },
      review: { suffix: '.rev' },
    };

    describe('prefixes()', () => {

      it('returns all prefixes', () => {
        const result = prefixes(typeOpts);
        assert.deepStrictEqual(result, ['e.']);
      });

    });

    describe('suffixes()', () => {

      it('returns all suffixes', () => {
        const result = suffixes(typeOpts);
        assert.deepStrictEqual(result, ['.rev']);
      });

    });

    describe('hasAffix()', () => {

      it('detects prefix', () => {
        const [unfixed, affixed] = hasAffix(typeOpts, 'e.my-entry');
        assert.strictEqual(unfixed, 'my-entry');
        assert.strictEqual(affixed, 'e.my-entry');
      });

      it('detects suffix', () => {
        const [unfixed, affixed] = hasAffix(typeOpts, 'my-doc.rev');
        assert.strictEqual(unfixed, 'my-doc');
        assert.strictEqual(affixed, 'my-doc.rev');
      });

      it('returns same for no affix', () => {
        const [unfixed, affixed] = hasAffix(typeOpts, 'plain-file');
        assert.strictEqual(unfixed, 'plain-file');
        assert.strictEqual(affixed, 'plain-file');
      });

    });

    describe('addAffixes()', () => {

      it('adds prefix', () => {
        const result = addAffixes('my-entry', 'e.', undefined);
        assert.strictEqual(result, 'e.my-entry');
      });

      it('adds suffix', () => {
        const result = addAffixes('my-doc', undefined, '.rev');
        assert.strictEqual(result, 'my-doc.rev');
      });

      it('adds both', () => {
        const result = addAffixes('doc', 'pre-', '-suf');
        assert.strictEqual(result, 'pre-doc-suf');
      });

      it('does not double-add prefix', () => {
        const result = addAffixes('e.my-entry', 'e.', undefined);
        assert.strictEqual(result, 'e.my-entry');
      });

      it('does not double-add suffix', () => {
        const result = addAffixes('my-doc.rev', undefined, '.rev');
        assert.strictEqual(result, 'my-doc.rev');
      });

    });

    describe('stripAffixes()', () => {

      it('strips prefix', () => {
        const result = stripAffixes('e.my-entry', 'e.', undefined);
        assert.strictEqual(result, 'my-entry');
      });

      it('strips suffix', () => {
        const result = stripAffixes('my-doc.rev', undefined, '.rev');
        assert.strictEqual(result, 'my-doc');
      });

    });

  });

  describe('placeholder utilities', () => {

    describe('padZero()', () => {

      it('pads single digit', () => {
        assert.strictEqual(padZero(5), '05');
      });

      it('does not pad double digit', () => {
        assert.strictEqual(padZero(12), '12');
      });

    });

    describe('convertPlaceholderToRegex()', () => {

      it('converts :date placeholder for prefix', () => {
        const rgx = convertPlaceholderToRegex(':date.', 'prefix');
        assert.ok(rgx.test('2024-01-15.'));
        assert.ok(!rgx.test('not-a-date.'));
      });

      it('converts :year placeholder for suffix', () => {
        const rgx = convertPlaceholderToRegex('.:year', 'suffix');
        assert.ok(rgx.test('.2024'));
      });

      it('converts :id placeholder', () => {
        const rgx = convertPlaceholderToRegex(':id-', 'prefix');
        assert.ok(rgx.test('abc123-'));
      });

    });

    describe('fillPlaceholderData()', () => {

      it('fills :id', () => {
        const result = fillPlaceholderData(':id.test', { id: 'abc123' });
        assert.strictEqual(result, 'abc123.test');
      });

      it('fills :date', () => {
        const date = new Date(2024, 0, 15); // Jan 15 2024
        const result = fillPlaceholderData(':date.daily', { date });
        assert.strictEqual(result, '2024-01-15.daily');
      });

      it('fills :year, :month, :day', () => {
        const date = new Date(2024, 2, 5); // Mar 5 2024
        const result = fillPlaceholderData(':year-:month-:day', { date });
        assert.strictEqual(result, '2024-03-05');
      });

      it('fills :hour, :minute', () => {
        const date = new Date(2024, 0, 1, 9, 5);
        const result = fillPlaceholderData(':hour::minute', { date });
        assert.strictEqual(result, '09:05');
      });

      it('uses current date when no date provided', () => {
        const result = fillPlaceholderData(':year');
        const year = new Date().getFullYear().toString();
        assert.strictEqual(result, year);
      });

    });

  });

});
