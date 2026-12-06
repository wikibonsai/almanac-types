import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface CheckCase {
  docData?: almanac.DocTypeData;
  attrData?: almanac.AttrTypeData;
  opts?: almanac.CheckOpts;
  expected: almanac.CheckResult;
}

describe('contract: check reports what is wrong with the manifests', () => {

  const testCheck = (cse: CheckCase) => (): void => {
    assert.deepStrictEqual(almanac.check(cse.docData, cse.attrData, cse.opts), cse.expected);
  };

  describe('success', () => {

    it('mutual sync, self sync and known attrs', testCheck({
      docData: { types: { entry: { attrs: ['hypernym', 'synonym'] } } },
      attrData: {
        hypernym: { sync: 'hyponym' },
        hyponym: { sync: 'hypernym' },
        synonym: { sync: 'synonym' },
      },
      expected: { errors: [], warnings: [] },
    }));

  });

  describe('warn', () => {

    it('a doctype attr that is not an attrtype', testCheck({
      docData: { types: { book: { attrs: ['author', 'isbn'] } } },
      attrData: { author: {} },
      expected: {
        errors: [],
        warnings: [
          {
            rule: 'attr-unknown',
            message: 'Doctype "book" references attr "isbn" which is not in attrtype types',
          },
        ],
      },
    }));

  });

  describe('error', () => {

    it('a sync partner that does not exist', testCheck({
      attrData: { foo: { sync: 'bar' } },
      expected: {
        errors: [
          { rule: 'sync-pair-missing', message: '"foo" syncs to "bar" but "bar" does not exist' },
        ],
        warnings: [],
      },
    }));

    it('a sync partner that does not sync back', testCheck({
      attrData: { foo: { sync: 'bar' }, bar: {} },
      expected: {
        errors: [
          {
            rule: 'sync-pair-broken',
            message: '"foo" syncs to "bar" but "bar" syncs to "(nothing)" instead of "foo"',
          },
        ],
        warnings: [],
      },
    }));

    it('a sync partner that syncs with another attr', testCheck({
      attrData: { foo: { sync: 'bar' }, bar: { sync: 'bar' } },
      expected: {
        errors: [
          {
            rule: 'sync-pair-broken',
            message: '"foo" syncs to "bar" but "bar" syncs to "bar" instead of "foo"',
          },
        ],
        warnings: [],
      },
    }));

    it('interaction: an error and a warning ride one result', testCheck({
      docData: { types: { book: { attrs: ['isbn'] } } },
      attrData: { foo: { sync: 'bar' } },
      expected: {
        errors: [
          { rule: 'sync-pair-missing', message: '"foo" syncs to "bar" but "bar" does not exist' },
        ],
        warnings: [
          {
            rule: 'attr-unknown',
            message: 'Doctype "book" references attr "isbn" which is not in attrtype types',
          },
        ],
      },
    }));

  });

  describe('edge', () => {

    it('a skipped sync check leaves the attr check', testCheck({
      docData: { types: { book: { attrs: ['isbn'] } } },
      attrData: { foo: { sync: 'bar' } },
      opts: { skip: ['sync-pairs'] },
      expected: {
        errors: [],
        warnings: [
          {
            rule: 'attr-unknown',
            message: 'Doctype "book" references attr "isbn" which is not in attrtype types',
          },
        ],
      },
    }));

    it('a skipped attr check leaves the sync check', testCheck({
      docData: { types: { book: { attrs: ['isbn'] } } },
      attrData: { foo: { sync: 'bar' } },
      opts: { skip: ['doctype-attrs'] },
      expected: {
        errors: [
          { rule: 'sync-pair-missing', message: '"foo" syncs to "bar" but "bar" does not exist' },
        ],
        warnings: [],
      },
    }));

    it('a manifest with no doctypes', testCheck({
      docData: { resAttr: false },
      attrData: {},
      expected: { errors: [], warnings: [] },
    }));

    it('nothing to check', testCheck({
      expected: { errors: [], warnings: [] },
    }));

  });

});
