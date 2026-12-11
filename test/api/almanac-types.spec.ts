import assert from 'node:assert/strict';

import {
  loadDocTypesFromString,
  loadAttrTypesFromString,
  CONST,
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

import { DEFAULT_DOCTYPES, DEFAULT_ATTRTYPES } from '../../src/index';

import type {
  CheckMessage,
  DocOpts,
  DocOptsIndex,
  DocTypeData,
  AttrTypeData,
  PlaceholderData,
} from '../../src/index';


interface IconCase {
  content: string;
  expected: string | undefined;
  warnings?: CheckMessage[];
}

interface ResolveCase {
  typeOpts: DocOptsIndex;
  filename: string;
  uri?: string;
  wsDir?: string;
  attrs?: Record<string, unknown>;
  expected: string;
}

interface HasAffixCase {
  typeOpts: DocOptsIndex;
  filename: string;
  /** [unfixed, affixed] */
  expected: [string, string];
}

interface AffixCase {
  filename: string;
  prefix?: string;
  suffix?: string;
  expected: string;
}

interface RegexCase {
  str: string;
  kind: 'prefix' | 'suffix';
  matches: string[];
  rejects: string[];
}

interface FillCase {
  str: string;
  data: PlaceholderData;
  expected: string;
}


describe('almanac-types', () => {

  describe('defaults', () => {

    it('CONST.DEFAULT.PATH.DOCTYPE', () => {
      assert.strictEqual(CONST.DEFAULT.PATH.DOCTYPE, './t.doc.toml');
    });

    // Doc kind/status defaults (default/template/media/zombie, orphan/isolate)
    // live in trug's [doc] config section; see trug/test/load.spec.ts

    it('DEFAULT_DOCTYPES loaded from t.doc.toml', () => {
      // nested types
      assert.ok(DEFAULT_DOCTYPES.types);
      // the root doctype is named `doc` (renamed from `default`, 2026-08-11)
      const dflt: DocOpts = DEFAULT_DOCTYPES.types!.doc;
      assert.ok(dflt);
      assert.strictEqual(dflt.path, '/');
      assert.strictEqual(dflt.color, '#31AF31');
      assert.deepStrictEqual(dflt.attrs, ['title', 'id', 'ctime', 'mtime', 'vtime']);
      const book: DocOpts = DEFAULT_DOCTYPES.types!.book;
      assert.ok(book);
      assert.strictEqual(book.prefix, 'bk.');
      assert.ok(book.attrs!.includes('author'));
      assert.strictEqual(DEFAULT_DOCTYPES.resAttr, false);
    });

    it('CONST.DEFAULT.PATH.ATTRTYPE', () => {
      assert.strictEqual(CONST.DEFAULT.PATH.ATTRTYPE, './t.attr.toml');
    });

    it('DEFAULT_ATTRTYPES', () => {
      const attrs: AttrTypeData = DEFAULT_ATTRTYPES;   // a map: attr name -> type
      const names: string[] = Object.keys(attrs);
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
      // folded-in overrides
      assert.strictEqual(attrs.hypernym.target, 'entry');
      // color is an EMPTY documented column in the chart (no value shipped)
      assert.strictEqual(attrs.hypernym.color, undefined);
    });

  });

  describe('resAttr', () => {

    it('sets resAttr via loadDocTypesFromString', () => {
      const content: string = '[entry]\n'
                    + 'prefix = "e."\n'
                    + '\n'
                    + '[tagged]\n'
                    + 'attr = "type"\n';
      const data: DocTypeData = loadDocTypesFromString('.toml', content);
      assert.strictEqual(data.resAttr, true);
    });

  });

  describe('loadDocTypesFromString()', () => {

    describe('toml', () => {

      const testIcon = (cse: IconCase) => (): void => {
        const data: DocTypeData = loadDocTypesFromString('.toml', cse.content);
        assert.strictEqual(data.types!.entry?.icon, cse.expected);
        assert.deepStrictEqual(data.warnings, cse.warnings);
      };

      it('parses type definitions', () => {
        const content: string = '[entry]\n'
                      + 'prefix = "e."\n'
                      + 'color = "#FF0000"\n'
                      + '\n'
                      + '[journal]\n'
                      + 'prefix = ":date."\n'
                      + 'path = "/journal"\n';
        const data: DocTypeData = loadDocTypesFromString('.toml', content);
        assert.ok(data.types);
        assert.strictEqual(data.types!.entry?.prefix, 'e.');
        assert.strictEqual(data.types!.entry?.color, '#FF0000');
        assert.strictEqual(data.types!.journal?.prefix, ':date.');
        assert.strictEqual(data.types!.journal?.path, '/journal');
        assert.strictEqual(data.resAttr, false);
      });

      it('sets resAttr when any doctype sets attr', () => {
        const content: string = '[entry]\n'
                      + 'prefix = "e."\n'
                      + 'attr = true\n';
        const data: DocTypeData = loadDocTypesFromString('.toml', content);
        assert.strictEqual(data.resAttr, true);
      });

      it('does not set resAttr for a nested doctype table\'s attr, and reports the table', () => {
        const content: string = '[book]\n'
                      + 'path = "/books/"\n'
                      + '\n'
                      + '[book.scifi]\n'
                      + 'path = "/books/scifi"\n'
                      + 'attr = true\n';
        const data: DocTypeData = loadDocTypesFromString('.toml', content);
        assert.strictEqual(data.resAttr, false);
        assert.deepStrictEqual(data.warnings, [
          {
            rule: 'doctype-key',
            message: 'doctype "book" drops key "scifi", which a doctype does not take',
          },
        ]);
      });

      it('parses the icon field', testIcon({
        content: '[entry]\n'
               + 'icon = "🏷"\n',
        expected: '🏷',
      }));

      it('drops and reports an "emoji" key, which fills no icon', testIcon({
        content: '[entry]\n'
               + 'emoji = "🏷"\n',
        expected: undefined,
        warnings: [
          {
            rule: 'doctype-key',
            message: 'doctype "entry" drops key "emoji", which a doctype does not take',
          },
        ],
      }));

      it('keeps "icon" and drops and reports an "emoji" key beside it', testIcon({
        content: '[entry]\n'
               + 'icon = "🌱"\n'
               + 'emoji = "🏷"\n',
        expected: '🌱',
        warnings: [
          {
            rule: 'doctype-key',
            message: 'doctype "entry" drops key "emoji", which a doctype does not take',
          },
        ],
      }));

    });

    describe('yaml', () => {

      it('parses type definitions', () => {
        const content: string = 'entry:\n'
                      + '  prefix: "e."\n'
                      + '  color: "#FF0000"\n'
                      + 'journal:\n'
                      + '  prefix: ":date."\n'
                      + '  path: "/journal"\n';
        const data: DocTypeData = loadDocTypesFromString('.yaml', content);
        assert.ok(data.types);
        assert.strictEqual(data.types!.entry?.prefix, 'e.');
        assert.strictEqual(data.types!.journal?.path, '/journal');
      });

    });

  });

  describe('loadAttrTypesFromString()', () => {

    describe('toml', () => {

      it('parses the attr map (name = key)', () => {
        const content: string = 'hypernym = { sync = "hyponym" }\n'
                      + 'author = {}\n'
                      + 'id = { compute = "id" }\n';
        const data: AttrTypeData = loadAttrTypesFromString('.toml', content);
        assert.strictEqual(Object.keys(data).length, 3);
        assert.strictEqual(data.hypernym.sync, 'hyponym');
        assert.ok('author' in data);
        assert.strictEqual(data.id.compute, 'id');
      });

      it('parses the compute function-name binding', () => {
        const content: string = 'ctime = { compute = "created" }\n';
        const data: AttrTypeData = loadAttrTypesFromString('.toml', content);
        assert.strictEqual(data.ctime.compute, 'created');
      });

      it('parses folded-in overrides (target / color / directional)', () => {
        const content: string =
          'hypernym = { target = "entry", color = "#FF0000", directional = true }\n';
        const data: AttrTypeData = loadAttrTypesFromString('.toml', content);
        assert.strictEqual(data.hypernym.target, 'entry');
        assert.strictEqual(data.hypernym.color, '#FF0000');
        assert.strictEqual(data.hypernym.directional, true);
      });

    });

    describe('yaml', () => {

      it('parses the attr map (name = key)', () => {
        const content: string = 'hypernym:\n'
                      + '  sync: hyponym\n'
                      + 'see-also: {}\n';
        const data: AttrTypeData = loadAttrTypesFromString('.yaml', content);
        assert.strictEqual(Object.keys(data).length, 2);
        assert.strictEqual(data.hypernym.sync, 'hyponym');
        assert.ok('see-also' in data);
      });

    });

  });

  describe('resolve()', () => {

    const testResolve = (cse: ResolveCase) => (): void => {
      const result: string = resolve(cse.typeOpts, cse.filename, {
        uri: cse.uri,
        wsDir: cse.wsDir,
        attrs: cse.attrs,
      });
      assert.strictEqual(result, cse.expected);
    };

    const typeOpts: DocOptsIndex = {
      entry: { prefix: 'e.' },
      journal: { prefix: ':date.' },
      note: { path: '/notes' },
      tagged: { attr: 'type' },
    };

    it('resolves by prefix (highest precedence)', testResolve({
      typeOpts,
      filename: 'e.my-entry',
      expected: 'entry',
    }));

    it('resolves by attr (second precedence)', testResolve({
      typeOpts,
      filename: 'some-file',
      attrs: { type: 'tagged' },
      expected: 'tagged',
    }));

    it('resolves by path (lowest precedence)', testResolve({
      typeOpts,
      filename: 'my-note',
      uri: '/ws/notes/my-note',
      wsDir: '/ws',
      expected: 'note',
    }));

    it('returns default when no match', testResolve({
      typeOpts,
      filename: 'random-file',
      expected: CONST.DEFAULT.NODETYPE,
    }));

    it('returns default for empty typeOpts', testResolve({
      typeOpts: {},
      filename: 'anything',
      expected: CONST.DEFAULT.NODETYPE,
    }));

    it('prefix takes precedence over attr', testResolve({
      typeOpts,
      filename: 'e.my-entry',
      attrs: { type: 'tagged' },
      expected: 'entry',
    }));

    it('attr value must match type name', testResolve({
      typeOpts,
      filename: 'some-file',
      attrs: { type: 'entry' },
      expected: CONST.DEFAULT.NODETYPE,
    }));

    it('resolves placeholder prefix', testResolve({
      typeOpts,
      filename: '2024-01-15.daily',
      expected: 'journal',
    }));

  });

  describe('affix utilities', () => {

    const typeOpts: DocOptsIndex = {
      entry: { prefix: 'e.' },
      review: { suffix: '.rev' },
    };

    describe('prefixes()', () => {

      it('returns all prefixes', () => {
        const result: string[] = prefixes(typeOpts);
        assert.deepStrictEqual(result, ['e.']);
      });

    });

    describe('suffixes()', () => {

      it('returns all suffixes', () => {
        const result: string[] = suffixes(typeOpts);
        assert.deepStrictEqual(result, ['.rev']);
      });

    });

    describe('hasAffix()', () => {

      const testHasAffix = (cse: HasAffixCase) => (): void => {
        const [unfixed, affixed]: [string, string] = hasAffix(cse.typeOpts, cse.filename);
        assert.strictEqual(unfixed, cse.expected[0]);
        assert.strictEqual(affixed, cse.expected[1]);
      };

      it('detects prefix', testHasAffix({
        typeOpts,
        filename: 'e.my-entry',
        expected: ['my-entry', 'e.my-entry'],
      }));

      it('detects suffix', testHasAffix({
        typeOpts,
        filename: 'my-doc.rev',
        expected: ['my-doc', 'my-doc.rev'],
      }));

      it('returns same for no affix', testHasAffix({
        typeOpts,
        filename: 'plain-file',
        expected: ['plain-file', 'plain-file'],
      }));

      it('detects placeholder prefix', testHasAffix({
        typeOpts: { journal: { prefix: ':date.' } },
        filename: '2024-01-15.daily',
        expected: ['daily', '2024-01-15.daily'],
      }));

    });

    describe('addAffixes()', () => {

      const testAddAffixes = (cse: AffixCase) => (): void => {
        assert.strictEqual(addAffixes(cse.filename, cse.prefix, cse.suffix), cse.expected);
      };

      it('adds prefix', testAddAffixes({
        filename: 'my-entry',
        prefix: 'e.',
        expected: 'e.my-entry',
      }));

      it('adds suffix', testAddAffixes({
        filename: 'my-doc',
        suffix: '.rev',
        expected: 'my-doc.rev',
      }));

      it('adds both', testAddAffixes({
        filename: 'doc',
        prefix: 'pre-',
        suffix: '-suf',
        expected: 'pre-doc-suf',
      }));

      it('does not double-add prefix', testAddAffixes({
        filename: 'e.my-entry',
        prefix: 'e.',
        expected: 'e.my-entry',
      }));

      it('does not double-add suffix', testAddAffixes({
        filename: 'my-doc.rev',
        suffix: '.rev',
        expected: 'my-doc.rev',
      }));

      it('does not double-add placeholder prefix', testAddAffixes({
        filename: '2024-01-15.daily',
        prefix: ':date.',
        expected: '2024-01-15.daily',
      }));

    });

    describe('stripAffixes()', () => {

      const testStripAffixes = (cse: AffixCase) => (): void => {
        assert.strictEqual(stripAffixes(cse.filename, cse.prefix, cse.suffix), cse.expected);
      };

      it('strips prefix', testStripAffixes({
        filename: 'e.my-entry',
        prefix: 'e.',
        expected: 'my-entry',
      }));

      it('strips suffix', testStripAffixes({
        filename: 'my-doc.rev',
        suffix: '.rev',
        expected: 'my-doc',
      }));

      it('strips placeholder prefix', testStripAffixes({
        filename: '2024-01-15.daily',
        prefix: ':date.',
        expected: 'daily',
      }));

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

      const testRegex = (cse: RegexCase) => (): void => {
        const rgx: RegExp = convertPlaceholderToRegex(cse.str, cse.kind);
        for (const text of cse.matches) { assert.ok(rgx.test(text)); }
        for (const text of cse.rejects) { assert.ok(!rgx.test(text)); }
      };

      it('converts :date placeholder for prefix', testRegex({
        str: ':date.',
        kind: 'prefix',
        matches: ['2024-01-15.'],
        rejects: ['not-a-date.'],
      }));

      it('converts :year placeholder for suffix', testRegex({
        str: '.:year',
        kind: 'suffix',
        matches: ['.2024'],
        rejects: [],
      }));

      it('converts :id placeholder to the default id format when no id format is given', testRegex({
        str: ':id-',
        kind: 'prefix',
        matches: ['aBcDeFgHiJkLmNoPqRsT1-'],
        rejects: ['abc123-'],
      }));

      it('escapes all dots in pattern', testRegex({
        str: ':date.daily.',
        kind: 'prefix',
        matches: ['2024-01-15.daily.'],
        rejects: ['2024-01-15xdailyx'],
      }));

    });

    describe('fillPlaceholderData()', () => {

      const testFill = (cse: FillCase) => (): void => {
        assert.strictEqual(fillPlaceholderData(cse.str, cse.data), cse.expected);
      };

      it('fills :id', testFill({
        str: ':id.test',
        data: { id: 'abc123' },
        expected: 'abc123.test',
      }));

      it('fills :date', testFill({
        str: ':date.daily',
        data: { date: new Date(2024, 0, 15) }, // Jan 15 2024
        expected: '2024-01-15.daily',
      }));

      it('fills :year, :month, :day', testFill({
        str: ':year-:month-:day',
        data: { date: new Date(2024, 2, 5) }, // Mar 5 2024
        expected: '2024-03-05',
      }));

      it('fills :hour, :minute', testFill({
        str: ':hour::minute',
        data: { date: new Date(2024, 0, 1, 9, 5) },
        expected: '09:05',
      }));

      it('uses current date when no date provided', () => {
        const result: string = fillPlaceholderData(':year');
        const year: string = new Date().getFullYear().toString();
        assert.strictEqual(result, year);
      });

    });

  });

});
