import assert from 'node:assert/strict';

import type * as kernel from '@wikibonsai/kernel-contract';

import * as almanac from '../../src';

interface ResolveCase {
  typeOpts: almanac.DocOptsIndex;
  filename: string;
  uri?: string;
  attrs?: Record<string, unknown>;
  attrKey?: string;
  expected: string;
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
  expected: MotifFacts;
}

interface RefMotifCase {
  reftype: string;
  expected: MotifFacts;
}

interface MotifFacts {
  classes: string[];
  color: string | undefined;
  icon: almanac.Icon | undefined;
  muted: boolean;
}

const TYPES: almanac.DocOptsIndex = {
  doc:   { color: '#31AF31', attrs: ['title', 'id'] },
  index: { prefix: 'i.', attrs: [] },
  book:  { prefix: 'bk.', path: '/books/', icon: '📚', color: '#4477CC', attrs: ['title', 'author'] },
  scifi: { path: '/books/scifi/', attrs: ['!author', 'topics'] },
  daily: { prefix: ':date.', path: '/daily/' },
  mood:  { attr: 'type', path: '/moods/', attrs: 'feeling' },
};

describe('contract: a filename resolves to one doctype', () => {

  const testResolve = (cse: ResolveCase) => (): void => {
    assert.strictEqual(
      almanac.resolve(cse.typeOpts, cse.filename, {
        uri: cse.uri,
        wsDir: '/vault',
        attrs: cse.attrs,
        attrKey: cse.attrKey,
      }),
      cse.expected,
    );
  };

  describe('success', () => {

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

  describe('success', () => {

    it('the root first, then each ancestor, then its own, with exclusions gone', testEffectiveAttrs({
      parents: { 'i.garden': '', 'i.book': 'i.garden', 'i.genre': 'i.book', 'i.scifi': 'i.genre' },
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

describe('contract: a node looks the same wherever it is drawn', () => {

  const factsOf = (motif: almanac.Motif): MotifFacts => ({
    classes: motif.classes,
    color: motif.color,
    icon: motif.icon,
    muted: motif.muted,
  });

  const testMotif = (cse: MotifCase) => (): void => {
    assert.deepStrictEqual(factsOf(almanac.resolveMotif(cse.node, TYPES)), cse.expected);
  };

  const testRefMotif = (cse: RefMotifCase) => (): void => {
    const attrTypes: almanac.AttrTypeData = { author: { color: '#7A55CC' }, cites: {} };
    assert.deepStrictEqual(factsOf(almanac.resolveRefMotif(cse.reftype, attrTypes)), cse.expected);
  };

  describe('success', () => {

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
      expected: { classes: ['wb-reftype--author'], color: '#7A55CC', icon: undefined, muted: false },
    }));

  });

  describe('edge', () => {

    it('a node with no type looks like the default doctype', testMotif({
      node: { state: 'live' },
      expected: { classes: ['wb-type--doc'], color: '#31AF31', icon: undefined, muted: false },
    }));

    it('a reftype without a color has only its class', testRefMotif({
      reftype: 'cites',
      expected: { classes: ['wb-reftype--cites'], color: undefined, icon: undefined, muted: false },
    }));

    it('an unknown reftype has only its class', testRefMotif({
      reftype: 'nope',
      expected: { classes: ['wb-reftype--nope'], color: undefined, icon: undefined, muted: false },
    }));

  });

});
