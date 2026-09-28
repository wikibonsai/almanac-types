import assert from 'node:assert/strict';

import type { CheckResult } from '../../src/index';
import type { DocOptsIndex, AttrTypeData } from '../../src/lib/types';
import { project, actualAttrs } from '../../src/lib/ontology/ontology';
import { validateInstanceAttrs } from '../../src/lib/schema/validate';


// Minimal dynamic ontology: the doctype hierarchy is PROJECTED from a supplied semtree
// (a child->parent map of the garden), not a hand-authored type_tree. project() walks
// the tree keeping only REGISTERED doctype ancestors — non-doctype intermediate nodes
// contribute nothing. actualAttrs unions attrs along that chain (root `doc` applies
// to everything). validateInstanceAttrs checks a note's attrs against the schema.

describe('ontology', () => {

  describe('project (semtree -> doctype ancestry)', () => {

    // registered doctypes; the `[index]` doctype supplies the index-node prefix.
    const docTypeOpts: DocOptsIndex = {
      doc:   { attrs: ['title', 'id'] },
      book:  { prefix: 'bk.', attrs: ['author'] },
      scifi: { attrs: ['science-topics'] },
      index: { prefix: 'i.' },
    };
    // garden semtree as nodeFilename -> parentFilename (root -> ''):
    // i.garden > i.book > i.genre(NOT a doctype) > i.scifi
    const parents: Record<string, string> = {
      'i.garden': '',
      'i.book':   'i.garden',
      'i.genre':  'i.book',    // grouping node — not a registered doctype
      'i.scifi':  'i.genre',
    };

    it('chains registered doctype ancestors (i.<name> nodes), self last', () => {
      const skel: Record<string, string[]> = project(parents, docTypeOpts);
      assert.deepStrictEqual(skel['scifi'], ['book', 'scifi']);
      assert.deepStrictEqual(skel['book'],  ['book']);
    });

    it('SKIPS the non-doctype intermediate node (i.genre between book and scifi)', () => {
      assert.ok(!project(parents, docTypeOpts)['scifi'].includes('genre'));   // the crux
    });

    it('a doctype with no tree node → just itself (doc = root type, applied by actualAttrs)', () => {
      assert.deepStrictEqual(project(parents, docTypeOpts)['doc'], ['doc']);
    });

    it('falls back to a bare-name node when i.<name> is absent', () => {
      const bare: Record<string, string> = { scifi: 'book', book: '' };
      assert.deepStrictEqual(project(bare, docTypeOpts)['scifi'], ['book', 'scifi']);
    });

    it('honors an explicit `pin` override on the doctype opts', () => {
      const opts: DocOptsIndex = { ...docTypeOpts, book: { attrs: ['author'], pin: 'i.tomes' } };
      const p: Record<string, string> = { 'i.tomes': '', 'i.scifi': 'i.tomes' };
      assert.deepStrictEqual(project(p, opts)['scifi'], ['book', 'scifi']);
    });

    it('derives the index prefix from the [index] doctype opts', () => {
      const opts: DocOptsIndex = { ...docTypeOpts, index: { prefix: 'idx.' } };
      const p: Record<string, string> = { 'idx.book': '', 'idx.scifi': 'idx.book' };
      assert.deepStrictEqual(project(p, opts)['scifi'], ['book', 'scifi']);
    });

  });

  describe('actualAttrs with a projected chain', () => {

    const types: DocOptsIndex = {
      doc:   { attrs: ['title', 'id'] },
      book:  { attrs: ['author', 'pdate'] },
      scifi: { attrs: ['science-topics'] },
    };

    it('additive inheritance along the doctype chain (book > scifi)', () => {
      assert.deepStrictEqual(
        actualAttrs(types, 'scifi', { chain: ['doc', 'book', 'scifi'] }),
        ['title', 'id', 'author', 'pdate', 'science-topics']);
    });

    it('a mid-chain doctype gets only its ancestors (book → doc + book)', () => {
      assert.deepStrictEqual(
        actualAttrs(types, 'book', { chain: ['doc', 'book'] }),
        ['title', 'id', 'author', 'pdate']);
    });

    it('root `doc` applies even if the chain omits it', () => {
      assert.deepStrictEqual(
        actualAttrs(types, 'scifi', { chain: ['book', 'scifi'] }),
        ['title', 'id', 'author', 'pdate', 'science-topics']);
    });

    it('no chain → flat root + self (backward-compatible)', () => {
      assert.deepStrictEqual(
        actualAttrs(types, 'book'),
        ['title', 'id', 'author', 'pdate']);
    });

    it('`!attr` anywhere in the chain excludes an inherited attr', () => {
      const t: DocOptsIndex = {
        doc:   { attrs: ['title', 'id'] },
        book:  { attrs: ['author'] },
        scifi: { attrs: ['!id', 'science-topics'] },
      };
      assert.deepStrictEqual(
        actualAttrs(t, 'scifi', { chain: ['doc', 'book', 'scifi'] }),
        ['title', 'author', 'science-topics']);
    });

  });

  describe('validateInstanceAttrs (schema validation)', () => {

    const attrData: AttrTypeData = {
      title:   { type: 'string' },
      author:  { type: 'string' },
      pdate:   { type: 'date' },
      hyponym: { type: 'wiki' },
    };
    const schema: string[] = ['title', 'author', 'pdate'];

    it('passes when every expected attr is present and types match', () => {
      const r: CheckResult = validateInstanceAttrs(schema, attrData, {
        title: 'dune', author: 'herbert', pdate: '1965-01-01',
      });
      assert.deepStrictEqual(r.errors, []);
      assert.deepStrictEqual(r.warnings, []);
    });

    it('warns on a missing expected attr', () => {
      const r: CheckResult = validateInstanceAttrs(schema, attrData, { title: 'dune', author: 'herbert' });
      assert.strictEqual(r.warnings.length, 1);
      assert.match(r.warnings[0].message, /pdate/);
    });

    it('errors on a value/type-format mismatch (bad date)', () => {
      const r: CheckResult = validateInstanceAttrs(schema, attrData, {
        title: 'dune', author: 'herbert', pdate: 'not-a-date',
      });
      assert.strictEqual(r.errors.length, 1);
      assert.match(r.errors[0].message, /pdate/);
    });

    it('a union type accepts either member', () => {
      const r: CheckResult = validateInstanceAttrs(['tag'], { tag: { type: 'string | wiki' } }, { tag: 'x' });
      assert.deepStrictEqual(r.errors, []);
    });

  });

});
