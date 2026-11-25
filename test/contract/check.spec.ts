import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface CheckCase {
  docData?: almanac.DocTypeData;
  attrData?: almanac.AttrTypeData;
  opts?: almanac.CheckOpts;
  expected: almanac.CheckResult;
}

interface InstanceCase {
  schema: string[];
  noteAttrs: Record<string, unknown>;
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

describe('contract: a note\'s attrs are checked against its doctype', () => {

  const ATTRS: almanac.AttrTypeData = {
    title: { type: 'string' },
    pdate: { type: 'date' },
    ctime: { type: 'timestamp' },
    related: { type: 'string | wiki' },
    rating: {},
  };

  const testInstance = (cse: InstanceCase) => (): void => {
    assert.deepStrictEqual(
      almanac.validateInstanceAttrs(cse.schema, ATTRS, cse.noteAttrs),
      cse.expected,
    );
  };

  describe('success', () => {

    it('every attr present and of its type', testInstance({
      schema: ['title', 'pdate', 'ctime', 'related'],
      noteAttrs: {
        title: 'dune',
        pdate: '1965-08-01',
        ctime: '2026-01-02T03:04:05Z',
        related: '[[arrakis]]',
      },
      expected: { errors: [], warnings: [] },
    }));

  });

  describe('warn', () => {

    it('an expected attr that is absent', testInstance({
      schema: ['title', 'pdate'],
      noteAttrs: { title: 'dune' },
      expected: {
        errors: [],
        warnings: [{ rule: 'attr-missing', message: 'expected attr "pdate" is missing' }],
      },
    }));

    it('an expected attr that is blank', testInstance({
      schema: ['title'],
      noteAttrs: { title: '' },
      expected: {
        errors: [],
        warnings: [{ rule: 'attr-missing', message: 'expected attr "title" is missing' }],
      },
    }));

  });

  describe('error', () => {

    it('a date that is not a date', testInstance({
      schema: ['pdate'],
      noteAttrs: { pdate: 'soon' },
      expected: {
        errors: [
          { rule: 'attr-type-mismatch', message: 'attr "pdate" ("soon") does not match type "date"' },
        ],
        warnings: [],
      },
    }));

    it('a timestamp that is not a timestamp', testInstance({
      schema: ['ctime'],
      noteAttrs: { ctime: 'soon' },
      expected: {
        errors: [
          {
            rule: 'attr-type-mismatch',
            message: 'attr "ctime" ("soon") does not match type "timestamp"',
          },
        ],
        warnings: [],
      },
    }));

    it('a value that matches no member of a union', testInstance({
      schema: ['related'],
      noteAttrs: { related: 3 },
      expected: {
        errors: [
          {
            rule: 'attr-type-mismatch',
            message: 'attr "related" (3) does not match type "string | wiki"',
          },
        ],
        warnings: [],
      },
    }));

  });

  describe('edge', () => {

    it('an attr with no declared type takes any value', testInstance({
      schema: ['rating'],
      noteAttrs: { rating: 5 },
      expected: { errors: [], warnings: [] },
    }));

    it('an attr outside the schema is not checked', testInstance({
      schema: [],
      noteAttrs: { pdate: 'soon' },
      expected: { errors: [], warnings: [] },
    }));

  });

});
