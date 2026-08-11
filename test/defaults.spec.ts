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
    // `open` behavior bound via compute = "open"
    assert.strictEqual(attrs.open?.compute, 'open');
    // title carries its case (this edit only lived in the .toml — now it flows through)
    assert.strictEqual(attrs.title?.case, 'lower case');
    // pdate + ptime both present as distinct keys
    assert.ok('pdate' in attrs);
    assert.ok('ptime' in attrs);
  });

  it('parses doctypes straight from the .toml', () => {
    assert.ok((DEFAULT_DOCTYPES as any).types, 'doctypes parsed');
  });

  it('ships a daily-note doctype whose filename is the bare YYYY-MM-DD date', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const types = (DEFAULT_DOCTYPES as any).types as Record<string, any>;
    assert.ok(types['daily-note'], 'daily-note doctype present');
    // the date IS the base name — no affixes decorating it, so the filename
    // comes out as exactly YYYY-MM-DD (consumers pass the date as the name)
    assert.strictEqual(types['daily-note'].prefix, undefined);
    assert.strictEqual(types['daily-note'].suffix, undefined);
    assert.ok(types['daily-note'].path, 'daily-note has a home path');
    // and it appears in the type tree
    const tree: string = DEFAULT_DOC_TOML.match(/type_tree = """([\s\S]*?)"""/)?.[1] ?? '';
    assert.match(tree, /daily-note/);
  });
});
