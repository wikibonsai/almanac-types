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
  attrData: almanac.AttrTypeData;
  noteAttrs: Record<string, unknown>;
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

    it(
      'an id row whose nanoid alphabet is filename-safe punctuation at size 128 finds nothing',
      testCheck({
        attrData: { id: { type: 'string', compute: 'id', alphabet: '-_.()', size: 128 } },
        expected: { errors: [], warnings: [] },
      }),
    );

    it('an id row carrying every key an attrtype row takes finds nothing', testCheck({
      attrData: {
        id: {
          type: 'string',
          sync: 'id',
          compute: 'id',
          case: 'none',
          target: 'note',
          color: '#ffffff',
          directional: false,
          alphabet: 'abc',
          size: 3,
        },
      },
      expected: { errors: [], warnings: [] },
    }));

  });

  describe('edge', () => {

    it('a skipped id row check leaves the id row unread', testCheck({
      attrData: { id: { type: 'string', compute: 'id', size: 0 } },
      opts: { skip: ['id-row'] },
      expected: { errors: [], warnings: [] },
    }));

    it('an unknown key on an id row that does not compute an id is not an id setting', testCheck({
      attrData: { id: { type: 'string', lenght: 4 } as unknown as almanac.AttrType },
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

    it('an excluded attr that is an attrtype finds nothing', testCheck({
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

    it('a doctype attr given as a bare string that is not an attrtype', testCheck({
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

    it(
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

    it(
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

    it(
      'an id row whose nanoid alphabet holds characters a filename can\'t hold is an error naming them',
      testCheck({
        attrData: { id: { type: 'string', compute: 'id', alphabet: 'a/#|', size: 6 } },
        expected: {
          errors: [
            {
              rule: 'id-setting',
              message: 'id alphabet "a/#|" contains "/", "#", "|", invalid filename characters',
            },
          ],
          warnings: [],
        },
      }),
    );

    it(
      'an id row whose nanoid alphabet has one distinct character is an error, since every id would be the same',
      testCheck({
        attrData: { id: { type: 'string', compute: 'id', alphabet: 'a', size: 4 } },
        expected: {
          errors: [
            {
              rule: 'id-setting',
              message: 'id alphabet "a" must hold at least 2 distinct characters,'
                     + ' or every id is the same',
            },
          ],
          warnings: [],
        },
      }),
    );

    it(
      'an id row with a nanoid size over 128 is an error naming the setting and its value',
      testCheck({
        attrData: { id: { type: 'string', compute: 'id', size: 300 } },
        expected: {
          errors: [
            {
              rule: 'id-setting',
              message: 'id size 300 must be at most 128, so an id and a name fit in one filename',
            },
          ],
          warnings: [],
        },
      }),
    );

    it(
      'an id row with a key an id row does not take is an error naming the key and the keys it takes',
      testCheck({
        attrData: {
          id: { type: 'string', compute: 'id', lenght: 4 } as unknown as almanac.AttrType,
        },
        expected: {
          errors: [
            {
              rule: 'id-row-key',
              message: 'id row key "lenght" is not one an id row takes:'
                     + ' type, sync, compute, case, target, color, directional, alphabet, size',
            },
          ],
          warnings: [],
        },
      }),
    );

    it('each key an id row does not take is its own error, in the row\'s order', testCheck({
      attrData: {
        id: { compute: 'id', lenght: 4, alphabett: 'ab' } as unknown as almanac.AttrType,
      },
      expected: {
        errors: [
          {
            rule: 'id-row-key',
            message: 'id row key "lenght" is not one an id row takes:'
                   + ' type, sync, compute, case, target, color, directional, alphabet, size',
          },
          {
            rule: 'id-row-key',
            message: 'id row key "alphabett" is not one an id row takes:'
                   + ' type, sync, compute, case, target, color, directional, alphabet, size',
          },
        ],
        warnings: [],
      },
    }));

    it('a doctype prefix holding an invalid filename character', testCheck({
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

    it('a doctype suffix holding an invalid filename character', testCheck({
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

    it('a doctype stem holding an invalid filename character', testCheck({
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

    it('a colon that opens no placeholder token is an invalid filename character', testCheck({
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

    it('a field holding several invalid filename characters names the first', testCheck({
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

    it('a line break in a field is named by its escape', testCheck({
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

    it('each offending field of a doctype is its own error, in field order', testCheck({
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

// the per doc check; check() runs over the manifests alone
describe('contract: a doc\'s id text is checked against the id row\'s format', () => {

  const testInstance = (cse: InstanceCase) => (): void => {
    assert.deepStrictEqual(
      almanac.validateInstanceAttrs(cse.schema, cse.attrData, cse.noteAttrs),
      cse.expected,
    );
  };

  describe('happy path', () => {

    it('an id of the size in characters from the alphabet passes', testInstance({
      schema: ['id'],
      attrData: ID_ROW,
      noteAttrs: { id: 'cab' },
      expected: { errors: [], warnings: [] },
    }));

    it('an id is checked by its text, so a numeric looking id fits a digit alphabet', testInstance({
      schema: ['id'],
      attrData: { id: { type: 'string', alphabet: '0123456789', size: 3 } },
      noteAttrs: { id: '007' },
      expected: { errors: [], warnings: [] },
    }));

  });

  describe('edge', () => {

    it('with no id row the id text is not checked', testInstance({
      schema: ['id'],
      attrData: {},
      noteAttrs: { id: 'zzzz' },
      expected: { errors: [], warnings: [] },
    }));

    it('an id that is not text is reported by the type check, not the format check', testInstance({
      schema: ['id'],
      attrData: ID_ROW,
      noteAttrs: { id: 7 },
      expected: {
        errors: [
          { rule: 'attr-type-mismatch', message: 'attr "id" (7) does not match type "string"' },
        ],
        warnings: [],
      },
    }));

  });

  describe('warn', () => {

    it('an id holding a character outside the alphabet warns', testInstance({
      schema: ['id'],
      attrData: ID_ROW,
      noteAttrs: { id: 'abd' },
      expected: {
        errors: [],
        warnings: [
          {
            rule: 'id-format',
            message: 'id "abd" does not fit the id format: 3 characters from "abc"',
          },
        ],
      },
    }));

    it('an id of the wrong length warns', testInstance({
      schema: ['id'],
      attrData: ID_ROW,
      noteAttrs: { id: 'ab' },
      expected: {
        errors: [],
        warnings: [
          {
            rule: 'id-format',
            message: 'id "ab" does not fit the id format: 3 characters from "abc"',
          },
        ],
      },
    }));

    it('an id row with no settings checks against the default format', testInstance({
      schema: ['id'],
      attrData: { id: { type: 'string', compute: 'id' } },
      noteAttrs: { id: 'abc' },
      expected: {
        errors: [],
        warnings: [
          {
            rule: 'id-format',
            message: 'id "abc" does not fit the id format: 21 characters from'
                   + ' "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"',
          },
        ],
      },
    }));

  });

  describe('error', () => {

    it('an id row with an invalid size throws naming the setting and its value', () => {
      assert.throws(
        () => almanac.validateInstanceAttrs(
          ['id'],
          { id: { type: 'string', size: 0 } },
          { id: 'abc' },
        ),
        { message: 'resolveIdFormat: id size 0 must be an integer above 0' },
      );
    });

  });

});
