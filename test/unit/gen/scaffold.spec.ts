import assert from 'node:assert/strict';

import { scaffold, fillPlaceholderBody } from '../../../src/index';
import type { DocOpts, ScaffoldResult } from '../../../src/index';


describe('scaffold', () => {

  describe('filename', () => {

    it('bare name (no affixes)', () => {
      const res: ScaffoldResult = scaffold({}, 'my-note');
      assert.strictEqual(res.filename, 'my-note');
    });

    it('applies the doctype prefix', () => {
      const res: ScaffoldResult = scaffold({ prefix: 'i.' }, 'my-index');
      assert.strictEqual(res.filename, 'i.my-index');
    });

    it('applies prefix + suffix', () => {
      const res: ScaffoldResult = scaffold({ prefix: 'bk.', suffix: '.ref' }, 'title');
      assert.strictEqual(res.filename, 'bk.title.ref');
    });

    it('fills :date / :id placeholders in the prefix', () => {
      const res: ScaffoldResult = scaffold(
        { prefix: ':date.' },
        'log',
        { date: new Date('2020-01-02T00:00:00') },
      );
      assert.strictEqual(res.filename, '2020-01-02.log');
    });

    // a doctype's `stem` is passed as the name; scaffold fills its placeholders. this is
    // what lets a whole filename be generated with no typed name (daily notes, zettel logs).
    it('fills a name-pattern stem (:date) + affixes', () => {
      const res: ScaffoldResult = scaffold(
        { prefix: 'log.' },
        ':date',
        { date: new Date('2020-01-02T00:00:00') },
      );
      assert.strictEqual(res.filename, 'log.2020-01-02');
    });

    it('fills a :zettel stem into the 14-digit timestamp', () => {
      const res: ScaffoldResult = scaffold({}, ':zettel', { date: new Date('2020-01-02T03:04:05') });
      assert.strictEqual(res.filename, '20200102030405');
    });

  });

  describe('attrs', () => {

    it('no attrs declared → empty', () => {
      const res: ScaffoldResult = scaffold({}, 'foo');
      assert.deepStrictEqual(res.attrs, {});
    });

    it('keys come from docOpts.attrs; title filled from name, rest blank', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title', 'author', 'pdate'] }, 'my-note');
      assert.deepStrictEqual(res.attrs, { title: 'my note', author: '', pdate: '' });
    });

    it('explicit title param overrides the name-derived title (verbatim)', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'my-note', {}, undefined, 'My Note');
      assert.deepStrictEqual(res.attrs, { title: 'My Note' });
    });

    it('id filled from placeholder when declared', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title', 'id'] }, 'note', { id: 'abc123' });
      assert.deepStrictEqual(res.attrs, { title: 'note', id: 'abc123' });
    });

    it('id blank when not provided', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['id'] }, 'note');
      assert.deepStrictEqual(res.attrs, { id: '' });
    });

    it('attrs as a single string is treated as one key', () => {
      const res: ScaffoldResult = scaffold({ attrs: 'title' }, 'foo-bar');
      assert.deepStrictEqual(res.attrs, { title: 'foo bar' });
    });

  });

  // engine: 'caml' (the default) → a `: key :: value` attrbox. Mirror of `engine: yaml` below.
  describe('engine: caml (default)', () => {

    it('emits a CAML attrbox + blank line + body', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo', {}, '# Heading\n\nbody\n');
      assert.strictEqual(res.content, ': title :: foo\n\n# Heading\n\nbody\n');
    });

    it('attrs, no body → attrbox + trailing blank line', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo');
      assert.strictEqual(res.content, ': title :: foo\n\n');
    });

    it('blank attr values render as a bare `: key ::` (no trailing space)', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title', 'author'] }, 'my-note');
      assert.strictEqual(res.content, ': title :: my note\n: author ::\n\n');
    });

    it('places a blank id after title (ensureId) as a caml line', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo', {}, undefined, 'Foo', { ensureId: true });
      assert.strictEqual(res.content, ': title :: Foo\n: id ::\n\n');
    });

    it('no attrs → body only', () => {
      const res: ScaffoldResult = scaffold({}, 'foo', {}, 'just a body');
      assert.strictEqual(res.content, 'just a body');
    });

    it('no attrs, no body → empty', () => {
      const res: ScaffoldResult = scaffold({}, 'foo');
      assert.strictEqual(res.content, '');
    });

  });

  // engine: 'yaml' → a `---` frontmatter block instead of a caml attrbox (the vault's
  // attrEngine flows through so a yaml vault creates yaml-native notes).
  describe('engine: yaml', () => {

    it('emits a `---` frontmatter block + blank line + body', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo', {}, '# Heading\n\nbody\n', 'Foo', { engine: 'yaml' });
      assert.strictEqual(res.content, '---\ntitle: Foo\n---\n\n# Heading\n\nbody\n');
    });

    it('blank attr values render as a bare `key:`', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title', 'author'] }, 'my-note', {}, undefined, undefined, { engine: 'yaml' });
      assert.strictEqual(res.content, '---\ntitle: my note\nauthor:\n---\n\n');
    });

    it('places a blank id after title (ensureId) as frontmatter', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo', {}, undefined, 'Foo', { engine: 'yaml', ensureId: true });
      assert.strictEqual(res.content, '---\ntitle: Foo\nid:\n---\n\n');
    });

    it('quotes values that are not plain scalars (colon, wikilink)', () => {
      const colon: ScaffoldResult = scaffold({ attrs: ['title'] }, 'x', {}, undefined, 'Note: Sub', { engine: 'yaml' });
      assert.strictEqual(colon.content, '---\ntitle: "Note: Sub"\n---\n\n');
      const wiki: ScaffoldResult = scaffold({ attrs: ['related'] }, 'n', {}, ': related :: [[x]]\n\nbody', undefined, { engine: 'yaml' });
      assert.strictEqual(wiki.content, '---\nrelated: "[[x]]"\n---\n\nbody');
    });

    it('no attrs → body only (no empty frontmatter)', () => {
      const res: ScaffoldResult = scaffold({}, 'foo', {}, 'just a body', undefined, { engine: 'yaml' });
      assert.strictEqual(res.content, 'just a body');
    });

  });

  // template-attr RESOLUTION (RULED 2026-09-01): a template MAY open with an
  // attr block; it resolves against the schema instead of doubling up.
  //   - keys: schema order first, template-only keys APPEND after
  //   - values: a non-blank template value WINS over the scaffold default
  //     (except `id`, which stays scaffold-owned, stamped at write-time)
  //   - the attr block is STRIPPED from the body: exactly ONE attrbox
  describe('template attrs resolve against the schema', () => {

    const opts: DocOpts = { attrs: ['title', 'tldr'] };

    it('template-declared attr block is stripped from the body (single attrbox)', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, ': title ::\n: tldr ::\n\n# Heading\n\nbody\n');
      assert.strictEqual(res.body, '# Heading\n\nbody\n');
      assert.strictEqual(res.content, ': title :: foo\n: tldr ::\n\n# Heading\n\nbody\n');
    });

    it('template-only keys append after the schema keys, template order', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, ': synonym ::\n: antonym ::\n\nbody\n');
      assert.deepStrictEqual(Object.keys(res.attrs), ['title', 'tldr', 'synonym', 'antonym']);
    });

    it('a non-blank template value overrides the scaffold default', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, ': tldr :: TODO fill me\n\nbody\n');
      assert.strictEqual(res.attrs['tldr'], 'TODO fill me');
    });

    it('a BLANK template value does not clobber the auto-filled title', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, ': title ::\n\nbody\n');
      assert.strictEqual(res.attrs['title'], 'foo');
    });

    it('`id` stays scaffold-owned: a template id value is ignored', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['id', 'title'] }, 'foo', { id: 'REAL' }, ': id :: FAKE\n\nbody\n');
      assert.strictEqual(res.attrs['id'], 'REAL');
    });

    it('attr lines mid-body are BODY, not schema (only the leading block resolves)', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, '# Heading\n\n: key :: value\n');
      assert.strictEqual(res.attrs['key'], undefined);
      assert.ok(res.body.includes(': key :: value'));
    });

    it('an escaped \\:: delimiter is BODY, not an attr (caml COL escape guard)', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, 'look \\:: at this\n\nbody\n');
      assert.strictEqual(res.attrs['look'], undefined);
      assert.ok(res.body.includes('look \\:: at this'));
    });

    it('spaced keys parse (caml KEY charset)', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, ': my key :: val\n\nbody\n');
      assert.strictEqual(res.attrs['my key'], 'val');
    });

    it('body-only templates pass through untouched (the common case)', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, '# Heading\n\nbody\n');
      assert.strictEqual(res.body, '# Heading\n\nbody\n');
      assert.deepStrictEqual(Object.keys(res.attrs), ['title', 'tldr']);
    });

    it('no template → body empty, schema attrs only', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo');
      assert.strictEqual(res.body, '');
      assert.deepStrictEqual(Object.keys(res.attrs), ['title', 'tldr']);
    });

  });

  // consumer policy knobs: id-presence + caml serialization style live HERE
  // so every consumer shares them.
  describe('scaffold opts', () => {

    it('ensureId: id ALWAYS in the block, blank, after title', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title', 'tldr'] }, 'foo', {}, undefined, undefined, { ensureId: true });
      assert.deepStrictEqual(Object.keys(res.attrs), ['title', 'id', 'tldr']);
      assert.strictEqual(res.attrs['id'], '');
    });

    it('ensureId with no title → id first', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['tldr'] }, 'foo', {}, undefined, undefined, { ensureId: true });
      assert.deepStrictEqual(Object.keys(res.attrs), ['id', 'tldr']);
    });

    it('ensureId is a no-op when the schema already declares id', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['id', 'title'] }, 'foo', { id: 'X' }, undefined, undefined, { ensureId: true });
      assert.deepStrictEqual(Object.keys(res.attrs), ['id', 'title']);
      assert.strictEqual(res.attrs['id'], 'X');
    });

    it('camlFormat: content serializes via caml.dump (pretty aligns keys, lines trimmed)', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title', 'tldr'] }, 'foo', {}, 'body\n', undefined,
        { camlFormat: { format: 'pretty', prefix: true } });
      assert.strictEqual(res.content, ': title :: foo\n: tldr  ::\n\nbody\n');
    });

    it('camlFormat pad + no prefix', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo', {}, undefined, undefined,
        { camlFormat: { format: 'pad', prefix: false } });
      assert.strictEqual(res.content, 'title :: foo\n\n');
    });

  });

  // caller attrs (e.g. `tendr add --attr`): merged after the schema + template, in input order
  describe('scaffold opts: attrs', () => {

    it('a given value wins over the schema default (title included)', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title', 'tldr'] }, 'foo', {}, undefined, undefined,
        { attrs: [['title', 'My Note'], ['tldr', 'short']] });
      assert.deepStrictEqual(res.attrs, { title: 'My Note', tldr: 'short' });
    });

    it('a given value wins over a template value', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo', {}, ': status :: wip\n\nbody\n', undefined,
        { attrs: [['status', 'draft']] });
      assert.deepStrictEqual(res.attrs, { title: 'foo', status: 'draft' });
    });

    it('new keys append after the schema + template keys, in input order', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo', {}, ': status :: wip\n', undefined,
        { attrs: [['zeta', '1'], ['alpha', '2']] });
      assert.deepStrictEqual(Object.keys(res.attrs), ['title', 'status', 'zeta', 'alpha']);
    });

    it('a repeated key becomes a list, in input order', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['tags'] }, 'foo', {}, undefined, undefined,
        { attrs: [['tags', 'x'], ['status', 'draft'], ['tags', 'y']] });
      assert.deepStrictEqual(res.attrs, { tags: ['x', 'y'], status: 'draft' });
    });

    it('no attrs given → the schema result is unchanged', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo', {}, undefined, undefined, { attrs: [] });
      assert.deepStrictEqual(res.attrs, { title: 'foo' });
    });

    it('caml: a list value serializes as a caml list', () => {
      const res: ScaffoldResult = scaffold({}, 'foo', {}, undefined, undefined,
        { attrs: [['tags', 'x'], ['tags', 'y']], camlFormat: { format: 'pretty', prefix: true } });
      assert.strictEqual(res.content, ': tags ::\n          - x\n          - y\n\n');
    });

    it('yaml: a list value serializes as a block sequence', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['title'] }, 'foo', {}, undefined, 'Foo',
        { attrs: [['tags', 'x'], ['tags', 'a: b']], engine: 'yaml' });
      assert.strictEqual(res.content, '---\ntitle: Foo\ntags:\n  - x\n  - "a: b"\n---\n\n');
    });

    it('error; id is stamped at write time, so a given id throws', () => {
      assert.throws(
        () => scaffold({ attrs: ['title'] }, 'foo', {}, undefined, undefined, { attrs: [['id', 'abc']] }),
        /scaffold: "id" is stamped at write time and can't be given/,
      );
    });

  });

  // body-side placeholder fill: fills :title + the date vocab GLOBALLY (headings,
  // repeated tokens); filenames use fillPlaceholderData (first occurrence only).
  // :id is never filled; the durable id is stamped at write-time into the attr
  // block only.
  describe('fillPlaceholderBody', () => {

    const d: Date = new Date('2020-01-02T03:04:00');

    it('fills :title into headings, every occurrence', () => {
      assert.strictEqual(fillPlaceholderBody('# :title\n\n:title again', 'My Note', d), '# My Note\n\nMy Note again');
    });

    it('fills the date vocab', () => {
      assert.strictEqual(fillPlaceholderBody(':date :year-:month-:day :hour::minute', 'x', d), '2020-01-02 2020-01-02 03:04');
    });

    it('keeps $-sequences in titles verbatim (replacer fn, no regex magic)', () => {
      assert.strictEqual(fillPlaceholderBody(':title', 'a$&b', d), 'a$&b');
    });

    it('leaves longer identifiers alone (:titlecase is not :title)', () => {
      assert.strictEqual(fillPlaceholderBody(':titlecase', 'x', d), ':titlecase');
    });

    it('does NOT fill :id', () => {
      assert.strictEqual(fillPlaceholderBody(':id', 'x', d), ':id');
    });

    it('no-op on placeholder-free bodies', () => {
      assert.strictEqual(fillPlaceholderBody('plain', 'x', d), 'plain');
    });

  });

});
