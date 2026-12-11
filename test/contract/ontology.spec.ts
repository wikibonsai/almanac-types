import assert from 'node:assert/strict';

import type * as kernel from '@wikibonsai/kernel-contract';

import * as almanac from '../../src';

interface ResolveCase {
  typeOpts: almanac.DocOptsIndex;
  filename: string;
  uri?: string;
  /** the workspace folder; '/vault' when the case leaves it out */
  wsDir?: string;
  attrs?: Record<string, unknown>;
  attrKey?: string;
  idFormat?: almanac.IdFormat;
  expected: string;
}

interface ResolveErrorCase {
  typeOpts: almanac.DocOptsIndex;
  filename: string;
  idFormat?: almanac.IdFormat;
  message: string;
}

interface ProjectCase {
  parents: Record<string, string>;
  typeOpts: almanac.DocOptsIndex;
  expected: Record<string, string[]>;
}

interface ActualAttrsCase {
  typeOpts: almanac.DocOptsIndex;
  name: string;
  opts?: almanac.ActualAttrsOpts;
  expected: string[];
}

interface CreatableCase {
  state: kernel.Of<typeof kernel.TERM.CONCEPT.NODE.STATE>;
  doctype?: almanac.DocOpts;
  expected: boolean;
}

interface EffectiveAttrsCase {
  parents: Record<string, string>;
  typeOpts: almanac.DocOptsIndex;
  expected: Record<string, string[]>;
}

interface MotifCase {
  node: {
    state: kernel.Of<typeof kernel.TERM.CONCEPT.NODE.STATE>;
    kind?: kernel.Of<typeof kernel.TERM.CONCEPT.NODE.KIND>;
    type?: string;
  };
  /** the doctypes; TYPES when the case leaves them out */
  docTypeOpts?: almanac.DocOptsIndex;
  expected: MotifFacts;
}

interface RefMotifCase {
  reftype: string;
  /** the attrtypes; a colored author and an uncolored cites when the case leaves them out */
  attrTypeOpts?: almanac.AttrTypeData;
  expected: MotifFacts;
}

interface MotifFacts {
  classes: string[];
  color: string | undefined;
  icon: almanac.Icon | undefined;
  muted: boolean;
}

/* eslint-disable @stylistic/max-len */
const TYPES: almanac.DocOptsIndex = {
  doc:   { color: '#31AF31', attrs: ['title', 'id'] },
  index: { prefix: 'i.', attrs: [] },
  book:  { prefix: 'bk.', path: '/books/', icon: '📚', color: '#4477CC', attrs: ['title', 'author'] },
  scifi: { path: '/books/scifi/', attrs: ['!author', 'topics'] },
  daily: { prefix: ':date.', path: '/daily/' },
  mood:  { attr: 'type', path: '/moods/', attrs: 'feeling' },
};
/* eslint-enable @stylistic/max-len */

describe('contract: a filename resolves to one doctype', () => {

  const testResolve = (cse: ResolveCase) => (): void => {
    assert.strictEqual(
      almanac.resolve(cse.typeOpts, cse.filename, {
        uri: cse.uri,
        wsDir: ('wsDir' in cse) ? cse.wsDir : '/vault',
        attrs: cse.attrs,
        attrKey: cse.attrKey,
        idFormat: cse.idFormat,
      }),
      cse.expected,
    );
  };

  const testResolveError = (cse: ResolveErrorCase) => (): void => {
    assert.throws(
      () => almanac.resolve(cse.typeOpts, cse.filename, { idFormat: cse.idFormat }),
      { message: cse.message },
    );
  };

  describe('happy path', () => {

    it('by prefix', testResolve({
      typeOpts: TYPES,
      filename: 'bk.dune',
      expected: 'book',
    }));

    it('by placeholder prefix', testResolve({
      typeOpts: TYPES,
      filename: '2024-01-15.log',
      expected: 'daily',
    }));

    it('by an id placeholder prefix in the id row\'s format', testResolve({
      typeOpts: { note: { prefix: ':id-' } },
      filename: 'cab-dune',
      idFormat: { alphabet: 'abc', size: 3 },
      expected: 'note',
    }));

    it('by attr', testResolve({
      typeOpts: TYPES,
      filename: 'glad',
      attrs: { type: 'mood' },
      expected: 'mood',
    }));

    it('by attr, under another key', testResolve({
      typeOpts: TYPES,
      filename: 'glad',
      attrs: { kind: 'mood' },
      attrKey: 'kind',
      expected: 'mood',
    }));

    it('by path', testResolve({
      typeOpts: TYPES,
      filename: 'dune',
      uri: '/vault/books/dune.md',
      expected: 'book',
    }));

    it('prefix goes before path', testResolve({
      typeOpts: TYPES,
      filename: 'bk.dune',
      uri: '/vault/daily/bk.dune.md',
      expected: 'book',
    }));

    it('attr goes before path', testResolve({
      typeOpts: TYPES,
      filename: 'dune',
      uri: '/vault/books/dune.md',
      attrs: { type: 'mood' },
      expected: 'mood',
    }));

  });

  describe('edge', () => {

    it('the deepest of two matching paths wins', testResolve({
      typeOpts: TYPES,
      filename: 'dune',
      uri: '/vault/books/scifi/dune.md',
      expected: 'scifi',
    }));

    it('an attr naming a doctype that does not set attr is ignored', testResolve({
      typeOpts: TYPES,
      filename: 'dune',
      attrs: { type: 'book' },
      expected: 'doc',
    }));

    it('no match is the default doctype', testResolve({
      typeOpts: TYPES,
      filename: 'dune',
      uri: '/vault/dune.md',
      attrs: {},
      expected: 'doc',
    }));

    it('no doctypes is the default doctype', testResolve({
      typeOpts: {},
      filename: 'bk.dune',
      expected: 'doc',
    }));

    it('a workspace folder with a trailing slash still matches the path', testResolve({
      typeOpts: TYPES,
      filename: 'dune',
      uri: '/vault/books/dune.md',
      wsDir: '/vault/',
      expected: 'book',
    }));

    it('without a workspace folder, the path is not read', testResolve({
      typeOpts: TYPES,
      filename: 'dune',
      uri: '/vault/books/dune.md',
      wsDir: undefined,
      expected: 'doc',
    }));

    it('a prefix with regex characters resolves by its own text', testResolve({
      typeOpts: { cpp: { prefix: 'c++.' } },
      filename: 'c++.notes',
      expected: 'cpp',
    }));

    it('a prefix with a parenthesis pair does not match as a group', testResolve({
      typeOpts: { todo: { prefix: '(x) ' } },
      filename: 'x note',
      expected: 'doc',
    }));

    it(
      'an id placeholder prefix does not match a default format id when the id row sets another size',
      testResolve({
        typeOpts: { note: { prefix: ':id-' } },
        filename: 'aBcDeFgHiJkLmNoPqRsT1-dune',
        idFormat: { alphabet: 'abc', size: 3 },
        expected: 'doc',
      }),
    );

    it('with no id row settings an id placeholder prefix matches the default format', testResolve({
      typeOpts: { note: { prefix: ':id-' } },
      filename: 'aBcDeFgHiJkLmNoPqRsT1-dune',
      expected: 'note',
    }));

  });

  describe('error', () => {

    it('an id row with an invalid size throws naming the setting and its value', testResolveError({
      typeOpts: { note: { prefix: ':id-' } },
      filename: 'dune',
      idFormat: { size: 0 },
      message: 'resolveIdFormat: id size 0 must be an integer above 0',
    }));

    it(
      'a doctype prefix holding an invalid filename character throws before any prefix is matched',
      testResolveError({
        typeOpts: { note: { prefix: '[' } },
        filename: 'dune',
        message: 'resolve: doctype "note": its prefix "[" contains "[",'
               + ' an invalid filename character',
      }),
    );

    it(
      'a doctype suffix holding an invalid filename character throws, though no suffix is matched',
      testResolveError({
        typeOpts: { note: { suffix: ']' } },
        filename: 'dune',
        message: 'resolve: doctype "note": its suffix "]" contains "]",'
               + ' an invalid filename character',
      }),
    );

  });

});

describe('contract: a doctype inherits attrs along the tree', () => {

  // every doctype's attrs, through the tree's own chains
  const testEffectiveAttrs = (cse: EffectiveAttrsCase) => (): void => {
    const chains: Record<string, string[]> = almanac.project(cse.parents, cse.typeOpts);
    const actual: Record<string, string[]> = {};
    for (const name of Object.keys(cse.typeOpts)) {
      actual[name] = almanac.actualAttrs(cse.typeOpts, name, { chain: chains[name] });
    }
    assert.deepStrictEqual(actual, cse.expected);
  };

  describe('happy path', () => {

    it(
      'the root first, then each ancestor, then its own, with exclusions gone',
      testEffectiveAttrs({
        parents: {
          'i.garden': '',
          'i.book': 'i.garden',
          'i.genre': 'i.book',
          'i.scifi': 'i.genre',
        },
        typeOpts: TYPES,
        expected: {
          doc: ['title', 'id'],
          index: ['title', 'id'],
          book: ['title', 'id', 'author'],
          scifi: ['title', 'id', 'topics'],
          daily: ['title', 'id'],
          mood: ['title', 'id', 'feeling'],
        },
      }),
    );

    it('the furthest ancestor comes before the nearer one', testEffectiveAttrs({
      parents: { 'i.work': '', 'i.book': 'i.work', 'i.novel': 'i.book' },
      typeOpts: { work: { attrs: ['a'] }, book: { attrs: ['b'] }, novel: { attrs: ['c'] } },
      expected: { work: ['a'], book: ['a', 'b'], novel: ['a', 'b', 'c'] },
    }));

  });

  describe('edge', () => {

    it('with no tree, each doctype inherits the root alone', testEffectiveAttrs({
      parents: {},
      typeOpts: TYPES,
      expected: {
        doc: ['title', 'id'],
        index: ['title', 'id'],
        book: ['title', 'id', 'author'],
        scifi: ['title', 'id', 'topics'],
        daily: ['title', 'id'],
        mood: ['title', 'id', 'feeling'],
      },
    }));

    it('a tree that loops ends instead of hanging', testEffectiveAttrs({
      parents: { 'i.a': 'i.b', 'i.b': 'i.a' },
      typeOpts: { a: { attrs: ['x'] }, b: { attrs: ['y'] } },
      expected: { a: ['y', 'x'], b: ['x', 'y'] },
    }));

    it('no doctypes have no attrs', testEffectiveAttrs({
      parents: { 'i.garden': '' },
      typeOpts: {},
      expected: {},
    }));

  });

});

describe('contract: a doctype\'s chain comes from the tree', () => {

  const testProject = (cse: ProjectCase) => (): void => {
    assert.deepStrictEqual(almanac.project(cse.parents, cse.typeOpts), cse.expected);
  };

  describe('happy path', () => {

    it('each doctype\'s index node walks up to the root, doctypes only', testProject({
      parents: { 'i.garden': '', 'i.book': 'i.garden', 'shelf': 'i.book', 'i.novel': 'shelf' },
      typeOpts: { book: {}, novel: {} },
      expected: { book: ['book'], novel: ['book', 'novel'] },
    }));

    it('a pin names the doctype\'s node', testProject({
      parents: { 'root': '', 'books': 'root', 'scifi-node': 'books' },
      typeOpts: { book: { pin: 'books' }, scifi: { pin: 'scifi-node' } },
      expected: { book: ['book'], scifi: ['book', 'scifi'] },
    }));

  });

  describe('edge', () => {

    it('with no index node, the bare doctype name is its node', testProject({
      parents: { 'garden': '', 'book': 'garden', 'novel': 'book' },
      typeOpts: { book: {}, novel: {} },
      expected: { book: ['book'], novel: ['book', 'novel'] },
    }));

    it('the index doctype\'s prefix marks the index nodes', testProject({
      parents: { 'idx-book': '', 'idx-novel': 'idx-book' },
      typeOpts: { index: { prefix: 'idx-' }, book: {}, novel: {} },
      expected: { index: ['index'], book: ['book'], novel: ['book', 'novel'] },
    }));

    it('a parent the map does not hold ends the walk', testProject({
      parents: { 'i.book': 'i.ghost' },
      typeOpts: { book: {} },
      expected: { book: ['book'] },
    }));

  });

});

describe('contract: a doctype\'s attrs fold down its chain', () => {

  const testActualAttrs = (cse: ActualAttrsCase) => (): void => {
    assert.deepStrictEqual(almanac.actualAttrs(cse.typeOpts, cse.name, cse.opts), cse.expected);
  };

  describe('happy path', () => {

    it('with no chain, the root\'s attrs then the doctype\'s, each once', testActualAttrs({
      typeOpts: { doc: { attrs: ['title'] }, book: { attrs: ['author', 'title'] } },
      name: 'book',
      expected: ['title', 'author'],
    }));

    it('a chain without the root gains the root first', testActualAttrs({
      typeOpts: { doc: { attrs: ['title'] }, a: { attrs: ['x'] }, b: { attrs: ['y'] } },
      name: 'b',
      opts: { chain: ['a', 'b'] },
      expected: ['title', 'x', 'y'],
    }));

  });

  describe('edge', () => {

    it('a root of the caller\'s own', testActualAttrs({
      typeOpts: { base: { attrs: ['x'] }, book: { attrs: ['y'] } },
      name: 'book',
      opts: { root: 'base' },
      expected: ['x', 'y'],
    }));

    it('the root itself has only its own attrs', testActualAttrs({
      typeOpts: { doc: { attrs: ['title'] } },
      name: 'doc',
      expected: ['title'],
    }));

    it('an empty chain is the root and the doctype', testActualAttrs({
      typeOpts: { doc: { attrs: ['title'] }, b: { attrs: ['y'] } },
      name: 'b',
      opts: { chain: [] },
      expected: ['title', 'y'],
    }));

    it('a bare string is one attr', testActualAttrs({
      typeOpts: { doc: { attrs: 'title' }, mood: { attrs: 'feeling' } },
      name: 'mood',
      expected: ['title', 'feeling'],
    }));

    it('an exclusion drops an attr the root gives', testActualAttrs({
      typeOpts: { doc: { attrs: ['title', 'id'] }, draft: { attrs: ['!id'] } },
      name: 'draft',
      expected: ['title'],
    }));

    it('an unknown doctype has the root\'s attrs', testActualAttrs({
      typeOpts: { doc: { attrs: ['title'] } },
      name: 'nope',
      expected: ['title'],
    }));

  });

});

describe('contract: a node looks the same wherever it is drawn', () => {

  const factsOf = (motif: almanac.Motif): MotifFacts => ({
    classes: motif.classes,
    color: motif.color,
    icon: motif.icon,
    muted: motif.muted,
  });

  const testMotif = (cse: MotifCase) => (): void => {
    const motif: almanac.Motif = almanac.resolveMotif(cse.node, cse.docTypeOpts ?? TYPES);
    assert.deepStrictEqual(factsOf(motif), cse.expected);
  };

  const testRefMotif = (cse: RefMotifCase) => (): void => {
    const attrTypes: almanac.AttrTypeData = cse.attrTypeOpts
                                         ?? { author: { color: '#7A55CC' }, cites: {} };
    assert.deepStrictEqual(factsOf(almanac.resolveRefMotif(cse.reftype, attrTypes)), cse.expected);
  };

  describe('happy path', () => {

    it('a live doc carries its doctype\'s color and icon', testMotif({
      node: { state: 'live', kind: 'doc', type: 'book' },
      expected: {
        classes: ['wb-type--doc', 'wb-type--book'],
        color: '#4477CC',
        icon: { emoji: '📚' },
        muted: false,
      },
    }));

    it('state goes before kind and type', testMotif({
      node: { state: 'zombie', kind: 'media', type: 'book' },
      expected: { classes: ['wb-state--zombie'], color: undefined, icon: undefined, muted: true },
    }));

    it('kind goes before type', testMotif({
      node: { state: 'live', kind: 'media', type: 'book' },
      expected: { classes: ['wb-kind--media'], color: undefined, icon: undefined, muted: false },
    }));

    it('a reftype carries its color and never an icon', testRefMotif({
      reftype: 'author',
      expected: {
        classes: ['wb-reftype--author'],
        color: '#7A55CC',
        icon: undefined,
        muted: false,
      },
    }));

  });

  describe('edge', () => {

    it('a node with no type looks like the default doctype', testMotif({
      node: { state: 'live' },
      expected: { classes: ['wb-type--doc'], color: '#31AF31', icon: undefined, muted: false },
    }));

    it('a void node is drawn by its type', testMotif({
      node: { state: 'void', type: 'book' },
      expected: {
        classes: ['wb-type--doc', 'wb-type--book'],
        color: '#4477CC',
        icon: { emoji: '📚' },
        muted: false,
      },
    }));

    it('with no doctypes, a typed node has its classes and no color or icon', testMotif({
      node: { state: 'live', type: 'book' },
      docTypeOpts: {},
      expected: {
        classes: ['wb-type--doc', 'wb-type--book'],
        color: undefined,
        icon: undefined,
        muted: false,
      },
    }));

    it('a reftype without a color has only its class', testRefMotif({
      reftype: 'cites',
      expected: { classes: ['wb-reftype--cites'], color: undefined, icon: undefined, muted: false },
    }));

    it('an unknown reftype has only its class', testRefMotif({
      reftype: 'nope',
      expected: { classes: ['wb-reftype--nope'], color: undefined, icon: undefined, muted: false },
    }));

    it('with no attrtypes, a reftype has only its class', testRefMotif({
      reftype: 'author',
      attrTypeOpts: {},
      expected: {
        classes: ['wb-reftype--author'],
        color: undefined,
        icon: undefined,
        muted: false,
      },
    }));

  });

});

describe('contract: a wikiref target is creatable when no doc backs it', () => {

  const testCreatable = (cse: CreatableCase) => (): void => {
    assert.strictEqual(almanac.isCreatable(cse.state, cse.doctype), cse.expected);
  };

  describe('happy path', () => {

    it('a zombie is creatable', testCreatable({
      state: 'zombie',
      expected: true,
    }));

    it('a void is creatable', testCreatable({
      state: 'void',
      expected: true,
    }));

    it('a live target is not creatable', testCreatable({
      state: 'live',
      expected: false,
    }));

  });

  describe('edge', () => {

    it('the doctype plays no part', testCreatable({
      state: 'live',
      doctype: { prefix: 'bk.' },
      expected: false,
    }));

  });

});
