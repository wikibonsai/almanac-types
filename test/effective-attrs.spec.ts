import assert from 'node:assert/strict';

import type { DocOptsIndex } from '../src/lib/types';
import { effectiveAttrs } from '../src/lib/resolve';

// "default applies to everything, overridable": every doctype implicitly inherits
// the root type's attrs; its own list APPENDS (order: root first), and a `!attr`
// entry EXCLUDES an inherited attr. Flat one-level rule for now — generalizes to
// the semtree-projected hierarchy when the dynamic ontology lands.
describe('effectiveAttrs', () => {
  const types: DocOptsIndex = {
    'default':    { path: '/', attrs: ['title', 'id', 'ctime', 'mtime', 'vtime'] },
    'entry':      { path: '/bonsai/entries/', attrs: ['hypernym', 'hyponym'] },
    'book':       { path: '/books/', attrs: ['title', 'subtitle', 'author'] },
    'daily-note': { path: '/daily-note/' },                       // no attrs at all
    'scratch':    { path: '/scratch/', attrs: ['!vtime', '!mtime'] },
    'log':        { path: '/log/', attrs: ['!title', 'mood'] },
  };

  it('a doctype with no attrs inherits the root set verbatim', () => {
    assert.deepStrictEqual(
      effectiveAttrs(types, 'daily-note'),
      ['title', 'id', 'ctime', 'mtime', 'vtime']);
  });

  it('own attrs APPEND after the inherited set (no duplicates)', () => {
    assert.deepStrictEqual(
      effectiveAttrs(types, 'entry'),
      ['title', 'id', 'ctime', 'mtime', 'vtime', 'hypernym', 'hyponym']);
    // `title` declared both places → appears once, in root position
    assert.deepStrictEqual(
      effectiveAttrs(types, 'book'),
      ['title', 'id', 'ctime', 'mtime', 'vtime', 'subtitle', 'author']);
  });

  it('`!attr` EXCLUDES an inherited attr (override by exclusion)', () => {
    assert.deepStrictEqual(
      effectiveAttrs(types, 'scratch'),
      ['title', 'id', 'ctime']);
    assert.deepStrictEqual(
      effectiveAttrs(types, 'log'),
      ['id', 'ctime', 'mtime', 'vtime', 'mood']);
  });

  it('the root type resolves to its own list (exclusions apply there too)', () => {
    assert.deepStrictEqual(
      effectiveAttrs(types, 'default'),
      ['title', 'id', 'ctime', 'mtime', 'vtime']);
  });

  it('unknown doctype → just the inherited root set', () => {
    assert.deepStrictEqual(
      effectiveAttrs(types, 'nope'),
      ['title', 'id', 'ctime', 'mtime', 'vtime']);
  });

  it('root name is parameterizable (e.g. a vault whose root type is `doc`)', () => {
    const t: DocOptsIndex = {
      'doc':  { path: '/', attrs: ['title', 'id'] },
      'note': { path: '/notes/', attrs: ['mood'] },
    };
    assert.deepStrictEqual(
      effectiveAttrs(t, 'note', { root: 'doc' }),
      ['title', 'id', 'mood']);
  });

  it('handles the string (non-array) attrs form', () => {
    const t: DocOptsIndex = {
      'default': { attrs: 'title' as unknown as string[] },
      'x': { attrs: 'mood' as unknown as string[] },
    };
    assert.deepStrictEqual(effectiveAttrs(t, 'x'), ['title', 'mood']);
  });

  it('no root type declared → own attrs only', () => {
    const t: DocOptsIndex = { 'x': { attrs: ['a', '!b'] } };
    assert.deepStrictEqual(effectiveAttrs(t, 'x'), ['a']);
  });
});
