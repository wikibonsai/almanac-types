import assert from 'node:assert/strict';

import { resolveMotif, resolveRefMotif } from '../../../src/index';
import type { DocOptsIndex, AttrTypeData, Motif } from '../../../src/index';


// resolveMotif — the state ⊃ kind ⊃ type cascade → a node's presentation. The twin of
// isCreatable (given a node, derive X). zombie short-circuits to muted; media short-
// circuits to the media class; a live doc reads its resolved doctype's color/icon.
describe('motif', () => {

  const opts: DocOptsIndex = {
    doc:   { color: '#31AF31' },
    index: { color: '#F0C611', icon: '📇' },
    book:  { color: '#4477CC', icon: '📚' },
  };

  it('zombie → muted, wb-state--zombie (docstate precedes doctype)', () => {
    const m = resolveMotif({ state: 'zombie', type: 'book' }, opts);
    assert.deepStrictEqual(m.classes, ['wb-state--zombie']);
    assert.strictEqual(m.muted, true);
    assert.strictEqual(m.color, undefined);   // no doctype color leaks through a zombie
    assert.strictEqual(m.icon, undefined);
  });

  it('media → wb-kind--media (short-circuit, before doctype)', () => {
    const m = resolveMotif({ state: 'live', kind: 'media' }, opts);
    assert.deepStrictEqual(m.classes, ['wb-kind--media']);
    assert.strictEqual(m.muted, false);
  });

  it('live doc → base doc class + resolved doctype class, color + icon from config', () => {
    const m = resolveMotif({ state: 'live', kind: 'doc', type: 'book' }, opts);
    assert.deepStrictEqual(m.classes, ['wb-type--doc', 'wb-type--book']);   // base fallback + specific
    assert.strictEqual(m.color, '#4477CC');
    assert.deepStrictEqual(m.icon, { emoji: '📚' });
    assert.strictEqual(m.muted, false);
  });

  it('the default doctype → just the base doc class (no duplicate)', () => {
    const m = resolveMotif({ state: 'live', type: 'doc' }, opts);
    assert.deepStrictEqual(m.classes, ['wb-type--doc']);   // === default: base only, not doubled
    assert.strictEqual(m.color, '#31AF31');
    assert.strictEqual(m.icon, undefined);
  });

  it('undeclared doctype → NODE_TYPE_DEFAULT class, no color/icon', () => {
    const m = resolveMotif({ state: 'live' }, opts);   // no type
    assert.deepStrictEqual(m.classes, ['wb-type--doc']);   // NODE_TYPE_DEFAULT = 'doc'
    assert.strictEqual(m.color, '#31AF31');                // (opts['doc'] exists here)
  });

  it('no config → base doc + specific class (color/icon undefined, never throws)', () => {
    const m = resolveMotif({ state: 'live', type: 'book' });
    assert.deepStrictEqual(m.classes, ['wb-type--doc', 'wb-type--book']);   // base fallback still present
    assert.strictEqual(m.color, undefined);
    assert.strictEqual(m.icon, undefined);
  });

});

// resolveRefMotif — the reftype twin: a type-token's presentation. Color-only (a reftype
// declares a color in t.attr.toml, never an icon), no state cascade → never muted.
describe('refMotif', () => {

  const attrs: AttrTypeData = {
    author: { type: 'wiki', color: '#7A55CC' },
    cites:  { type: 'wiki' },                     // wiki reftype, no color
    tags:   { type: 'string' },                   // non-wiki, no color
  };

  it('reftype with a config color → wb-reftype-- class + color, never muted, no icon', () => {
    const m: Motif = resolveRefMotif('author', attrs);
    assert.deepStrictEqual(m.classes, ['wb-reftype--author']);
    assert.strictEqual(m.color, '#7A55CC');
    assert.strictEqual(m.icon, undefined);   // reftypes NEVER carry an icon
    assert.strictEqual(m.muted, false);      // a type token has no zombie tier
  });

  it('reftype declared without a color → class only, color undefined', () => {
    const m: Motif = resolveRefMotif('cites', attrs);
    assert.deepStrictEqual(m.classes, ['wb-reftype--cites']);
    assert.strictEqual(m.color, undefined);
    assert.strictEqual(m.muted, false);
  });

  it('unknown reftype / no config → class only, never throws', () => {
    assert.deepStrictEqual(resolveRefMotif('nope', attrs).classes, ['wb-reftype--nope']);
    assert.strictEqual(resolveRefMotif('author').color, undefined);   // no opts passed
  });

});
