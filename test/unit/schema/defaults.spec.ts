import assert from 'node:assert/strict';

import {
  DEFAULT_DOC_TOML,
  DEFAULT_ATTR_TOML,
  DEFAULT_DOCTYPES,
  DEFAULT_ATTRTYPES,
} from '../../../src/node';


// Proves the SINGLE-SOURCE path: the .toml files in src/default/ are the one source,
// fs-read in the node entry (no inlined copy to drift) — and parse.
describe('defaults', () => {

  it('raw-imports the manifests as their string content', () => {
    assert.match(DEFAULT_ATTR_TOML, /^\s*antonym\s*=/m);
    assert.match(DEFAULT_DOC_TOML, /\[doc\]/);   // flat doctype sections (no type_tree)
  });

  it('parses attrtypes straight from the .toml — the map (attr name → type)', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const attrs: Record<string, any> = DEFAULT_ATTRTYPES as Record<string, any>;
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

  // formerly config.toml [doc.kind.template] — a doctype ROW is its honest home
  // (template is a doc ROLE, not a substrate kind; see design--doc-roles.md)
  it('ships a template doctype row (migrated from config.toml [doc.kind.template])', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const types: Record<string, any> = (DEFAULT_DOCTYPES as any).types as Record<string, any>;
    assert.ok(types['template'], 'template doctype present');
    assert.strictEqual(types['template'].prefix, 't.');
    assert.strictEqual(types['template'].path, '/template/');
    assert.strictEqual(types['template'].icon, '🧩');
    assert.deepStrictEqual(types['template'].attrs, []);
  });

  // formerly config.toml [attr] pointer-bindings — declared on the row instead
  it('ships def as an attrtype row; id carries its compute params as sibling keys', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const attrs: Record<string, any> = DEFAULT_ATTRTYPES as Record<string, any>;
    assert.strictEqual(attrs.def?.type, 'string');
    // nanoid size rides the id row (the per-attr param pattern: `case` on title,
    // `format` on timestamps); generateId()'s signature ({ alphabet?, size? }) IS
    // the row-key shape. the default is spelled explicitly — the default file is
    // self-documenting. alphabet omitted = nanoid url-safe default.
    assert.strictEqual(attrs.id?.compute, 'id');
    assert.strictEqual(attrs.id?.size, 21);
    assert.strictEqual(attrs.id?.alphabet, undefined);
  });

  it('ships a daily-note doctype whose filename is the bare YYYY-MM-DD date', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const types: Record<string, any> = (DEFAULT_DOCTYPES as any).types as Record<string, any>;
    assert.ok(types['daily-note'], 'daily-note doctype present');
    // the date IS the base name — no affixes decorating it, so the filename
    // comes out as exactly YYYY-MM-DD (consumers pass the date as the name)
    assert.strictEqual(types['daily-note'].prefix, undefined);
    assert.strictEqual(types['daily-note'].suffix, undefined);
    assert.ok(types['daily-note'].path, 'daily-note has a home path');
  });

});
