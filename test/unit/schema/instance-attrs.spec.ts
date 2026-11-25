import assert from 'node:assert/strict';

import { validateInstanceAttrs, validateSyncPairs } from '../../../src/lib/schema/validate';
import type { CheckResult } from '../../../src/lib/schema/validate';
import type { AttrTypeData } from '../../../src/lib/types';

interface ValueCase {
  type: string;
  value: unknown;
  expected: CheckResult;
}

const CLEAN: CheckResult = { errors: [], warnings: [] };

function mismatch(message: string): CheckResult {
  return { errors: [{ rule: 'attr-type-mismatch', message }], warnings: [] };
}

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
