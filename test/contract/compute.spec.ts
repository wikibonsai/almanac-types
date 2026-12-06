import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface ComputeCase {
  attrTypes: almanac.AttrTypeData;
  ctx: almanac.ComputeContext;
  computes?: Readonly<Record<string, almanac.ComputeFn>>;
  expected: Record<string, string>;
}

interface AffixFacts {
  added: string;
  stripped: string;
}

interface AffixCase {
  name: string;
  prefix?: string;
  suffix?: string;
  expected: AffixFacts;
}

const NOW: Date = new Date(2026, 0, 2, 3, 4, 5);
const STAMP: string = almanac.formatTimestamp(NOW);

describe('contract: compute gives a value to each attr the registry covers', () => {

  const testCompute = (cse: ComputeCase) => (): void => {
    assert.deepStrictEqual(almanac.compute(cse.attrTypes, cse.ctx, cse.computes), cse.expected);
  };

  describe('success', () => {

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

  describe('error', () => {

    it('an invalid date throws', () => {
      assert.throws(
        () => almanac.compute({ born: { compute: 'created' } }, { date: new Date(NaN) }),
        { message: 'compute: invalid date' },
      );
    });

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

  });

});

describe('contract: affixes go on once and come off again', () => {

  const testAffix = (cse: AffixCase) => (): void => {
    const actual: AffixFacts = {
      added: almanac.addAffixes(cse.name, cse.prefix, cse.suffix),
      stripped: almanac.stripAffixes(cse.name, cse.prefix, cse.suffix),
    };
    assert.deepStrictEqual(actual, cse.expected);
  };

  it('success: a bare name', testAffix({
    name: 'dune',
    prefix: 'bk.',
    suffix: '.ref',
    expected: { added: 'bk.dune.ref', stripped: 'dune' },
  }));

  it('success: a name with both affixes', testAffix({
    name: 'bk.dune.ref',
    prefix: 'bk.',
    suffix: '.ref',
    expected: { added: 'bk.dune.ref', stripped: 'dune' },
  }));

  it('success: a name with placeholder affixes', testAffix({
    name: '2024-01-15.log.2024',
    prefix: ':date.',
    suffix: '.:year',
    expected: { added: '2024-01-15.log.2024', stripped: 'log' },
  }));

  it('edge: no affixes', testAffix({
    name: 'dune',
    expected: { added: 'dune', stripped: 'dune' },
  }));

});
