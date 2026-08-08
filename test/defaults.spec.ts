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
    assert.match(DEFAULT_ATTR_TOML, /types = \[/);
    assert.match(DEFAULT_DOC_TOML, /type_tree/);
  });

  it('parses attrtypes straight from the .toml — reconciled (no drift copy)', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const types: any[] = (DEFAULT_ATTRTYPES as any).types;
    const named = (n: string): any[] => types.filter((t) => t.name === n);
    // `open` behavior bound via computed = "open"
    assert.strictEqual(named('open')[0]?.computed, 'open');
    // title carries its case (this edit only lived in the .toml — now it flows through)
    assert.strictEqual(named('title')[0]?.case, 'lower case');
    // pdate no longer duplicated; ptime restored
    assert.strictEqual(named('pdate').length, 1);
    assert.strictEqual(named('ptime').length, 1);
  });

  it('parses doctypes straight from the .toml', () => {
    assert.ok((DEFAULT_DOCTYPES as any).types, 'doctypes parsed');
  });
});
