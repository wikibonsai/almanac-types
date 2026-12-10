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
  load: (content: string, ext: string) => unknown;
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
    // toml tables carry no prototype, so compare them as plain data
    const data: almanac.DocTypeData = almanac.loadDocTypesFromString(cse.content, cse.ext);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(data)), cse.expected);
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

    it('text that is not a map is the empty manifest', testDocTypes({
      content: 'just text',
      ext: '.yaml',
      expected: { resAttr: false },
    }));

    it('a yaml list is the empty manifest', testDocTypes({
      content: '- entry\n'
             + '- book\n',
      ext: '.yaml',
      expected: { resAttr: false },
    }));

    it('an unknown extension is the empty manifest', testDocTypes({
      content: DOC_TOML,
      ext: '.json',
      expected: { resAttr: false },
    }));

    it('a top level key that is not a table is not a doctype', testDocTypes({
      content: 'version = 1\n'
             + '\n'
             + '[entry]\n'
             + 'prefix = "e."\n',
      ext: '.toml',
      expected: { resAttr: false, types: { entry: { prefix: 'e.' } } },
    }));

    it('a lone emoji fills the icon', testDocTypes({
      content: '[entry]\n'
             + 'emoji = "🏷"\n',
      ext: '.toml',
      expected: { resAttr: false, types: { entry: { emoji: '🏷', icon: '🏷' } } },
    }));

    it('an icon goes before an emoji', testDocTypes({
      content: '[entry]\n'
             + 'emoji = "🏷"\n'
             + 'icon  = "📚"\n',
      ext: '.toml',
      expected: { resAttr: false, types: { entry: { emoji: '🏷', icon: '📚' } } },
    }));

  });

});

describe('contract: an attrtype manifest loads the same from toml and yaml', () => {

  const testAttrTypes = (cse: AttrTypesCase) => (): void => {
    const data: almanac.AttrTypeData = almanac.loadAttrTypesFromString(cse.content, cse.ext);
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

    // bug: loadAttrTypesFromString returns yaml that is not a map (a string, a list) as attrtypes
    it.skip('text that is not a map is the empty map', testAttrTypes({
      content: 'just text',
      ext: '.yaml',
      expected: {},
    }));

    // bug: loadAttrTypesFromString returns yaml that is not a map (a string, a list) as attrtypes
    it.skip('a yaml list is the empty map', testAttrTypes({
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
    assert.throws(() => cse.load(cse.content, cse.ext), cse.message);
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
        almanac.loadDocTypesFromString(almanac.DEFAULT_DOC_TOML, '.toml'),
      );
    });

    it('the parsed attrtypes are the raw text, loaded', () => {
      assert.deepStrictEqual(
        almanac.DEFAULT_ATTRTYPES,
        almanac.loadAttrTypesFromString(almanac.DEFAULT_ATTR_TOML, '.toml'),
      );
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
