import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface DocTypesCase {
  content: string;
  ext: string;
  expected: almanac.DocTypeData;
}

interface AttrTypesCase {
  content: string;
  ext: string;
  expected: almanac.AttrTypeData;
}

interface MalformedCase {
  load: (ext: string, content: string) => unknown;
  content: string;
  ext: string;
  message: RegExp;
}

const DOC_TOML: string =
    '[entry]\n'
  + 'path  = "/entries/"\n'
  + 'icon  = "🏷"\n'
  + 'attrs = ["hypernym", "synonym"]\n'
  + '\n'
  + '[book]\n'
  + 'path   = "/books/"\n'
  + 'prefix = "bk."\n'
  + 'attrs  = ["title", "author"]\n';
const DOC_YAML: string =
    'entry:\n'
  + '  path: /entries/\n'
  + '  icon: "🏷"\n'
  + '  attrs: [hypernym, synonym]\n'
  + 'book:\n'
  + '  path: /books/\n'
  + '  prefix: bk.\n'
  + '  attrs: [title, author]\n';
const DOC_DATA: almanac.DocTypeData = {
  resAttr: false,
  types: {
    entry: { path: '/entries/', icon: '🏷', attrs: ['hypernym', 'synonym'] },
    book: { path: '/books/', prefix: 'bk.', attrs: ['title', 'author'] },
  },
};

const ATTR_TOML: string =
    'antonym  = { sync = "antonym" }\n'
  + 'hypernym = { sync = "hyponym", target = "entry", color = "#FF0000" }\n'
  + 'id       = { compute = "id", size = 21 }\n'
  + 'author   = {}\n';
const ATTR_YAML: string =
    'antonym: { sync: antonym }\n'
  + 'hypernym: { sync: hyponym, target: entry, color: "#FF0000" }\n'
  + 'id: { compute: id, size: 21 }\n'
  + 'author: {}\n';
const ATTR_DATA: almanac.AttrTypeData = {
  antonym: { sync: 'antonym' },
  hypernym: { sync: 'hyponym', target: 'entry', color: '#FF0000' },
  id: { compute: 'id', size: 21 },
  author: {},
};

describe('contract: a doctype manifest loads the same from toml and yaml', () => {

  const testDocTypes = (cse: DocTypesCase) => (): void => {
    const data: almanac.DocTypeData = almanac.loadDocTypesFromString(cse.ext, cse.content);
    assert.deepStrictEqual(data, cse.expected);
  };

  describe('happy path', () => {

    it('a toml manifest', testDocTypes({
      content: DOC_TOML,
      ext: '.toml',
      expected: DOC_DATA,
    }));

    it('a yaml manifest', testDocTypes({
      content: DOC_YAML,
      ext: '.yaml',
      expected: DOC_DATA,
    }));

    it('a yaml manifest with the yml extension', testDocTypes({
      content: DOC_YAML,
      ext: '.yml',
      expected: DOC_DATA,
    }));

    it('one doctype that sets attr turns on resolving by attr', testDocTypes({
      content: '[entry]\n'
             + 'prefix = "e."\n'
             + '\n'
             + '[tagged]\n'
             + 'attr = true\n',
      ext: '.toml',
      expected: {
        resAttr: true,
        types: { entry: { prefix: 'e.' }, tagged: { attr: true as unknown as string } },
      },
    }));

  });

  describe('edge', () => {

    it('empty toml is the empty manifest', testDocTypes({
      content: '',
      ext: '.toml',
      expected: { resAttr: false },
    }));

    it('empty yaml is the empty manifest', testDocTypes({
      content: '',
      ext: '.yaml',
      expected: { resAttr: false },
    }));

    it('text that is not a map is the empty manifest, reported once', testDocTypes({
      content: 'just text',
      ext: '.yaml',
      expected: {
        resAttr: false,
        warnings: [
          {
            rule: 'toplevel-map',
            message: 'the manifest is not a map of doctypes, so it holds none',
          },
        ],
      },
    }));

    it('a yaml list is the empty manifest, reported once', testDocTypes({
      content: '- entry\n'
             + '- book\n',
      ext: '.yaml',
      expected: {
        resAttr: false,
        warnings: [
          {
            rule: 'toplevel-map',
            message: 'the manifest is not a map of doctypes, so it holds none',
          },
        ],
      },
    }));

    it('a yaml list of maps is reported once, and no item becomes a doctype', testDocTypes({
      content: '- prefix: e.\n'
             + '- path: /books/\n',
      ext: '.yaml',
      expected: {
        resAttr: false,
        warnings: [
          {
            rule: 'toplevel-map',
            message: 'the manifest is not a map of doctypes, so it holds none',
          },
        ],
      },
    }));

    it('an unknown extension is the empty manifest', testDocTypes({
      content: DOC_TOML,
      ext: '.json',
      expected: { resAttr: false },
    }));

    it('a top level key that is not a table is dropped and reported', testDocTypes({
      content: 'version = 1\n'
             + '\n'
             + '[entry]\n'
             + 'prefix = "e."\n',
      ext: '.toml',
      expected: {
        resAttr: false,
        types: { entry: { prefix: 'e.' } },
        warnings: [
          {
            rule: 'toplevel-key',
            message: 'the manifest drops top level key "version", which belongs to no doctype',
          },
        ],
      },
    }));

    it('a top level date is dropped and reported, not taken as a doctype', testDocTypes({
      content: 'updated = 2026-01-01\n'
             + '\n'
             + '[entry]\n'
             + 'prefix = "e."\n',
      ext: '.toml',
      expected: {
        resAttr: false,
        types: { entry: { prefix: 'e.' } },
        warnings: [
          {
            rule: 'toplevel-key',
            message: 'the manifest drops top level key "updated", which belongs to no doctype',
          },
        ],
      },
    }));

    it('a lone emoji is dropped and reported, and fills no icon', testDocTypes({
      content: '[entry]\n'
             + 'emoji = "🏷"\n',
      ext: '.toml',
      expected: {
        resAttr: false,
        types: { entry: {} },
        warnings: [
          {
            rule: 'doctype-key',
            message: 'doctype "entry" drops key "emoji", which a doctype does not take',
          },
        ],
      },
    }));

    it('an emoji beside an icon is dropped and reported; the icon stays', testDocTypes({
      content: '[entry]\n'
             + 'emoji = "🏷"\n'
             + 'icon  = "📚"\n',
      ext: '.toml',
      expected: {
        resAttr: false,
        types: { entry: { icon: '📚' } },
        warnings: [
          {
            rule: 'doctype-key',
            message: 'doctype "entry" drops key "emoji", which a doctype does not take',
          },
        ],
      },
    }));

  });

});

describe('contract: a doctype keeps the keys a doctype takes and reports the rest', () => {

  const testDocKeys = (cse: DocTypesCase) => (): void => {
    const data: almanac.DocTypeData = almanac.loadDocTypesFromString(cse.ext, cse.content);
    assert.deepStrictEqual(data, cse.expected);
  };

  describe('happy path', () => {

    it('every key a doctype takes passes through as written, with no warnings', testDocKeys({
      content: '[entry]\n'
             + 'path     = "/entries/"\n'
             + 'attr     = true\n'
             + 'prefix   = "e."\n'
             + 'suffix   = "-e"\n'
             + 'stem     = ":zettel"\n'
             + 'color    = "#31AF31"\n'
             + 'template = "entry"\n'
             + 'icon     = "🏷"\n'
             + 'root     = "/"\n'
             + 'attrs    = ["hypernym", "synonym"]\n'
             + 'pin      = "i.entry"\n',
      ext: '.toml',
      expected: {
        resAttr: true,
        types: {
          entry: {
            path: '/entries/',
            attr: true as unknown as string,
            prefix: 'e.',
            suffix: '-e',
            stem: ':zettel',
            color: '#31AF31',
            template: 'entry',
            icon: '🏷',
            root: '/',
            attrs: ['hypernym', 'synonym'],
            pin: 'i.entry',
          },
        },
      },
    }));

  });

  describe('edge', () => {

    it('each key a doctype does not take is dropped and reported, doctype by doctype', testDocKeys({
      content: '[entry]\n'
             + 'prefix = "e."\n'
             + 'colour = "#31AF31"\n'
             + 'alias  = "word"\n'
             + '\n'
             + '[book]\n'
             + 'path = "/books/"\n'
             + 'sort = "title"\n',
      ext: '.toml',
      expected: {
        resAttr: false,
        types: { entry: { prefix: 'e.' }, book: { path: '/books/' } },
        warnings: [
          {
            rule: 'doctype-key',
            message: 'doctype "entry" drops key "colour", which a doctype does not take',
          },
          {
            rule: 'doctype-key',
            message: 'doctype "entry" drops key "alias", which a doctype does not take',
          },
          {
            rule: 'doctype-key',
            message: 'doctype "book" drops key "sort", which a doctype does not take',
          },
        ],
      },
    }));

    it('a key holding a nested table is dropped whole and reported once', testDocKeys({
      content: '[book]\n'
             + 'path = "/books/"\n'
             + '\n'
             + '[book.scifi]\n'
             + 'path = "/books/scifi/"\n'
             + 'icon = "🚀"\n',
      ext: '.toml',
      expected: {
        resAttr: false,
        types: { book: { path: '/books/' } },
        warnings: [
          {
            rule: 'doctype-key',
            message: 'doctype "book" drops key "scifi", which a doctype does not take',
          },
        ],
      },
    }));

    it('a yaml manifest drops and reports the same way', testDocKeys({
      content: 'entry:\n'
             + '  prefix: e.\n'
             + '  colour: "#31AF31"\n',
      ext: '.yaml',
      expected: {
        resAttr: false,
        types: { entry: { prefix: 'e.' } },
        warnings: [
          {
            rule: 'doctype-key',
            message: 'doctype "entry" drops key "colour", which a doctype does not take',
          },
        ],
      },
    }));

  });

  describe('error', () => {

    it('a misspelled key is reported, and the setting it meant does not apply', testDocKeys({
      content: '[entry]\n'
             + 'prefx = "e."\n',
      ext: '.toml',
      expected: {
        resAttr: false,
        types: { entry: {} },
        warnings: [
          {
            rule: 'doctype-key',
            message: 'doctype "entry" drops key "prefx", which a doctype does not take',
          },
        ],
      },
    }));

    it('a __proto__ key is dropped and reported like any other', testDocKeys({
      content: 'entry:\n'
             + '  __proto__:\n'
             + '    color: "#FF0000"\n'
             + '  prefix: e.\n',
      ext: '.yaml',
      expected: {
        resAttr: false,
        types: { entry: { prefix: 'e.' } },
        warnings: [
          {
            rule: 'doctype-key',
            message: 'doctype "entry" drops key "__proto__", which a doctype does not take',
          },
        ],
      },
    }));

  });

});

describe('contract: an attrtype manifest loads the same from toml and yaml', () => {

  const testAttrTypes = (cse: AttrTypesCase) => (): void => {
    const data: almanac.AttrTypeData = almanac.loadAttrTypesFromString(cse.ext, cse.content);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(data)), cse.expected);
  };

  describe('happy path', () => {

    it('a toml manifest', testAttrTypes({
      content: ATTR_TOML,
      ext: '.toml',
      expected: ATTR_DATA,
    }));

    it('a yaml manifest', testAttrTypes({
      content: ATTR_YAML,
      ext: '.yaml',
      expected: ATTR_DATA,
    }));

    it('a yaml manifest with the yml extension', testAttrTypes({
      content: ATTR_YAML,
      ext: '.yml',
      expected: ATTR_DATA,
    }));

  });

  describe('edge', () => {

    it('empty toml is the empty map', testAttrTypes({
      content: '',
      ext: '.toml',
      expected: {},
    }));

    it('empty yaml is the empty map', testAttrTypes({
      content: '',
      ext: '.yaml',
      expected: {},
    }));

    it('text that is not a map is the empty map', testAttrTypes({
      content: 'just text',
      ext: '.yaml',
      expected: {},
    }));

    it('a yaml list is the empty map', testAttrTypes({
      content: '- antonym\n'
             + '- author\n',
      ext: '.yaml',
      expected: {},
    }));

    it('an unknown extension is the empty map', testAttrTypes({
      content: ATTR_TOML,
      ext: '.json',
      expected: {},
    }));

  });

});

describe('contract: a malformed manifest throws the parser\'s own message', () => {

  const testMalformed = (cse: MalformedCase) => (): void => {
    assert.throws(() => cse.load(cse.ext, cse.content), cse.message);
  };

  describe('error', () => {

    it('a doctype manifest in toml', testMalformed({
      load: almanac.loadDocTypesFromString,
      content: '[entry\n',
      ext: '.toml',
      message: /Unexpected character, expected whitespace/,
    }));

    it('a doctype manifest in yaml', testMalformed({
      load: almanac.loadDocTypesFromString,
      content: 'entry: [unclosed',
      ext: '.yaml',
      message: /unexpected end of the stream/,
    }));

    it('an attrtype manifest in toml', testMalformed({
      load: almanac.loadAttrTypesFromString,
      content: '[entry\n',
      ext: '.toml',
      message: /Unexpected character, expected whitespace/,
    }));

    it('an attrtype manifest in yaml', testMalformed({
      load: almanac.loadAttrTypesFromString,
      content: 'entry: [unclosed',
      ext: '.yaml',
      message: /unexpected end of the stream/,
    }));

  });

});

describe('contract: the default manifests come raw and parsed', () => {

  describe('happy path', () => {

    it('the parsed doctypes are the raw text, loaded', () => {
      assert.deepStrictEqual(
        almanac.DEFAULT_DOCTYPES,
        almanac.loadDocTypesFromString('.toml', almanac.DEFAULT_DOC_TOML),
      );
    });

    it('the parsed attrtypes are the raw text, loaded', () => {
      assert.deepStrictEqual(
        almanac.DEFAULT_ATTRTYPES,
        almanac.loadAttrTypesFromString('.toml', almanac.DEFAULT_ATTR_TOML),
      );
    });

    it('the default doctypes set only keys a doctype takes: no warnings', () => {
      assert.strictEqual(almanac.DEFAULT_DOCTYPES.warnings, undefined);
    });

    it('the defaults agree with each other: no errors and no warnings', () => {
      assert.deepStrictEqual(
        almanac.check(almanac.DEFAULT_DOCTYPES, almanac.DEFAULT_ATTRTYPES),
        { errors: [], warnings: [] },
      );
    });

    it('a vault may name its doctype manifest in any of these ways, in this order', () => {
      assert.deepStrictEqual(almanac.CONST.FILES.DOCTYPE, [
        { name: 't.doc.toml', format: 'toml', ext: '.toml' },
        { name: 't.doc.yaml', format: 'yaml', ext: '.yaml' },
        { name: 't.doc.yml', format: 'yaml', ext: '.yml' },
      ]);
    });

    it('a vault may name its attrtype manifest in any of these ways, in this order', () => {
      assert.deepStrictEqual(almanac.CONST.FILES.ATTRTYPE, [
        { name: 't.attr.toml', format: 'toml', ext: '.toml' },
        { name: 't.attr.yaml', format: 'yaml', ext: '.yaml' },
        { name: 't.attr.yml', format: 'yaml', ext: '.yml' },
      ]);
    });

  });

});
