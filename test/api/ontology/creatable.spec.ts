import assert from 'node:assert/strict';

import type * as kernel from '@wikibonsai/kernel-contract';

import { isCreatable } from '../../../src/index';
import type { DocOpts } from '../../../src/index';


interface IsCreatableCase {
  state: kernel.Of<typeof kernel.TERM.ABSTRACT.NODE.STATE>;
  expected: boolean;
}

// isCreatable v0: behaviour-preserving, state-only. zombie|void are creatable
// (offer "click to create"); live is not (a document already backs it). The
// doctype param is accepted but IGNORED (the seam for v2 doctype-aware policy).
describe('creatable', () => {

  const testIsCreatable = (cse: IsCreatableCase) => (): void => {
    assert.strictEqual(isCreatable(cse.state), cse.expected);
  };

  it('zombie is creatable (referenced elsewhere, no file yet)', testIsCreatable({
    state: 'zombie',
    expected: true,
  }));

  it('void is creatable (bare string, nothing behind it in the index)', testIsCreatable({
    state: 'void',
    expected: true,
  }));

  it('live is NOT creatable (a document already backs it)', testIsCreatable({
    state: 'live',
    expected: false,
  }));

  it('accepts but ignores the doctype param (v0 seam for v2 policy)', () => {
    const docOpts: DocOpts = { path: 'entries/', pfx: 't.' } as unknown as DocOpts;
    assert.strictEqual(isCreatable('zombie', docOpts), true);
    assert.strictEqual(isCreatable('live', docOpts), false);
  });

});
