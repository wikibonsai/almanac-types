import assert from 'node:assert/strict';

import {
  check,
  validateSyncPairs,
  validateDoctypeAttrs,
} from '../../../src/index';

import type { CheckResult, DocTypeData, AttrTypeData } from '../../../src/index';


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
      // hypernym→hyponym broken (hyponym syncs to antonym) + hyponym→antonym broken (antonym has no sync)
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

  // projection / chain-walk / instance validation → dynamic-ontology.spec.ts

  describe('validateDoctypeAttrs', () => {

    it('attr exists in attrData', () => {
      const docData: DocTypeData = {
        types: {
          book: { attrs: ['author', 'title'] },
        },
      };
      const attrData: AttrTypeData = { author: {}, title: {} };
      const result: CheckResult = validateDoctypeAttrs(docData, attrData);
      assert.strictEqual(result.warnings.length, 0);
    });

    it('unknown attr warned', () => {
      const docData: DocTypeData = {
        types: {
          book: { attrs: ['author', 'genre'] },
        },
      };
      const attrData: AttrTypeData = { author: {} };
      const result: CheckResult = validateDoctypeAttrs(docData, attrData);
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
      const result: CheckResult = validateDoctypeAttrs(docData, attrData);
      assert.strictEqual(result.warnings.length, 1);
      assert.ok(result.warnings[0].message.includes('bogus'));
    });

    it('string attrs (template ref) are skipped', () => {
      const docData: DocTypeData = {
        types: {
          book: { attrs: 't.book' },
        },
      };
      const attrData: AttrTypeData = {};
      const result: CheckResult = validateDoctypeAttrs(docData, attrData);
      assert.strictEqual(result.warnings.length, 0);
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
