import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface ComputeCase {
  attrTypes: almanac.AttrTypeData;
  ctx: almanac.ComputeContext;
  computes?: Readonly<Record<string, almanac.ComputeFn>>;
  expected: Record<string, string>;
}

interface ComputeShapeCase {
  attrTypes: almanac.AttrTypeData;
  expected: Record<string, RegExp>;
}

interface GenerateIdCase {
  format?: almanac.IdFormat;
  expected: string | RegExp;
}

interface ComputeErrorCase {
  attrTypes: almanac.AttrTypeData;
  ctx: almanac.ComputeContext;
  message: string;
}

interface ResolveIdFormatCase {
  settings?: almanac.IdFormat | almanac.AttrType;
  expected: almanac.ResolvedIdFormat;
}

interface ResolveIdFormatErrorCase {
  settings: almanac.IdFormat;
  message: string | RegExp;
}

interface FitsIdFormatCase {
  text: string;
  format: almanac.ResolvedIdFormat;
  expected: boolean;
}

interface FormatCase {
  tz: string;
  format: string;
  expected: string;
}

interface TimestampCase {
  tz: string;
  expected: string;
}

interface OpenKeyCase {
  attrTypes: almanac.AttrTypeData;
  expected: string;
}

const NOW: Date = new Date(2026, 0, 2, 3, 4, 5);
const STAMP: string = almanac.formatTimestamp(NOW);

/** one instant, read in whichever zone a case sets: 2026-01-02 03:04:05.006 utc */
const AT: Date = new Date(Date.UTC(2026, 0, 2, 3, 4, 5, 6));

/** the default id alphabet is upper and lower alphanumerics */
const ID_21: RegExp = /^[A-Za-z0-9]{21}$/;
const DEFAULT_ALPHABET: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

describe('contract: compute gives a value to each attr the registry covers', () => {

  const testCompute = (cse: ComputeCase) => (): void => {
    assert.deepStrictEqual(almanac.compute(cse.attrTypes, cse.ctx, cse.computes), cse.expected);
  };

  // a minted id is random, so its shape is what holds
  const testComputeShape = (cse: ComputeShapeCase) => (): void => {
    const values: Record<string, string> = almanac.compute(cse.attrTypes, {});
    const shapes: Record<string, RegExp | string> = {};
    for (const [key, value] of Object.entries(values)) {
      shapes[key] = (cse.expected[key] !== undefined) && cse.expected[key].test(value)
                  ? cse.expected[key]
                  : value;
    }
    assert.deepStrictEqual(shapes, cse.expected);
  };

  describe('happy path', () => {

    it('the registry passed picks the attrs', testCompute({
      attrTypes: { born: { compute: 'created' }, saved: { compute: 'modified' } },
      ctx: { date: NOW },
      computes: { modified: almanac.DEFAULT_COMPUTES.modified },
      expected: { saved: STAMP },
    }));

    it('a registered compute of one\'s own', testCompute({
      attrTypes: { greeting: { compute: 'shout' }, born: { compute: 'created' } },
      ctx: { date: NOW },
      computes: { ...almanac.DEFAULT_COMPUTES, shout: () => 'HI' },
      expected: { greeting: 'HI', born: STAMP },
    }));

    it('no attrtypes means the default ones', testCompute({
      attrTypes: {},
      ctx: { date: NOW },
      computes: {
        created: almanac.DEFAULT_COMPUTES.created,
        modified: almanac.DEFAULT_COMPUTES.modified,
        viewed: almanac.DEFAULT_COMPUTES.viewed,
      },
      expected: { ctime: STAMP, mtime: STAMP, vtime: STAMP },
    }));

    it('a row\'s own keys steer its compute', testCompute({
      attrTypes: { id: { compute: 'id', size: 4, alphabet: 'a' } },
      ctx: {},
      expected: { id: 'aaaa' },
    }));

  });

  describe('edge', () => {

    it('with no date, the timestamps are left out', testCompute({
      attrTypes: { born: { compute: 'created' }, id: { compute: 'id', size: 2, alphabet: 'a' } },
      ctx: {},
      expected: { id: 'aa' },
    }));

    it('a compute nobody registered is left out', testCompute({
      attrTypes: { a: { compute: 'nope' }, b: { compute: 'open' } },
      ctx: { date: NOW },
      expected: {},
    }));

    it(
      'an id row with no settings mints from the default alphabet at the default size',
      testComputeShape({
        attrTypes: { id: { compute: 'id' } },
        expected: { id: ID_21 },
      }),
    );

  });

  describe('error', () => {

    const testComputeError = (cse: ComputeErrorCase) => (): void => {
      assert.throws(() => almanac.compute(cse.attrTypes, cse.ctx), { message: cse.message });
    };

    it('an invalid date throws', testComputeError({
      attrTypes: { born: { compute: 'created' } },
      ctx: { date: new Date(NaN) },
      message: 'compute: invalid date',
    }));

    it(
      'an id row whose alphabet is not text throws naming the setting and its value',
      testComputeError({
        attrTypes: { id: { compute: 'id', alphabet: 5 as unknown as string } },
        ctx: {},
        message: 'resolveIdFormat: id alphabet 5 must be a string of 1 to 256 characters',
      }),
    );

    it('an id row whose size is text throws naming the setting and its value', testComputeError({
      attrTypes: { id: { compute: 'id', size: '12' as unknown as number } },
      ctx: {},
      message: 'resolveIdFormat: id size "12" must be an integer above 0',
    }));

  });

});

describe('contract: an id is minted from an alphabet at a size', () => {

  const testGenerateId = (cse: GenerateIdCase) => (): void => {
    const id: string = almanac.generateId(cse.format);
    const actual: string | RegExp = (cse.expected instanceof RegExp) && cse.expected.test(id)
                                  ? cse.expected
                                  : id;
    assert.deepStrictEqual(actual, cse.expected);
  };

  describe('happy path', () => {

    it('with no format, 21 characters from the default alphabet', testGenerateId({
      expected: ID_21,
    }));

    it('a custom alphabet and size', testGenerateId({
      format: { alphabet: 'x', size: 3 },
      expected: 'xxx',
    }));

  });

  describe('edge', () => {

    it('an empty alphabet means the default alphabet, at the size given', testGenerateId({
      format: { alphabet: '', size: 5 },
      expected: /^[A-Za-z0-9]{5}$/,
    }));

  });

  describe('error', () => {

    it('a size of 0 throws naming the setting and its value', () => {
      assert.throws(
        () => almanac.generateId({ size: 0 }),
        { message: 'resolveIdFormat: id size 0 must be an integer above 0' },
      );
    });

  });

});

describe('contract: an id format resolves from the id row, with one default', () => {

  const testResolve = (cse: ResolveIdFormatCase) => (): void => {
    assert.deepStrictEqual(almanac.resolveIdFormat(cse.settings), cse.expected);
  };

  describe('happy path', () => {

    it('no settings give the default alphabet at the default size', testResolve({
      expected: { alphabet: DEFAULT_ALPHABET, size: 21 },
    }));

    it('an alphabet and a size are taken as given', testResolve({
      settings: { alphabet: 'abc', size: 4 },
      expected: { alphabet: 'abc', size: 4 },
    }));

    it('the id attrtype row is the settings', testResolve({
      settings: { type: 'string', compute: 'id', alphabet: 'abc', size: 4 },
      expected: { alphabet: 'abc', size: 4 },
    }));

  });

  describe('edge', () => {

    it('a size alone takes the default alphabet', testResolve({
      settings: { size: 8 },
      expected: { alphabet: DEFAULT_ALPHABET, size: 8 },
    }));

    it('an alphabet alone takes the default size', testResolve({
      settings: { alphabet: 'abc' },
      expected: { alphabet: 'abc', size: 21 },
    }));

    it('an empty alphabet takes the default alphabet', testResolve({
      settings: { alphabet: '', size: 8 },
      expected: { alphabet: DEFAULT_ALPHABET, size: 8 },
    }));

    it('an alphabet of 256 characters is accepted', testResolve({
      settings: { alphabet: 'x'.repeat(256) },
      expected: { alphabet: 'x'.repeat(256), size: 21 },
    }));

  });

  describe('error', () => {

    const testResolveError = (cse: ResolveIdFormatErrorCase) => (): void => {
      assert.throws(() => almanac.resolveIdFormat(cse.settings), { message: cse.message });
    };

    it('an alphabet over 256 characters throws naming the setting', testResolveError({
      settings: { alphabet: 'x'.repeat(257) },
      message: /^resolveIdFormat: id alphabet "x{257}" must be a string of 1 to 256 characters$/,
    }));

    it('an alphabet that is not text throws naming the setting and its value', testResolveError({
      settings: { alphabet: 5 as unknown as string },
      message: 'resolveIdFormat: id alphabet 5 must be a string of 1 to 256 characters',
    }));

    it('a size that is text throws naming the setting and its value', testResolveError({
      settings: { size: '12' as unknown as number },
      message: 'resolveIdFormat: id size "12" must be an integer above 0',
    }));

    it('a size that is not an integer throws naming the setting and its value', testResolveError({
      settings: { size: 2.5 },
      message: 'resolveIdFormat: id size 2.5 must be an integer above 0',
    }));

    it('a negative size throws naming the setting and its value', testResolveError({
      settings: { size: -1 },
      message: 'resolveIdFormat: id size -1 must be an integer above 0',
    }));

  });

});

describe('contract: an id fits a format by its text, size characters from the alphabet', () => {

  const testFits = (cse: FitsIdFormatCase) => (): void => {
    assert.strictEqual(almanac.fitsIdFormat(cse.text, cse.format), cse.expected);
  };

  describe('happy path', () => {

    it('an id of the size in characters from the alphabet fits', testFits({
      text: 'cab',
      format: { alphabet: 'abc', size: 3 },
      expected: true,
    }));

    it('an id is checked by its text, so a numeric looking id fits a digit alphabet', testFits({
      text: '007',
      format: { alphabet: '0123456789', size: 3 },
      expected: true,
    }));

  });

  describe('edge', () => {

    it('a character outside the alphabet does not fit', testFits({
      text: 'abd',
      format: { alphabet: 'abc', size: 3 },
      expected: false,
    }));

    it('a shorter id does not fit', testFits({
      text: 'ab',
      format: { alphabet: 'abc', size: 3 },
      expected: false,
    }));

    it('a longer id does not fit', testFits({
      text: 'abca',
      format: { alphabet: 'abc', size: 3 },
      expected: false,
    }));

    it('an empty id does not fit', testFits({
      text: '',
      format: { alphabet: 'abc', size: 3 },
      expected: false,
    }));

  });

});

describe('contract: a date formats in local time', () => {

  // the zone is process wide, so each case sets it and puts the old one back
  const inZone = (tz: string, format: (date: Date) => string): string => {
    const was: string | undefined = process.env.TZ;
    process.env.TZ = tz;
    try {
      return format(AT);
    } finally {
      if (was === undefined) { delete process.env.TZ; } else { process.env.TZ = was; }
    }
  };

  const testFormat = (cse: FormatCase) => (): void => {
    const actual: string = inZone(
      cse.tz,
      (date: Date): string => almanac.formatDateTime(date, cse.format),
    );
    assert.strictEqual(actual, cse.expected);
  };

  const testTimestamp = (cse: TimestampCase) => (): void => {
    assert.strictEqual(inZone(cse.tz, almanac.formatTimestamp), cse.expected);
  };

  describe('formatDateTime()', () => {

    describe('happy path', () => {

      it('each token fills from local time, zero padded', testFormat({
        tz: 'Asia/Kolkata',
        format: 'YYYY-MM-DD HH:mm:ss.SSS',
        expected: '2026-01-02 08:34:05.006',
      }));

      it('Z writes an offset east of utc with a colon', testFormat({
        tz: 'Asia/Kolkata',
        format: 'Z',
        expected: '+05:30',
      }));

    });

    describe('edge', () => {

      it('Z writes an offset west of utc with a minus', testFormat({
        tz: 'America/Bogota',
        format: 'YYYY-MM-DD HH:mm Z',
        expected: '2026-01-01 22:04 -05:00',
      }));

      it('ZZ writes the offset with no colon', testFormat({
        tz: 'Asia/Kolkata',
        format: 'ZZ',
        expected: '+0530',
      }));

      it('other characters pass through', testFormat({
        tz: 'Asia/Kolkata',
        format: '[at] YYYY/MM/DD',
        expected: '[at] 2026/01/02',
      }));

    });

    describe('error', () => {

      it('an invalid date throws', () => {
        assert.throws(
          () => almanac.formatDateTime(new Date(NaN), 'YYYY-MM-DD'),
          /^Error: formatDateTime: invalid date$/,
        );
      });

    });

  });

  describe('formatTimestamp()', () => {

    describe('happy path', () => {

      it('the canonical caml timestamp, offset included', testTimestamp({
        tz: 'Asia/Kolkata',
        expected: '2026-01-02 08:34:05 +05:30',
      }));

    });

    describe('edge', () => {

      it('utc writes a zero offset with a plus', testTimestamp({
        tz: 'UTC',
        expected: '2026-01-02 03:04:05 +00:00',
      }));

    });

    describe('error', () => {

      it('an invalid date throws', () => {
        assert.throws(
          () => almanac.formatTimestamp(new Date(NaN)),
          /^Error: formatDateTime: invalid date$/,
        );
      });

    });

  });

});

describe('contract: one attr carries the open behavior', () => {

  const testOpenKey = (cse: OpenKeyCase) => (): void => {
    assert.strictEqual(almanac.openAttrKey(cse.attrTypes), cse.expected);
  };

  describe('happy path', () => {

    it('the attr whose compute is open', testOpenKey({
      attrTypes: { link: { compute: 'open' }, ctime: { compute: 'created' } },
      expected: 'link',
    }));

    it('the default attrtypes bind open to open', testOpenKey({
      attrTypes: almanac.DEFAULT_ATTRTYPES,
      expected: 'open',
    }));

  });

  describe('edge', () => {

    it('no attr bound to open is the empty string', testOpenKey({
      attrTypes: { ctime: { compute: 'created' } },
      expected: '',
    }));

    it('two attrs bound to open; the first in key order', testOpenKey({
      attrTypes: { a: { compute: 'open' }, b: { compute: 'open' } },
      expected: 'a',
    }));

  });

});
