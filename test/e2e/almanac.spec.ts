import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import os from 'os';

import {
  loadDocTypesFromString,
  loadAttrTypesFromString,
  DEFAULT_DOCTYPE_PATH,
  DEFAULT_ATTRTYPE_PATH,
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
} from '../../src/index';

import { loadDocTypes, loadAttrTypes, DEFAULT_DOCTYPES, DEFAULT_ATTRTYPES } from '../../src/node';

import type { DocOptsIndex, DocTypeData, AttrTypeData } from '../../src/index';


describe('almanac', () => {

  describe('defaults', () => {

    it('DEFAULT_DOCTYPE_PATH', () => {
      assert.strictEqual(DEFAULT_DOCTYPE_PATH, './t.doc.toml');
    });

    // Doc kind/status defaults (default/template/media/zombie, orphan/isolate)
    // live in trug's [doc] config section — see trug/test/load.spec.ts

    it('DEFAULT_DOCTYPES loaded from t.doc.toml', () => {
      // nested types
      assert.ok(DEFAULT_DOCTYPES.types);
      // the root doctype is named `doc` (renamed from `default`, 2026-08-11)
      const dflt = DEFAULT_DOCTYPES.types!.doc;
      assert.ok(dflt);
      assert.strictEqual(dflt.path, '/');
      assert.strictEqual(dflt.color, '#31AF31');
      assert.deepStrictEqual(dflt.attrs, ['title', 'id', 'ctime', 'mtime', 'vtime']);
      const book = DEFAULT_DOCTYPES.types!.book;
      assert.ok(book);
      assert.strictEqual(book.prefix, 'bk.');
      assert.ok(book.attrs!.includes('author'));
      assert.strictEqual(DEFAULT_DOCTYPES.resAttr, false);
    });

    it('DEFAULT_ATTRTYPE_PATH', () => {
      assert.strictEqual(DEFAULT_ATTRTYPE_PATH, './t.attr.toml');
    });

    it('DEFAULT_ATTRTYPES', () => {
      const attrs = DEFAULT_ATTRTYPES;   // a map: attr name -> type
      const names = Object.keys(attrs);
      // all attrs present
      assert.ok(names.includes('hypernym'));
      assert.ok(names.includes('hyponym'));
      assert.ok(names.includes('synonym'));
      assert.ok(names.includes('antonym'));
      assert.ok(names.includes('ctime'));
      assert.ok(names.includes('id'));
      assert.ok(names.includes('title'));
      assert.ok(names.includes('author'));
      // sync pairs
      assert.strictEqual(attrs.hypernym.sync, 'hyponym');
      assert.strictEqual(attrs.synonym.sync, 'synonym');
      // compute function-name bindings
      assert.strictEqual(attrs.ctime.compute, 'created');
      assert.strictEqual(attrs.author.compute, undefined);
      // folded-in overrides (formerly a separate [hypernym] section)
      assert.strictEqual(attrs.hypernym.target, 'entry');
      // color is now an EMPTY documented column in the chart — no value shipped
      assert.strictEqual(attrs.hypernym.color, undefined);
    });

  });

  describe('resAttr', () => {

    it('sets resAttr via loadDocTypesFromString', () => {
      const content = '[entry]\n'
                    + 'prefix = "e."\n'
                    + '\n'
                    + '[tagged]\n'
                    + 'attr = "type"\n';
      const data: DocTypeData = loadDocTypesFromString(content, '.toml');
      assert.strictEqual(data.resAttr, true);
    });

  });

  describe('loadDocTypesFromString()', () => {

    describe('toml', () => {

      it('parses type definitions', () => {
        const content = '[entry]\n'
                      + 'prefix = "e."\n'
                      + 'color = "#FF0000"\n'
                      + '\n'
                      + '[journal]\n'
                      + 'prefix = ":date."\n'
                      + 'path = "/journal"\n';
        const data: DocTypeData = loadDocTypesFromString(content, '.toml');
        assert.ok(data.types);
        assert.strictEqual(data.types!.entry?.prefix, 'e.');
        assert.strictEqual(data.types!.entry?.color, '#FF0000');
        assert.strictEqual(data.types!.journal?.prefix, ':date.');
        assert.strictEqual(data.types!.journal?.path, '/journal');
        assert.strictEqual(data.resAttr, false);
      });

      it('sets resAttr when any doctype sets attr', () => {
        const content = '[entry]\n'
                      + 'prefix = "e."\n'
                      + 'attr = true\n';
        const data: DocTypeData = loadDocTypesFromString(content, '.toml');
        assert.strictEqual(data.resAttr, true);
      });

      it('sets resAttr for nested doctype tables', () => {
        const content = '[book]\n'
                      + 'path = "/books/"\n'
                      + '\n'
                      + '[book.scifi]\n'
                      + 'path = "/books/scifi"\n'
                      + 'attr = true\n';
        const data: DocTypeData = loadDocTypesFromString(content, '.toml');
        assert.strictEqual(data.resAttr, true);
      });

      it('parses the icon field', () => {
        const content = '[entry]\n'
                      + 'icon = "🏷"\n';
        const data: DocTypeData = loadDocTypesFromString(content, '.toml');
        assert.strictEqual(data.types!.entry?.icon, '🏷');
      });

      it('accepts legacy "emoji" key as an "icon" alias', () => {
        const content = '[entry]\n'
                      + 'emoji = "🏷"\n';
        const data: DocTypeData = loadDocTypesFromString(content, '.toml');
        assert.strictEqual(data.types!.entry?.icon, '🏷');
      });

      it('"icon" wins when both "icon" and legacy "emoji" are present', () => {
        const content = '[entry]\n'
                      + 'icon = "🌱"\n'
                      + 'emoji = "🏷"\n';
        const data: DocTypeData = loadDocTypesFromString(content, '.toml');
        assert.strictEqual(data.types!.entry?.icon, '🌱');
      });

    });

    describe('yaml', () => {

      it('parses type definitions', () => {
        const content = 'entry:\n'
                      + '  prefix: "e."\n'
                      + '  color: "#FF0000"\n'
                      + 'journal:\n'
                      + '  prefix: ":date."\n'
                      + '  path: "/journal"\n';
        const data: DocTypeData = loadDocTypesFromString(content, '.yaml');
        assert.ok(data.types);
        assert.strictEqual(data.types!.entry?.prefix, 'e.');
        assert.strictEqual(data.types!.journal?.path, '/journal');
      });

    });

  });

  describe('loadDocTypes()', () => {

    let tmpDir: string;

    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'almanac-test-'));
    });

    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('loads toml file', () => {
      const filePath = path.join(tmpDir, 't.doc.toml');
      const content = '[entry]\n'
                    + 'prefix = "e."\n';
      fs.writeFileSync(filePath, content);
      const data: DocTypeData = loadDocTypes(filePath);
      assert.strictEqual(data.types!.entry?.prefix, 'e.');
    });

    it('returns finalized empty manifest for nonexistent file', () => {
      const data = loadDocTypes('/nonexistent/t.doc.toml');
      assert.deepStrictEqual(data, { resAttr: false });
    });

  });

  describe('loadAttrTypesFromString()', () => {

    describe('toml', () => {

      it('parses the attr map (name = key)', () => {
        const content = 'hypernym = { sync = "hyponym" }\n'
                      + 'author = {}\n'
                      + 'id = { compute = "id" }\n';
        const data: AttrTypeData = loadAttrTypesFromString(content, '.toml');
        assert.strictEqual(Object.keys(data).length, 3);
        assert.strictEqual(data.hypernym.sync, 'hyponym');
        assert.ok('author' in data);
        assert.strictEqual(data.id.compute, 'id');
      });

      it('parses the compute function-name binding', () => {
        const content = 'ctime = { compute = "created" }\n';
        const data: AttrTypeData = loadAttrTypesFromString(content, '.toml');
        assert.strictEqual(data.ctime.compute, 'created');
      });

      it('parses folded-in overrides (target / color / directional)', () => {
        const content: string = 'hypernym = { target = "entry", color = "#FF0000", directional = true }\n';
        const data: AttrTypeData = loadAttrTypesFromString(content, '.toml');
        assert.strictEqual(data.hypernym.target, 'entry');
        assert.strictEqual(data.hypernym.color, '#FF0000');
        assert.strictEqual(data.hypernym.directional, true);
      });

    });

    describe('yaml', () => {

      it('parses the attr map (name = key)', () => {
        const content = 'hypernym:\n'
                      + '  sync: hyponym\n'
                      + 'see-also: {}\n';
        const data: AttrTypeData = loadAttrTypesFromString(content, '.yaml');
        assert.strictEqual(Object.keys(data).length, 2);
        assert.strictEqual(data.hypernym.sync, 'hyponym');
        assert.ok('see-also' in data);
      });

    });

  });

  describe('loadAttrTypes()', () => {

    let tmpDir: string;

    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'almanac-rel-test-'));
    });

    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('loads toml file', () => {
      const filePath = path.join(tmpDir, 't.attr.toml');
      const content = 'hypernym = { sync = "hyponym" }\n';
      fs.writeFileSync(filePath, content);
      const data: AttrTypeData = loadAttrTypes(filePath);
      assert.strictEqual(data.hypernym.sync, 'hyponym');
    });

    it('returns empty for nonexistent file', () => {
      const data = loadAttrTypes('/nonexistent/t.attr.toml');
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

    it('attr value must match type name', () => {
      const result = resolve(typeOpts, 'some-file', undefined, undefined, { type: 'entry' });
      assert.strictEqual(result, NODE_TYPE_DEFAULT);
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

      it('detects placeholder prefix', () => {
        const placeholderOpts: DocOptsIndex = { journal: { prefix: ':date.' } };
        const [unfixed, affixed]: [string, string] = hasAffix(placeholderOpts, '2024-01-15.daily');
        assert.strictEqual(unfixed, 'daily');
        assert.strictEqual(affixed, '2024-01-15.daily');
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

      it('does not double-add placeholder prefix', () => {
        const result: string = addAffixes('2024-01-15.daily', ':date.', undefined);
        assert.strictEqual(result, '2024-01-15.daily');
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

      it('strips placeholder prefix', () => {
        const result: string = stripAffixes('2024-01-15.daily', ':date.', undefined);
        assert.strictEqual(result, 'daily');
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

      it('escapes all dots in pattern', () => {
        const rgx: RegExp = convertPlaceholderToRegex(':date.daily.', 'prefix');
        assert.ok(rgx.test('2024-01-15.daily.'));
        assert.ok(!rgx.test('2024-01-15xdailyx'));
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
