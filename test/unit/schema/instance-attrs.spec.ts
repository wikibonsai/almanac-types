import assert from 'node:assert/strict';

import { validateInstanceAttrs, validateSyncPairs } from '../../../src/lib/schema/validate';
import type { CheckResult } from '../../../src/lib/schema/validate';
import type { AttrTypeData } from '../../../src/lib/types';

interface ValueCase {
  type: string;
  value: unknown;
  expected: CheckResult;
}

interface InstanceCase {
  schema: string[];
  noteAttrs: Record<string, unknown>;
  expected: CheckResult;
}

const CLEAN: CheckResult = { errors: [], warnings: [] };

function mismatch(message: string): CheckResult {
  return { errors: [{ rule: 'attr-type-mismatch', message }], warnings: [] };
}

describe('validateInstanceAttrs against a doctype schema', () => {

  const ATTRS: AttrTypeData = {
    title: { type: 'string' },
    pdate: { type: 'date' },
    ctime: { type: 'timestamp' },
    related: { type: 'string | wiki' },
    rating: {},
  };

  const testInstance = (cse: InstanceCase) => (): void => {
    assert.deepStrictEqual(
      validateInstanceAttrs(cse.schema, ATTRS, cse.noteAttrs),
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
          {
            rule: 'attr-type-mismatch',
            message: 'attr "pdate" ("soon") does not match type "date"',
          },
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

describe('validateInstanceAttrs value types', () => {

  const testValue = (cse: ValueCase) => (): void => {
    assert.deepStrictEqual(
      validateInstanceAttrs(['a'], { a: { type: cse.type } }, { a: cse.value }),
      cse.expected,
    );
  };

  it('string takes text', testValue({
    type: 'string',
    value: 'x',
    expected: CLEAN,
  }));

  it('string rejects a number', testValue({
    type: 'string',
    value: 3,
    expected: mismatch('attr "a" (3) does not match type "string"'),
  }));

  it('wiki rejects a number', testValue({
    type: 'wiki',
    value: 3,
    expected: mismatch('attr "a" (3) does not match type "wiki"'),
  }));

  it('date takes a timestamp', testValue({
    type: 'date',
    value: '2026-01-02T03:04:05Z',
    expected: CLEAN,
  }));

  it('date rejects a number', testValue({
    type: 'date',
    value: 20260102,
    expected: mismatch('attr "a" (20260102) does not match type "date"'),
  }));

  it('timestamp takes a timestamp', testValue({
    type: 'timestamp',
    value: '2026-01-02T03:04:05Z',
    expected: CLEAN,
  }));

  it('timestamp rejects a number', testValue({
    type: 'timestamp',
    value: 20260102,
    expected: mismatch('attr "a" (20260102) does not match type "timestamp"'),
  }));

  it('an unknown type takes anything', testValue({
    type: 'color',
    value: 3,
    expected: CLEAN,
  }));

  it('null is missing', testValue({
    type: 'string',
    value: null,
    expected: {
      errors: [],
      warnings: [{ rule: 'attr-missing', message: 'expected attr "a" is missing' }],
    },
  }));

});

describe('validateSyncPairs rows', () => {

  it('a null row is skipped', () => {
    const attrData: AttrTypeData = { a: null } as unknown as AttrTypeData;
    assert.deepStrictEqual(validateSyncPairs(attrData), CLEAN);
  });

});
