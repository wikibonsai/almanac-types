import assert from 'node:assert/strict';

import type { DocOptsIndex } from '../../../src/lib/types';
import { actualAttrs } from '../../../src/lib/ontology/inherit';


// "default applies to everything, overridable": every doctype implicitly inherits
// the root type's attrs; its own list APPENDS (order: root first), and a `!attr`
// entry EXCLUDES an inherited attr. These cases pass no chain, so the rule is one
// level (root, then the doctype); test/api/ontology/inherit.spec.ts covers a chain.
describe('actual-attrs', () => {

  const types: DocOptsIndex = {
    'doc':        { path: '/', attrs: ['title', 'id', 'ctime', 'mtime', 'vtime'] },
    'entry':      { path: '/tree/entries/', attrs: ['hypernym', 'hyponym'] },
    'book':       { path: '/books/', attrs: ['title', 'subtitle', 'author'] },
    'daily-note': { path: '/daily-note/' },                       // no attrs at all
    'scratch':    { path: '/scratch/', attrs: ['!vtime', '!mtime'] },
    'log':        { path: '/log/', attrs: ['!title', 'mood'] },
  };

  it('a doctype with no attrs inherits the root set verbatim', () => {
    assert.deepStrictEqual(
      actualAttrs(types, 'daily-note'),
      ['title', 'id', 'ctime', 'mtime', 'vtime']);
  });

  it('own attrs APPEND after the inherited set (no duplicates)', () => {
    assert.deepStrictEqual(
      actualAttrs(types, 'entry'),
      ['title', 'id', 'ctime', 'mtime', 'vtime', 'hypernym', 'hyponym']);
    // `title` declared both places → appears once, in root position
    assert.deepStrictEqual(
      actualAttrs(types, 'book'),
      ['title', 'id', 'ctime', 'mtime', 'vtime', 'subtitle', 'author']);
  });

  it('`!attr` EXCLUDES an inherited attr (override by exclusion)', () => {
    assert.deepStrictEqual(
      actualAttrs(types, 'scratch'),
      ['title', 'id', 'ctime']);
    assert.deepStrictEqual(
      actualAttrs(types, 'log'),
      ['id', 'ctime', 'mtime', 'vtime', 'mood']);
  });

  it('the root type resolves to its own list (exclusions apply there too)', () => {
    assert.deepStrictEqual(
      actualAttrs(types, 'doc'),
      ['title', 'id', 'ctime', 'mtime', 'vtime']);
  });

  it('unknown doctype → just the inherited root set', () => {
    assert.deepStrictEqual(
      actualAttrs(types, 'nope'),
      ['title', 'id', 'ctime', 'mtime', 'vtime']);
  });

  it('root name is parameterizable (e.g. a vault whose root type is `doc`)', () => {
    const t: DocOptsIndex = {
      'doc':  { path: '/', attrs: ['title', 'id'] },
      'note': { path: '/notes/', attrs: ['mood'] },
    };
    assert.deepStrictEqual(
      actualAttrs(t, 'note', { root: 'doc' }),
      ['title', 'id', 'mood']);
  });

  it('handles the string (non-array) attrs form', () => {
    const t: DocOptsIndex = {
      'doc': { attrs: 'title' as unknown as string[] },
      'x': { attrs: 'mood' as unknown as string[] },
    };
    assert.deepStrictEqual(actualAttrs(t, 'x'), ['title', 'mood']);
  });

  it('no root type declared → own attrs only', () => {
    const t: DocOptsIndex = { 'x': { attrs: ['a', '!b'] } };
    assert.deepStrictEqual(actualAttrs(t, 'x'), ['a']);
  });

});
