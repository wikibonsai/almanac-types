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

interface HasAffixCase {
  typeOpts?: almanac.DocOptsIndex;
  filename: string;
  idFormat?: almanac.IdFormat;
  expected: [string, string];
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
      added: almanac.addAffixes(cse.name, cse.prefix, cse.suffix, cse.idFormat),
      stripped: almanac.stripAffixes(cse.name, cse.prefix, cse.suffix, cse.idFormat),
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

    it('an id placeholder prefix matches an id in the id row\'s format', testAffix({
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

    it('with no id row settings an id placeholder prefix matches the default format', testAffix({
      name: 'aBcDeFgHiJkLmNoPqRsT1-dune',
      prefix: ':id-',
      expected: { added: 'aBcDeFgHiJkLmNoPqRsT1-dune', stripped: 'dune' },
    }));

    it('a placeholder prefix goes on unfilled', testAffix({
      name: 'log',
      prefix: ':date.',
      expected: { added: ':date.log', stripped: 'log' },
    }));

    it('a prefix with regex characters is matched as its own text', testAffix({
      name: 'c++.notes',
      prefix: 'c++.',
      expected: { added: 'c++.notes', stripped: 'notes' },
    }));

  });

  describe('error', () => {

    it('an id row with an invalid size throws naming the setting and its value', () => {
      assert.throws(
        () => almanac.addAffixes('dune', ':id-', undefined, { size: 0 }),
        { message: 'resolveIdFormat: id size 0 must be an integer above 0' },
      );
    });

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

describe('contract: a filename shows which affix it carries', () => {

  const testHasAffix = (cse: HasAffixCase) => (): void => {
    assert.deepStrictEqual(
      almanac.hasAffix(cse.typeOpts ?? TYPES, cse.filename, cse.idFormat),
      cse.expected,
    );
  };

  describe('happy path', () => {

    it('a prefix comes off the unfixed name', testHasAffix({
      filename: 'bk.dune',
      expected: ['dune', 'bk.dune'],
    }));

    it('a suffix comes off the unfixed name', testHasAffix({
      filename: 'dune.ref',
      expected: ['dune', 'dune.ref'],
    }));

    it('a placeholder prefix comes off by its pattern', testHasAffix({
      filename: '2024-01-15.log',
      expected: ['log', '2024-01-15.log'],
    }));

    it('an id placeholder prefix comes off an id in the id row\'s format', testHasAffix({
      typeOpts: { note: { prefix: ':id-' } },
      filename: 'cab-dune',
      idFormat: ID_FORMAT,
      expected: ['dune', 'cab-dune'],
    }));

    it('an id placeholder suffix comes off an id in the id row\'s format', testHasAffix({
      typeOpts: { note: { suffix: '-:id' } },
      filename: 'dune-cab',
      idFormat: ID_FORMAT,
      expected: ['dune', 'dune-cab'],
    }));

  });

  describe('edge', () => {

    it(
      'an id placeholder prefix leaves a default format id when the id row sets another size',
      testHasAffix({
        typeOpts: { note: { prefix: ':id-' } },
        filename: 'aBcDeFgHiJkLmNoPqRsT1-dune',
        idFormat: ID_FORMAT,
        expected: ['aBcDeFgHiJkLmNoPqRsT1-dune', 'aBcDeFgHiJkLmNoPqRsT1-dune'],
      }),
    );

    it(
      'with no id row settings an id placeholder prefix comes off a default format id',
      testHasAffix({
        typeOpts: { note: { prefix: ':id-' } },
        filename: 'aBcDeFgHiJkLmNoPqRsT1-dune',
        expected: ['dune', 'aBcDeFgHiJkLmNoPqRsT1-dune'],
      }),
    );

    it('a prefix goes before a suffix; only the prefix comes off', testHasAffix({
      filename: 'bk.dune.ref',
      expected: ['dune.ref', 'bk.dune.ref'],
    }));

    it('a placeholder suffix comes off by its pattern', testHasAffix({
      typeOpts: { log: { suffix: '.:year' } },
      filename: 'notes.2024',
      expected: ['notes', 'notes.2024'],
    }));

    it('no affix leaves the name as it is', testHasAffix({
      filename: 'dune',
      expected: ['dune', 'dune'],
    }));

    it('no doctypes leave the name as it is', testHasAffix({
      typeOpts: {},
      filename: 'bk.dune',
      expected: ['bk.dune', 'bk.dune'],
    }));

  });

  describe('error', () => {

    it('an id row with an invalid size throws naming the setting and its value', () => {
      assert.throws(
        () => almanac.hasAffix({ note: { prefix: ':id-' } }, 'dune', { size: 0 }),
        { message: 'resolveIdFormat: id size 0 must be an integer above 0' },
      );
    });

  });

});
