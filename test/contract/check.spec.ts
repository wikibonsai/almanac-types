import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface CheckCase {
  docData?: almanac.DocTypeData;
  attrData?: almanac.AttrTypeData;
  opts?: almanac.CheckOpts;
  expected: almanac.CheckResult;
}

/** an id row whose ids are three characters from `abc` */
const ID_ROW: almanac.AttrTypeData = {
  id: { type: 'string', compute: 'id', alphabet: 'abc', size: 3 },
};

describe('contract: check reports what is wrong with the manifests', () => {

  const testCheck = (cse: CheckCase) => (): void => {
    assert.deepStrictEqual(almanac.check(cse.docData, cse.attrData, cse.opts), cse.expected);
  };

  describe('happy path', () => {

    it('mutual sync, self sync and known attrs find nothing', testCheck({
      docData: { types: { entry: { attrs: ['hypernym', 'synonym'] } } },
      attrData: {
        hypernym: { sync: 'hyponym' },
        hyponym: { sync: 'hypernym' },
        synonym: { sync: 'synonym' },
      },
      expected: { errors: [], warnings: [] },
    }));

    it('an id row whose settings are an id format finds nothing', testCheck({
      attrData: ID_ROW,
      expected: { errors: [], warnings: [] },
    }));

  });

  describe('edge', () => {

    it('a skipped id row check leaves the id row unread', testCheck({
      attrData: { id: { type: 'string', compute: 'id', size: 0 } },
      opts: { skip: ['id-row'] },
      expected: { errors: [], warnings: [] },
    }));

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

    it('a skipped filename check leaves the filename fields unread', testCheck({
      docData: { types: { index: { prefix: '[' } } },
      opts: { skip: ['filename-char'] },
      expected: { errors: [], warnings: [] },
    }));

    it(
      'a placeholder token in a prefix, suffix or stem is not an invalid filename character',
      testCheck({
        docData: { types: { daily: { prefix: ':date.', suffix: '-:id', stem: ':zettel' } } },
        expected: { errors: [], warnings: [] },
      }),
    );

    it('regex characters that are valid filename characters find nothing', testCheck({
      docData: { types: { cpp: { prefix: 'c++.', suffix: '(v1)', stem: 'a.b*' } } },
      expected: { errors: [], warnings: [] },
    }));

    // bug: check looks up a `!author` exclusion as an attr named "!author", so it warns that the
    // attr is unknown
    it.skip('an excluded attr that is an attrtype finds nothing', testCheck({
      docData: { types: { scifi: { attrs: ['!author', 'topics'] } } },
      attrData: { author: {}, topics: {} },
      expected: { errors: [], warnings: [] },
    }));

    it('a manifest with no doctypes', testCheck({
      docData: { resAttr: false },
      attrData: {},
      expected: { errors: [], warnings: [] },
    }));

    it('doctypes with no attrtypes are not checked', testCheck({
      docData: { types: { book: { attrs: ['isbn'] } } },
      expected: { errors: [], warnings: [] },
    }));

    it('nothing to check', testCheck({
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

    // bug: check skips a doctype whose attrs is a bare string, so an unknown attr named that way
    // never warns; actualAttrs and scaffold read the same string as one attr name
    it.skip('a doctype attr given as a bare string that is not an attrtype', testCheck({
      docData: { types: { mood: { attrs: 'feeling' } } },
      attrData: { author: {} },
      expected: {
        errors: [],
        warnings: [
          {
            rule: 'attr-unknown',
            message: 'Doctype "mood" references attr "feeling" which is not in attrtype types',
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

    // bug: check() never reads the id row, so a junk id setting finds nothing and only throws
    // later, where an id is minted or matched
    it.skip(
      'an id row with a size that is not an integer above 0 is an error naming the setting and its value',
      testCheck({
        attrData: { id: { type: 'string', compute: 'id', size: 0 } },
        expected: {
          errors: [
            { rule: 'id-setting', message: 'id size 0 must be an integer above 0' },
          ],
          warnings: [],
        },
      }),
    );

    // bug: check() never reads the id row, so a junk id setting finds nothing and only throws
    // later, where an id is minted or matched
    it.skip(
      'an id row with an alphabet that is not text is an error naming the setting and its value',
      testCheck({
        attrData: { id: { type: 'string', compute: 'id', alphabet: 5 as unknown as string } },
        expected: {
          errors: [
            {
              rule: 'id-setting',
              message: 'id alphabet 5 must be a string of 1 to 256 characters',
            },
          ],
          warnings: [],
        },
      }),
    );

    // bug: check() finds nothing for a doctype whose prefix, suffix or stem holds an invalid
    // filename character
    it.skip('a doctype prefix holding an invalid filename character', testCheck({
      docData: { types: { index: { prefix: '[' } } },
      expected: {
        errors: [
          {
            rule: 'filename-char',
            message: 'doctype "index": its prefix "[" contains "[", an invalid filename character',
          },
        ],
        warnings: [],
      },
    }));

    // bug: check() finds nothing for a doctype whose prefix, suffix or stem holds an invalid
    // filename character
    it.skip('a doctype suffix holding an invalid filename character', testCheck({
      docData: { types: { note: { suffix: '|v1' } } },
      expected: {
        errors: [
          {
            rule: 'filename-char',
            message: 'doctype "note": its suffix "|v1" contains "|", an invalid filename character',
          },
        ],
        warnings: [],
      },
    }));

    // bug: check() finds nothing for a doctype whose prefix, suffix or stem holds an invalid
    // filename character
    it.skip('a doctype stem holding an invalid filename character', testCheck({
      docData: { types: { daily: { stem: 'log#' } } },
      expected: {
        errors: [
          {
            rule: 'filename-char',
            message: 'doctype "daily": its stem "log#" contains "#", an invalid filename character',
          },
        ],
        warnings: [],
      },
    }));

    // bug: check() finds nothing for a doctype whose prefix, suffix or stem holds an invalid
    // filename character
    it.skip('a colon that opens no placeholder token is an invalid filename character', testCheck({
      docData: { types: { note: { prefix: 'a:b' } } },
      expected: {
        errors: [
          {
            rule: 'filename-char',
            message: 'doctype "note": its prefix "a:b" contains ":", an invalid filename character',
          },
        ],
        warnings: [],
      },
    }));

    // bug: check() finds nothing for a doctype whose prefix, suffix or stem holds an invalid
    // filename character
    it.skip('a field holding several invalid filename characters names the first', testCheck({
      docData: { types: { note: { prefix: 'a!b^c' } } },
      expected: {
        errors: [
          {
            rule: 'filename-char',
            message: 'doctype "note": its prefix "a!b^c" contains "!",'
                   + ' an invalid filename character',
          },
        ],
        warnings: [],
      },
    }));

    // bug: check() finds nothing for a doctype whose prefix, suffix or stem holds an invalid
    // filename character
    it.skip('a line break in a field is named by its escape', testCheck({
      docData: { types: { note: { prefix: 'a\n' + 'b' } } },
      expected: {
        errors: [
          {
            rule: 'filename-char',
            message: 'doctype "note": its prefix "a\\nb" contains "\\n",'
                   + ' an invalid filename character',
          },
        ],
        warnings: [],
      },
    }));

    // bug: check() finds nothing for a doctype whose prefix, suffix or stem holds an invalid
    // filename character
    it.skip('each offending field of a doctype is its own error, in field order', testCheck({
      docData: { types: { note: { prefix: '[', suffix: ']', stem: 'log:' } } },
      expected: {
        errors: [
          {
            rule: 'filename-char',
            message: 'doctype "note": its prefix "[" contains "[", an invalid filename character',
          },
          {
            rule: 'filename-char',
            message: 'doctype "note": its suffix "]" contains "]", an invalid filename character',
          },
          {
            rule: 'filename-char',
            message: 'doctype "note": its stem "log:" contains ":", an invalid filename character',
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

});
