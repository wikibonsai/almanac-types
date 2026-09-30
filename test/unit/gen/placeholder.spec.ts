import assert from 'node:assert/strict';

import {
  convertPlaceholderToRegex,
  fillPlaceholderData,
  fillPlaceholderBody,
} from '../../../src/index';


describe('placeholder', () => {

  // a fixed local instant: 2020-01-05 09:03:07
  const date: Date = new Date(2020, 0, 5, 9, 3, 7);

  describe(':second', () => {

    it('fillPlaceholderData fills zero-padded seconds', () => {
      assert.strictEqual(
        fillPlaceholderData(':hour:minute:second', { date }),
        '090307',
      );
    });

    it('fillPlaceholderBody fills seconds (globally, trailing-letter guard)', () => {
      assert.strictEqual(
        fillPlaceholderBody(':second + :second', 'title', date),
        '07 + 07',
      );
      // ':seconds' has a trailing letter, so it stays literal
      assert.strictEqual(
        fillPlaceholderBody(':seconds', 'title', date),
        ':seconds',
      );
    });

    it('convertPlaceholderToRegex matches two digits', () => {
      const rgx: RegExp = convertPlaceholderToRegex(':second.', 'prefix');
      assert.strictEqual(rgx.test('07.note'), true);
      assert.strictEqual(rgx.test('7.note'), false);
    });

  });

  describe(':zettel', () => {

    it('fillPlaceholderData fills the 14-digit zettel timestamp', () => {
      assert.strictEqual(
        fillPlaceholderData(':zettel', { date }),
        '20200105090307',
      );
    });

    it('fillPlaceholderData fills a zettel prefix with separator', () => {
      assert.strictEqual(
        fillPlaceholderData(':zettel-note', { date }),
        '20200105090307-note',
      );
    });

    it('fillPlaceholderBody fills the zettel timestamp (trailing-letter guard)', () => {
      assert.strictEqual(
        fillPlaceholderBody('# :zettel', 'title', date),
        '# 20200105090307',
      );
      assert.strictEqual(
        fillPlaceholderBody(':zettels', 'title', date),
        ':zettels',
      );
    });

    it('convertPlaceholderToRegex matches exactly 14 digits', () => {
      const rgx: RegExp = convertPlaceholderToRegex(':zettel-', 'prefix');
      assert.strictEqual(rgx.test('20200105090307-note'), true);
      assert.strictEqual(rgx.test('2020010509030-note'), false);   // 13 digits
      assert.strictEqual(rgx.test('202001050903071-note'), false); // no separator after 14
    });

    it('recognition matches generation (round-trip)', () => {
      const filled: string = fillPlaceholderData(':zettel-', { date });
      const rgx: RegExp = convertPlaceholderToRegex(':zettel-', 'prefix');
      assert.strictEqual(rgx.test(filled + 'note'), true);
    });

  });

  describe('existing vocab regression', () => {

    it('composed date tokens still fill (12-digit zettel via composition)', () => {
      assert.strictEqual(
        fillPlaceholderData(':year:month:day:hour:minute', { date }),
        '202001050903',
      );
    });

    it(':date still fills hyphenated', () => {
      assert.strictEqual(fillPlaceholderData(':date', { date }), '2020-01-05');
    });

  });

});
