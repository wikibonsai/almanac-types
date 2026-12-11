import assert from 'node:assert/strict';

import type { CheckResult } from '../../../src/index';
import type { DocOptsIndex, AttrTypeData } from '../../../src/lib/types';
import { project, actualAttrs } from '../../../src/lib/ontology/inherit';
import { validateInstanceAttrs } from '../../../src/lib/schema/validate';


// Minimal dynamic ontology: the doctype hierarchy is PROJECTED from a supplied knowtree
// (a child->parent map of the garden), not a hand-authored type_tree. project() walks
// the tree keeping only REGISTERED doctype ancestors; non-doctype intermediate nodes
// contribute nothing. actualAttrs unions attrs along that chain (root `doc` applies
// to everything). validateInstanceAttrs checks a note's attrs against the schema.

interface ProjectCase {
  parents: Record<string, string>;
  docTypeOpts: DocOptsIndex;
  doctype: string;
  expected: string[];
}

interface ActualAttrsCase {
  typeOpts: DocOptsIndex;
  name: string;
  chain?: string[];
  expected: string[];
}

describe('inherit', () => {

  describe('project (knowtree -> doctype ancestry)', () => {

    const testProject = (cse: ProjectCase) => (): void => {
      assert.deepStrictEqual(project(cse.parents, cse.docTypeOpts)[cse.doctype], cse.expected);
    };

    // registered doctypes; the `[index]` doctype supplies the index-node prefix.
    const docTypeOpts: DocOptsIndex = {
      doc:   { attrs: ['title', 'id'] },
      book:  { prefix: 'bk.', attrs: ['author'] },
      scifi: { attrs: ['science-topics'] },
      index: { prefix: 'i.' },
    };
    // garden knowtree as nodeFilename -> parentFilename (root -> ''):
    // i.garden > i.book > i.genre(NOT a doctype) > i.scifi
    const parents: Record<string, string> = {
      'i.garden': '',
      'i.book':   'i.garden',
      'i.genre':  'i.book',    // grouping node, not a registered doctype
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

    it(
      'a doctype with no tree node → just itself (doc = root type, applied by actualAttrs)',
      testProject({
        parents,
        docTypeOpts,
        doctype: 'doc',
        expected: ['doc'],
      }),
    );

    it('falls back to a bare-name node when i.<name> is absent', testProject({
      parents: { scifi: 'book', book: '' },
      docTypeOpts,
      doctype: 'scifi',
      expected: ['book', 'scifi'],
    }));

    it('honors an explicit `pin` override on the doctype opts', testProject({
      parents: { 'i.tomes': '', 'i.scifi': 'i.tomes' },
      docTypeOpts: { ...docTypeOpts, book: { attrs: ['author'], pin: 'i.tomes' } },
      doctype: 'scifi',
      expected: ['book', 'scifi'],
    }));

    it('derives the index prefix from the [index] doctype opts', testProject({
      parents: { 'idx.book': '', 'idx.scifi': 'idx.book' },
      docTypeOpts: { ...docTypeOpts, index: { prefix: 'idx.' } },
      doctype: 'scifi',
      expected: ['book', 'scifi'],
    }));

  });

  describe('actualAttrs with a projected chain', () => {

    const testActualAttrs = (cse: ActualAttrsCase) => (): void => {
      assert.deepStrictEqual(
        actualAttrs(cse.typeOpts, cse.name, cse.chain ? { chain: cse.chain } : undefined),
        cse.expected,
      );
    };

    const types: DocOptsIndex = {
      doc:   { attrs: ['title', 'id'] },
      book:  { attrs: ['author', 'pdate'] },
      scifi: { attrs: ['science-topics'] },
    };

    it('additive inheritance along the doctype chain (book > scifi)', testActualAttrs({
      typeOpts: types,
      name: 'scifi',
      chain: ['doc', 'book', 'scifi'],
      expected: ['title', 'id', 'author', 'pdate', 'science-topics'],
    }));

    it('a mid-chain doctype gets only its ancestors (book → doc + book)', testActualAttrs({
      typeOpts: types,
      name: 'book',
      chain: ['doc', 'book'],
      expected: ['title', 'id', 'author', 'pdate'],
    }));

    it('root `doc` applies even if the chain omits it', testActualAttrs({
      typeOpts: types,
      name: 'scifi',
      chain: ['book', 'scifi'],
      expected: ['title', 'id', 'author', 'pdate', 'science-topics'],
    }));

    it('no chain → flat root + self (backward-compatible)', testActualAttrs({
      typeOpts: types,
      name: 'book',
      expected: ['title', 'id', 'author', 'pdate'],
    }));

    it('`!attr` anywhere in the chain excludes an inherited attr', testActualAttrs({
      typeOpts: {
        doc:   { attrs: ['title', 'id'] },
        book:  { attrs: ['author'] },
        scifi: { attrs: ['!id', 'science-topics'] },
      },
      name: 'scifi',
      chain: ['doc', 'book', 'scifi'],
      expected: ['title', 'author', 'science-topics'],
    }));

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
      const r: CheckResult = validateInstanceAttrs(
        schema,
        attrData,
        { title: 'dune', author: 'herbert' },
      );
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
      const r: CheckResult = validateInstanceAttrs(
        ['tag'],
        { tag: { type: 'string | wiki' } },
        { tag: 'x' },
      );
      assert.deepStrictEqual(r.errors, []);
    });

  });

});
