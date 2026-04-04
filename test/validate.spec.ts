import assert from 'node:assert/strict';

import {
  check,
  validateSyncPairs,
  validateTypeOverrides,
  validateTypeTree,
  validateDoctypeAttrs,
} from '../src/index';

import type { CheckResult, DocTypeData, RelTypeData } from '../src/index';


describe('almanac validate', () => {

  describe('validateSyncPairs', () => {

    it('valid reciprocal pair', () => {
      const relData: RelTypeData = {
        types: [
          { name: 'hypernym', kind: 'attr', sync: 'hyponym' },
          { name: 'hyponym', kind: 'attr', sync: 'hypernym' },
        ],
      };
      const result: CheckResult = validateSyncPairs(relData);
      assert.strictEqual(result.errors.length, 0);
    });

    it('self-sync is valid', () => {
      const relData: RelTypeData = {
        types: [
          { name: 'synonym', kind: 'attr', sync: 'synonym' },
        ],
      };
      const result: CheckResult = validateSyncPairs(relData);
      assert.strictEqual(result.errors.length, 0);
    });

    it('missing target', () => {
      const relData: RelTypeData = {
        types: [
          { name: 'hypernym', kind: 'attr', sync: 'hyponym' },
        ],
      };
      const result: CheckResult = validateSyncPairs(relData);
      assert.strictEqual(result.errors.length, 1);
      assert.strictEqual(result.errors[0].rule, 'sync-pair-missing');
      assert.ok(result.errors[0].message.includes('hyponym'));
    });

    it('broken reciprocal', () => {
      const relData: RelTypeData = {
        types: [
          { name: 'hypernym', kind: 'attr', sync: 'hyponym' },
          { name: 'hyponym', kind: 'attr', sync: 'antonym' },
          { name: 'antonym', kind: 'attr' },
        ],
      };
      const result: CheckResult = validateSyncPairs(relData);
      // hypernym→hyponym broken (hyponym syncs to antonym, not hypernym)
      // hyponym→antonym broken (antonym has no sync)
      assert.strictEqual(result.errors.length, 2);
      assert.strictEqual(result.errors[0].rule, 'sync-pair-broken');
      assert.strictEqual(result.errors[1].rule, 'sync-pair-broken');
    });

    it('no sync fields — no errors', () => {
      const relData: RelTypeData = {
        types: [
          { name: 'author', kind: 'attr' },
        ],
      };
      const result: CheckResult = validateSyncPairs(relData);
      assert.strictEqual(result.errors.length, 0);
    });
  });

  describe('validateTypeOverrides', () => {

    it('matching override', () => {
      const relData: RelTypeData = {
        types: [
          { name: 'hypernym', kind: 'attr' },
        ],
        hypernym: { color: '#FF0000' },
      };
      const result: CheckResult = validateTypeOverrides(relData);
      assert.strictEqual(result.warnings.length, 0);
    });

    it('orphan override', () => {
      const relData: RelTypeData = {
        types: [
          { name: 'hypernym', kind: 'attr' },
        ],
        mystery: { color: '#FF0000' },
      };
      const result: CheckResult = validateTypeOverrides(relData);
      assert.strictEqual(result.warnings.length, 1);
      assert.strictEqual(result.warnings[0].rule, 'override-orphan');
      assert.ok(result.warnings[0].message.includes('mystery'));
    });
  });

  describe('validateTypeTree', () => {

    it('matching tree and sections', () => {
      const docData: DocTypeData = {
        type_tree: 'entry\n  book\n  person',
        types: {
          entry: { path: '/' },
          book: { path: '/book/' },
          person: { path: '/person/' },
        },
      };
      const result: CheckResult = validateTypeTree(docData);
      assert.strictEqual(result.warnings.length, 0);
    });

    it('orphan section not in tree', () => {
      const docData: DocTypeData = {
        type_tree: 'entry',
        types: {
          entry: { path: '/' },
          orphan_section: { path: '/orphan/' },
        },
      };
      const result: CheckResult = validateTypeTree(docData);
      assert.strictEqual(result.warnings.length, 1);
      assert.strictEqual(result.warnings[0].rule, 'section-orphan');
      assert.ok(result.warnings[0].message.includes('orphan_section'));
    });

    it('tree ref without section', () => {
      const docData: DocTypeData = {
        type_tree: 'entry\n  book',
        types: {
          entry: { path: '/' },
        },
      };
      const result: CheckResult = validateTypeTree(docData);
      assert.strictEqual(result.warnings.length, 1);
      assert.strictEqual(result.warnings[0].rule, 'tree-missing-section');
      assert.ok(result.warnings[0].message.includes('book'));
    });

    it('skips HTML comment nodes', () => {
      const docData: DocTypeData = {
        type_tree: '<!-- tree -->\nentry',
        types: {
          entry: { path: '/' },
        },
      };
      const result: CheckResult = validateTypeTree(docData);
      assert.strictEqual(result.warnings.length, 0);
    });

    it('no type_tree — no warnings', () => {
      const docData: DocTypeData = {
        types: {
          entry: { path: '/' },
        },
      };
      const result: CheckResult = validateTypeTree(docData);
      assert.strictEqual(result.warnings.length, 0);
    });
  });

  describe('validateDoctypeAttrs', () => {

    it('attr exists in relData', () => {
      const docData: DocTypeData = {
        types: {
          book: { attrs: ['author', 'title'] },
        },
      };
      const relData: RelTypeData = {
        types: [
          { name: 'author', kind: 'attr' },
          { name: 'title', kind: 'attr' },
        ],
      };
      const result: CheckResult = validateDoctypeAttrs(docData, relData);
      assert.strictEqual(result.warnings.length, 0);
    });

    it('unknown attr warned', () => {
      const docData: DocTypeData = {
        types: {
          book: { attrs: ['author', 'genre'] },
        },
      };
      const relData: RelTypeData = {
        types: [
          { name: 'author', kind: 'attr' },
        ],
      };
      const result: CheckResult = validateDoctypeAttrs(docData, relData);
      assert.strictEqual(result.warnings.length, 1);
      assert.strictEqual(result.warnings[0].rule, 'attr-unknown');
      assert.ok(result.warnings[0].message.includes('genre'));
    });

    it('only inspects nested types', () => {
      const docData: DocTypeData = {
        type_tree: 'book',
        types: {
          book: { attrs: ['bogus'] },
        },
      };
      const relData: RelTypeData = { types: [] };
      const result: CheckResult = validateDoctypeAttrs(docData, relData);
      assert.strictEqual(result.warnings.length, 1);
      assert.ok(result.warnings[0].message.includes('bogus'));
    });

    it('string attrs (template ref) are skipped', () => {
      const docData: DocTypeData = {
        types: {
          book: { attrs: 't.book' },
        },
      };
      const relData: RelTypeData = { types: [] };
      const result: CheckResult = validateDoctypeAttrs(docData, relData);
      assert.strictEqual(result.warnings.length, 0);
    });
  });

  describe('check (combined)', () => {

    it('merges results from multiple validators', () => {
      const relData: RelTypeData = {
        types: [
          { name: 'hypernym', kind: 'attr', sync: 'hyponym' },
        ],
        mystery: { color: '#FF0000' },
      };
      const docData: DocTypeData = {
        type_tree: 'entry',
        types: {
          entry: { path: '/' },
          orphan_section: { path: '/orphan/' },
        },
      };
      const result: CheckResult = check(docData, relData);
      assert.ok(result.errors.length > 0);   // sync-pair-missing
      assert.ok(result.warnings.length > 0);  // override-orphan + section-orphan
    });

    it('skip option works', () => {
      const relData: RelTypeData = {
        types: [
          { name: 'hypernym', kind: 'attr', sync: 'hyponym' },
        ],
      };
      const result: CheckResult = check(undefined, relData, { skip: ['sync-pairs'] });
      assert.strictEqual(result.errors.length, 0);
    });

    it('handles undefined inputs', () => {
      const result: CheckResult = check();
      assert.strictEqual(result.errors.length, 0);
      assert.strictEqual(result.warnings.length, 0);
    });
  });
});
