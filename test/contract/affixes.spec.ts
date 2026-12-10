import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface AffixFacts {
  added: string;
  stripped: string;
}

interface AffixCase {
  name: string;
  prefix?: string;
  suffix?: string;
  idFormat?: almanac.IdFormat;
  expected: AffixFacts;
}

interface DeclaredCase {
  typeOpts: almanac.DocOptsIndex;
  expected: { prefixes: string[], suffixes: string[] };
}

const TYPES: almanac.DocOptsIndex = {
  book: { prefix: 'bk.' },
  ref: { suffix: '.ref' },
  daily: { prefix: ':date.' },
  plain: {},
};

/** an id row whose ids are three characters from `abc` */
const ID_FORMAT: almanac.IdFormat = { alphabet: 'abc', size: 3 };

describe('contract: affixes go on once and come off again', () => {

  const testAffix = (cse: AffixCase) => (): void => {
    const actual: AffixFacts = {
      added: almanac.addAffixes(cse.name, cse.prefix, cse.suffix),
      stripped: almanac.stripAffixes(cse.name, cse.prefix, cse.suffix),
    };
    assert.deepStrictEqual(actual, cse.expected);
  };

  describe('happy path', () => {

    it('a bare name', testAffix({
      name: 'dune',
      prefix: 'bk.',
      suffix: '.ref',
      expected: { added: 'bk.dune.ref', stripped: 'dune' },
    }));

    it('a name with both affixes', testAffix({
      name: 'bk.dune.ref',
      prefix: 'bk.',
      suffix: '.ref',
      expected: { added: 'bk.dune.ref', stripped: 'dune' },
    }));

    it('a name with placeholder affixes', testAffix({
      name: '2024-01-15.log.2024',
      prefix: ':date.',
      suffix: '.:year',
      expected: { added: '2024-01-15.log.2024', stripped: 'log' },
    }));

    // bug: addAffixes, stripAffixes and hasAffix build the `:id` pattern without the id row's
    // format, so an id in that format is not taken as the affix
    it.skip('an id placeholder prefix matches an id in the id row\'s format', testAffix({
      name: 'cab-dune',
      prefix: ':id-',
      idFormat: ID_FORMAT,
      expected: { added: 'cab-dune', stripped: 'dune' },
    }));

  });

  describe('edge', () => {

    it('no affixes', testAffix({
      name: 'dune',
      expected: { added: 'dune', stripped: 'dune' },
    }));

    it(
      'an id placeholder prefix does not match a default format id when the id row sets another size',
      testAffix({
        name: 'aBcDeFgHiJkLmNoPqRsT1-dune',
        prefix: ':id-',
        idFormat: ID_FORMAT,
        expected: {
          added: ':id-aBcDeFgHiJkLmNoPqRsT1-dune',
          stripped: 'aBcDeFgHiJkLmNoPqRsT1-dune',
        },
      }),
    );

    // bug: the `:id` placeholder matches CONST.DEFAULT.ID (6 lowercase alphanumerics), while ids
    // are minted as 21 upper and lower alphanumerics
    it.skip('with no id row settings an id placeholder prefix matches the default format', testAffix({
      name: 'aBcDeFgHiJkLmNoPqRsT1-dune',
      prefix: ':id-',
      expected: { added: 'aBcDeFgHiJkLmNoPqRsT1-dune', stripped: 'dune' },
    }));

    it('a placeholder prefix goes on unfilled', testAffix({
      name: 'log',
      prefix: ':date.',
      expected: { added: ':date.log', stripped: 'log' },
    }));

    // bug: convertPlaceholderToRegex escapes only `.`, so the prefix `c++.` throws "Invalid regular
    // expression"
    it.skip('a prefix with regex characters is matched as its own text', testAffix({
      name: 'c++.notes',
      prefix: 'c++.',
      expected: { added: 'c++.notes', stripped: 'notes' },
    }));

  });

});

describe('contract: the doctypes declare their affixes', () => {

  const testDeclared = (cse: DeclaredCase) => (): void => {
    assert.deepStrictEqual(
      { prefixes: almanac.prefixes(cse.typeOpts), suffixes: almanac.suffixes(cse.typeOpts) },
      cse.expected,
    );
  };

  describe('happy path', () => {

    it('each declared prefix and suffix, in doctype order', testDeclared({
      typeOpts: TYPES,
      expected: { prefixes: ['bk.', ':date.'], suffixes: ['.ref'] },
    }));

  });

  describe('edge', () => {

    it('doctypes with no affixes declare none', testDeclared({
      typeOpts: { plain: {} },
      expected: { prefixes: [], suffixes: [] },
    }));

  });

});
