import assert from 'node:assert/strict';

import { isCreatable } from '../../src/index';
import type { DocOpts } from '../../src/index';

// isCreatable v0 — behaviour-preserving, state-only. zombie|void are creatable
// (offer "click to create"); live is not (a document already backs it). The
// doctype param is accepted but IGNORED — the seam for v2 doctype-aware policy.
describe('isCreatable (v0: state-only)', () => {

  it('zombie is creatable (referenced elsewhere, no file yet)', () => {
    assert.strictEqual(isCreatable('zombie'), true);
  });

  it('void is creatable (bare string, nothing behind it in the index)', () => {
    assert.strictEqual(isCreatable('void'), true);
  });

  it('live is NOT creatable (a document already backs it)', () => {
    assert.strictEqual(isCreatable('live'), false);
  });

  it('accepts but ignores the doctype param (v0 seam for v2 policy)', () => {
    const docOpts: DocOpts = { path: 'entries/', pfx: 't.' } as unknown as DocOpts;
    assert.strictEqual(isCreatable('zombie', docOpts), true);
    assert.strictEqual(isCreatable('live', docOpts), false);
  });

});
