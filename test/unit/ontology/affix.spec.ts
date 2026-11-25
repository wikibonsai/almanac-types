import assert from 'node:assert/strict';

import { addAffixes, hasAffix, stripAffixes } from '../../../src/lib/ontology/affix';

describe('affix', () => {

  it('hasAffix: a placeholder suffix', () => {
    assert.deepStrictEqual(
      hasAffix({ log: { suffix: '.:date' } }, 'run.2024-01-15'),
      ['run', 'run.2024-01-15'],
    );
  });

  it('addAffixes: a placeholder suffix already there', () => {
    assert.strictEqual(addAffixes('run.2024-01-15', undefined, '.:date'), 'run.2024-01-15');
  });

  it('stripAffixes: a suffix that also occurs mid-name comes off the end alone', () => {
    assert.strictEqual(stripAffixes('a.rev.b.rev', undefined, '.rev'), 'a.rev.b');
  });

});
