import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface PadCase {
  num: number;
  expected: string;
}

interface RegexCase {
  str: string;
  kind: 'prefix' | 'suffix';
  idFormat?: almanac.IdFormat;
  /** each candidate filename and whether the regex matches it */
  expected: Record<string, boolean>;
}

interface FillDataCase {
  str: string;
  data: almanac.PlaceholderData;
  expected: string;
}

interface FillBodyCase {
  body: string;
  title: string;
  expected: string;
}

const NOW: Date = new Date(2026, 0, 2, 3, 4, 5);

describe('contract: placeholders fill filenames and bodies, and match as patterns', () => {

  describe('padZero()', () => {

    const testPad = (cse: PadCase) => (): void => {
      assert.strictEqual(almanac.padZero(cse.num), cse.expected);
    };

    describe('happy path', () => {

      it('a single digit gains a leading zero', testPad({
        num: 7,
        expected: '07',
      }));

    });

    describe('edge', () => {

      it('zero gains a leading zero', testPad({
        num: 0,
        expected: '00',
      }));

      it('two digits stay as they are', testPad({
        num: 10,
        expected: '10',
      }));

    });

  });

  describe('convertPlaceholderToRegex()', () => {

    const testRegex = (cse: RegexCase) => (): void => {
      const rgx: RegExp = almanac.convertPlaceholderToRegex(cse.str, cse.kind, cse.idFormat);
      const actual: Record<string, boolean> = {};
      for (const filename of Object.keys(cse.expected)) { actual[filename] = rgx.test(filename); }
      assert.deepStrictEqual(actual, cse.expected);
    };

    describe('happy path', () => {

      it('a date prefix matches a dated name at its start only', testRegex({
        str: ':date.',
        kind: 'prefix',
        expected: {
          '2024-01-15.log': true,
          'log.2024-01-15.': false,
        },
      }));

      it('a year suffix matches at the end only', testRegex({
        str: '.:year',
        kind: 'suffix',
        expected: {
          'log.2024': true,
          '.2024.log': false,
        },
      }));

      // bug: the `:id` placeholder matches CONST.DEFAULT.ID (6 lowercase alphanumerics), while ids
      // are minted as 21 upper and lower alphanumerics
      it.skip('an id matches the default id alphabet at the default size', testRegex({
        str: ':id.',
        kind: 'prefix',
        expected: {
          'aBcDeFgHiJkLmNoPqRsT1.note': true,
          'aBcDeFgHiJkLmNoPqRs_1.note': false,
          'abc123.note': false,
        },
      }));

      it('a zettel matches fourteen digits and no more', testRegex({
        str: ':zettel.',
        kind: 'prefix',
        expected: {
          '20260102030405.note': true,
          '202601020304056.note': false,
        },
      }));

    });

    describe('edge', () => {

      it('an id matches a custom alphabet at a custom size', testRegex({
        str: ':id',
        kind: 'prefix',
        idFormat: { alphabet: 'ab', size: 3 },
        expected: {
          'aba': true,
          'abc': false,
        },
      }));

      // bug: the `:id` alphabet goes into a regex character class unescaped, so `-`, `]`, `\` and
      // `^` break the pattern
      it.skip('an id from an alphabet holding - and _ matches those characters', testRegex({
        str: ':id',
        kind: 'prefix',
        idFormat: { alphabet: 'a-_', size: 3 },
        expected: {
          'a-_': true,
          '_-a': true,
          'abc': false,
        },
      }));

      // bug: the `:id` alphabet goes into a regex character class unescaped, so `-`, `]`, `\` and
      // `^` break the pattern
      it.skip('an id from an alphabet holding ], \\ and ^ matches those characters', testRegex({
        str: ':id',
        kind: 'prefix',
        idFormat: { alphabet: ']\\^', size: 3 },
        expected: {
          ']\\^': true,
          'abc': false,
        },
      }));

      it('the year, month, day, hour, minute and second each match their digits', testRegex({
        str: ':year:month:day:hour:minute:second',
        kind: 'prefix',
        expected: {
          '20260102030405': true,
          '2026010203040': false,
        },
      }));

      it('a dot matches only a dot', testRegex({
        str: 'bk.',
        kind: 'prefix',
        expected: {
          'bk.dune': true,
          'bkxdune': false,
        },
      }));

      // bug: convertPlaceholderToRegex escapes only `.`, so the prefix `c++.` throws "Invalid
      // regular expression"
      it.skip('regex characters that would not compile match as their own text', testRegex({
        str: 'c++.',
        kind: 'prefix',
        expected: {
          'c++.notes': true,
          'cc.notes': false,
        },
      }));

      // bug: convertPlaceholderToRegex escapes only `.`, so the prefix `(x) ` matches as a regex
      // group
      it.skip('a parenthesis pair matches as its own text, not as a group', testRegex({
        str: '(x) ',
        kind: 'prefix',
        expected: {
          '(x) note': true,
          'x note': false,
        },
      }));

    });

    describe('error', () => {

      // bug: an id setting nanoid cannot mint from (`size = 0`) is not checked, so the `:id`
      // pattern is built from it instead of throwing
      it.skip('an id size of 0 throws naming the setting and its value', () => {
        assert.throws(
          () => almanac.convertPlaceholderToRegex(':id', 'prefix', { size: 0 }),
          { message: 'resolveIdFormat: id size 0 must be an integer above 0' },
        );
      });

    });

  });

  describe('fillPlaceholderData()', () => {

    const testFillData = (cse: FillDataCase) => (): void => {
      assert.strictEqual(almanac.fillPlaceholderData(cse.str, cse.data), cse.expected);
    };

    describe('happy path', () => {

      it('each token fills from the data', testFillData({
        str: ':id-:zettel-:date-:year-:month-:day-:hour-:minute-:second',
        data: { id: 'abc', date: NOW },
        expected: 'abc-20260102030405-2026-01-02-2026-01-02-03-04-05',
      }));

    });

    describe('edge', () => {

      it('a token used twice fills only the first time', testFillData({
        str: ':date.:date',
        data: { date: NOW },
        expected: '2026-01-02.:date',
      }));

      it('with no id, the id token fills with nothing', testFillData({
        str: ':id.note',
        data: { date: NOW },
        expected: '.note',
      }));

      it('text with no tokens stays as it is', testFillData({
        str: 'bk.dune',
        data: { id: 'abc', date: NOW },
        expected: 'bk.dune',
      }));

    });

    describe('error', () => {

      // bug: an invalid date is not checked, so it fills NaN into the text instead of throwing
      it.skip('an invalid date throws', () => {
        assert.throws(
          () => almanac.fillPlaceholderData(':zettel', { date: new Date(NaN) }),
          /^Error: fillPlaceholderData: invalid date$/,
        );
      });

    });

  });

  describe('fillPlaceholderBody()', () => {

    const testFillBody = (cse: FillBodyCase) => (): void => {
      assert.strictEqual(almanac.fillPlaceholderBody(cse.body, cse.title, NOW), cse.expected);
    };

    describe('happy path', () => {

      it('the title and the date tokens fill', testFillBody({
        body: '# :title\n'
            + ':zettel :date :year-:month-:day :hour.:minute.:second\n',
        title: 'Dune',
        expected: '# Dune\n'
                + '20260102030405 2026-01-02 2026-01-02 03.04.05\n',
      }));

      it('every occurrence of a token fills', testFillBody({
        body: ':title, :date; :title, :date\n',
        title: 'Dune',
        expected: 'Dune, 2026-01-02; Dune, 2026-01-02\n',
      }));

    });

    describe('edge', () => {

      it('titlecase stays as written', testFillBody({
        body: ':titlecase\n',
        title: 'Dune',
        expected: ':titlecase\n',
      }));

      it('the id token stays for the write layer', testFillBody({
        body: ':id\n',
        title: 'Dune',
        expected: ':id\n',
      }));

      it('a title holding dollar signs goes in as written', testFillBody({
        body: '# :title\n',
        title: '$& $1',
        expected: '# $& $1\n',
      }));

      // bug: the title fills first, so a date token inside the title fills too ("Plan B:second try"
      // becomes "Plan B05 try")
      it.skip('a title holding a placeholder token goes in as written', testFillBody({
        body: '# :title\n',
        title: 'Plan B:second try',
        expected: '# Plan B:second try\n',
      }));

    });

    describe('error', () => {

      // bug: an invalid date is not checked, so it fills NaN into the text instead of throwing
      it.skip('an invalid date throws', () => {
        assert.throws(
          () => almanac.fillPlaceholderBody(':date\n', 'Dune', new Date(NaN)),
          /^Error: fillPlaceholderBody: invalid date$/,
        );
      });

    });

  });

});
