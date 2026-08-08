import assert from 'node:assert/strict';

import {
  DEFAULT_DOC_TOML,
  DEFAULT_ATTR_TOML,
  DEFAULT_DOCTYPES,
  DEFAULT_ATTRTYPES,
} from '../src/node';

// Proves the SINGLE-SOURCE path: the .toml files in src/default/ are the one source,
// fs-read in the node entry (no inlined copy to drift) — and parse.
describe('defaults (single source = src/default/*.toml)', () => {
  it('raw-imports the manifests as their string content', () => {
    assert.match(DEFAULT_ATTR_TOML, /^\s*antonym\s*=/m);
    assert.match(DEFAULT_DOC_TOML, /type_tree/);
  });

  it('parses attrtypes straight from the .toml — the map (attr name → type)', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const attrs = DEFAULT_ATTRTYPES as Record<string, any>;
    // `open` behavior bound via computed = "open"
    assert.strictEqual(attrs.open?.computed, 'open');
    // title carries its case (this edit only lived in the .toml — now it flows through)
    assert.strictEqual(attrs.title?.case, 'lower case');
    // pdate + ptime both present as distinct keys
    assert.ok('pdate' in attrs);
    assert.ok('ptime' in attrs);
  });

  it('parses doctypes straight from the .toml', () => {
    assert.ok((DEFAULT_DOCTYPES as any).types, 'doctypes parsed');
  });
});
