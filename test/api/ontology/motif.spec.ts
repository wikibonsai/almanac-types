import assert from 'node:assert/strict';

import { resolveMotif, resolveRefMotif } from '../../../src/index';
import type { DocOptsIndex, AttrTypeData, Motif } from '../../../src/index';


interface MotifCase {
  node: Parameters<typeof resolveMotif>[0];
  docTypeOpts?: DocOptsIndex;
  /** the fields the case pins */
  expected: Record<string, unknown>;
}

// resolveMotif: the state ⊃ kind ⊃ type cascade → a node's presentation. The twin of
// isCreatable (given a node, derive X). zombie short-circuits to muted; media short-
// circuits to the media class; a live doc reads its resolved doctype's color/icon.
describe('motif', () => {

  const testMotif = (cse: MotifCase) => (): void => {
    const m: Motif = resolveMotif(cse.node, cse.docTypeOpts);
    for (const [field, value] of Object.entries(cse.expected)) {
      assert.deepStrictEqual(m[field as keyof Motif], value);
    }
  };

  const opts: DocOptsIndex = {
    doc:   { color: '#31AF31' },
    index: { color: '#F0C611', icon: '📇' },
    book:  { color: '#4477CC', icon: '📚' },
  };

  it('zombie → muted, wb-state--zombie (docstate precedes doctype)', testMotif({
    node: { state: 'zombie', type: 'book' },
    docTypeOpts: opts,
    expected: {
      classes: ['wb-state--zombie'],
      muted: true,
      color: undefined,   // no doctype color leaks through a zombie
      icon: undefined,
    },
  }));

  it('media → wb-kind--media (short-circuit, before doctype)', testMotif({
    node: { state: 'live', kind: 'media' },
    docTypeOpts: opts,
    expected: {
      classes: ['wb-kind--media'],
      muted: false,
    },
  }));

  it('live doc → base doc class + resolved doctype class, color + icon from config', testMotif({
    node: { state: 'live', kind: 'doc', type: 'book' },
    docTypeOpts: opts,
    expected: {
      classes: ['wb-type--doc', 'wb-type--book'],   // base fallback + specific
      color: '#4477CC',
      icon: { emoji: '📚' },
      muted: false,
    },
  }));

  it('the default doctype → just the base doc class (no duplicate)', testMotif({
    node: { state: 'live', type: 'doc' },
    docTypeOpts: opts,
    expected: {
      classes: ['wb-type--doc'],   // default: base only, not doubled
      color: '#31AF31',
      icon: undefined,
    },
  }));

  it('undeclared doctype → CONST.DEFAULT.NODETYPE class, no color/icon', testMotif({
    node: { state: 'live' },   // no type
    docTypeOpts: opts,
    expected: {
      classes: ['wb-type--doc'],   // CONST.DEFAULT.NODETYPE = 'doc'
      color: '#31AF31',             // (opts['doc'] exists here)
    },
  }));

  it('no config → base doc + specific class (color/icon undefined, never throws)', testMotif({
    node: { state: 'live', type: 'book' },
    expected: {
      classes: ['wb-type--doc', 'wb-type--book'],   // base fallback still present
      color: undefined,
      icon: undefined,
    },
  }));

});

// resolveRefMotif is the reftype twin: a type-token's presentation. Color-only (a reftype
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
