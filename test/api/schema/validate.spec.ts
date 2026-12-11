import assert from 'node:assert/strict';

import { check } from '../../../src/index';
import { validateSyncPairs, validateDocTypeAttrs } from '../../../src/lib/schema/validate';

import type { CheckResult, DocTypeData, AttrTypeData } from '../../../src/index';


interface CleanCase {
  docData: DocTypeData;
  attrData: AttrTypeData;
}

describe('validate', () => {

  describe('validateSyncPairs', () => {

    it('valid reciprocal pair', () => {
      const attrData: AttrTypeData = {
        hypernym: { sync: 'hyponym' },
        hyponym: { sync: 'hypernym' },
      };
      const result: CheckResult = validateSyncPairs(attrData);
      assert.strictEqual(result.errors.length, 0);
    });

    it('self-sync is valid', () => {
      const attrData: AttrTypeData = {
        synonym: { sync: 'synonym' },
      };
      const result: CheckResult = validateSyncPairs(attrData);
      assert.strictEqual(result.errors.length, 0);
    });

    it('missing target', () => {
      const attrData: AttrTypeData = {
        hypernym: { sync: 'hyponym' },
      };
      const result: CheckResult = validateSyncPairs(attrData);
      assert.strictEqual(result.errors.length, 1);
      assert.strictEqual(result.errors[0].rule, 'sync-pair-missing');
      assert.ok(result.errors[0].message.includes('hyponym'));
    });

    it('broken reciprocal', () => {
      const attrData: AttrTypeData = {
        hypernym: { sync: 'hyponym' },
        hyponym: { sync: 'antonym' },
        antonym: {},
      };
      const result: CheckResult = validateSyncPairs(attrData);
      // hypernym→hyponym broken (hyponym syncs to antonym)
      // + hyponym→antonym broken (antonym has no sync)
      assert.strictEqual(result.errors.length, 2);
      assert.strictEqual(result.errors[0].rule, 'sync-pair-broken');
      assert.strictEqual(result.errors[1].rule, 'sync-pair-broken');
    });

    it('no sync fields, no errors', () => {
      const attrData: AttrTypeData = {
        author: {},
      };
      const result: CheckResult = validateSyncPairs(attrData);
      assert.strictEqual(result.errors.length, 0);
    });

  });

  // projection / chain-walk / instance validation → ontology/inherit.spec.ts

  describe('validateDocTypeAttrs', () => {

    const testClean = (cse: CleanCase) => (): void => {
      const result: CheckResult = validateDocTypeAttrs(cse.docData, cse.attrData);
      assert.strictEqual(result.warnings.length, 0);
    };

    it('attr exists in attrData', testClean({
      docData: {
        types: {
          book: { attrs: ['author', 'title'] },
        },
      },
      attrData: { author: {}, title: {} },
    }));

    it('unknown attr warned', () => {
      const docData: DocTypeData = {
        types: {
          book: { attrs: ['author', 'genre'] },
        },
      };
      const attrData: AttrTypeData = { author: {} };
      const result: CheckResult = validateDocTypeAttrs(docData, attrData);
      assert.strictEqual(result.warnings.length, 1);
      assert.strictEqual(result.warnings[0].rule, 'attr-unknown');
      assert.ok(result.warnings[0].message.includes('genre'));
    });

    it('only inspects nested types', () => {
      const docData: DocTypeData = {
        types: {
          book: { attrs: ['bogus'] },
        },
      };
      const attrData: AttrTypeData = {};
      const result: CheckResult = validateDocTypeAttrs(docData, attrData);
      assert.strictEqual(result.warnings.length, 1);
      assert.ok(result.warnings[0].message.includes('bogus'));
    });

    it('a bare string names one attr that exists', testClean({
      docData: {
        types: {
          book: { attrs: 'author' },
        },
      },
      attrData: { author: {} },
    }));

    it('a bare string names one unknown attr, warned', () => {
      const docData: DocTypeData = {
        types: {
          book: { attrs: 'genre' },
        },
      };
      const attrData: AttrTypeData = {};
      const result: CheckResult = validateDocTypeAttrs(docData, attrData);
      assert.strictEqual(result.warnings.length, 1);
      assert.strictEqual(result.warnings[0].rule, 'attr-unknown');
      assert.ok(result.warnings[0].message.includes('genre'));
    });

  });

  describe('check (combined)', () => {

    it('merges results from multiple validators', () => {
      const attrData: AttrTypeData = {
        hypernym: { sync: 'hyponym' },   // sync-pair-missing (no hyponym)
      };
      const docData: DocTypeData = {
        types: {
          entry: { path: '/' },
          book: { attrs: ['missing'] },  // attr-unknown (missing not in attrData)
        },
      };
      const result: CheckResult = check(docData, attrData);
      assert.ok(result.errors.length > 0);    // sync-pair-missing
      assert.ok(result.warnings.length > 0);   // attr-unknown
    });

    it('skip option works', () => {
      const attrData: AttrTypeData = {
        hypernym: { sync: 'hyponym' },
      };
      const result: CheckResult = check(undefined, attrData, { skip: ['sync-pairs'] });
      assert.strictEqual(result.errors.length, 0);
    });

    it('handles undefined inputs', () => {
      const result: CheckResult = check();
      assert.strictEqual(result.errors.length, 0);
      assert.strictEqual(result.warnings.length, 0);
    });

  });

});
