import assert from 'node:assert/strict';

import { scaffold } from '../src/index';
import type { DocOpts } from '../src/index';


describe('scaffold', () => {

  describe('filename', () => {

    it('bare name (no affixes)', () => {
      const res = scaffold({}, 'my-note');
      assert.strictEqual(res.filename, 'my-note');
    });

    it('applies the doctype prefix', () => {
      const res = scaffold({ prefix: 'i.' }, 'my-index');
      assert.strictEqual(res.filename, 'i.my-index');
    });

    it('applies prefix + suffix', () => {
      const res = scaffold({ prefix: 'bk.', suffix: '.ref' }, 'title');
      assert.strictEqual(res.filename, 'bk.title.ref');
    });

    it('fills :date / :id placeholders in the prefix', () => {
      const res = scaffold(
        { prefix: ':date.' },
        'log',
        { date: new Date('2020-01-02T00:00:00') },
      );
      assert.strictEqual(res.filename, '2020-01-02.log');
    });

  });

  describe('attrs', () => {

    it('no attrs declared → empty', () => {
      const res = scaffold({}, 'foo');
      assert.deepStrictEqual(res.attrs, {});
    });

    it('keys come from docOpts.attrs; title filled from name, rest blank', () => {
      const res = scaffold({ attrs: ['title', 'author', 'pdate'] }, 'my-note');
      assert.deepStrictEqual(res.attrs, { title: 'my note', author: '', pdate: '' });
    });

    it('explicit title param overrides the name-derived title (verbatim)', () => {
      const res = scaffold({ attrs: ['title'] }, 'my-note', {}, undefined, 'My Note');
      assert.deepStrictEqual(res.attrs, { title: 'My Note' });
    });

    it('id filled from placeholder when declared', () => {
      const res = scaffold({ attrs: ['title', 'id'] }, 'note', { id: 'abc123' });
      assert.deepStrictEqual(res.attrs, { title: 'note', id: 'abc123' });
    });

    it('id blank when not provided', () => {
      const res = scaffold({ attrs: ['id'] }, 'note');
      assert.deepStrictEqual(res.attrs, { id: '' });
    });

    it('attrs as a single string is treated as one key', () => {
      const res = scaffold({ attrs: 'title' }, 'foo-bar');
      assert.deepStrictEqual(res.attrs, { title: 'foo bar' });
    });

  });

  describe('content', () => {

    it('CAML attr block + blank line + template body', () => {
      const res = scaffold({ attrs: ['title'] }, 'foo', {}, '# Heading\n\nbody\n');
      assert.strictEqual(res.content, ': title :: foo\n\n# Heading\n\nbody\n');
    });

    it('attrs, no body → attr block + trailing blank line', () => {
      const res = scaffold({ attrs: ['title'] }, 'foo');
      assert.strictEqual(res.content, ': title :: foo\n\n');
    });

    it('blank attr values render as `: key ::` (no trailing space)', () => {
      const res = scaffold({ attrs: ['title', 'author'] }, 'my-note');
      assert.strictEqual(res.content, ': title :: my note\n: author ::\n\n');
    });

    it('no attrs → body only', () => {
      const res = scaffold({}, 'foo', {}, 'just a body');
      assert.strictEqual(res.content, 'just a body');
    });

    it('no attrs, no body → empty', () => {
      const res = scaffold({}, 'foo');
      assert.strictEqual(res.content, '');
    });

  });

  // template-attr RESOLUTION (RULED 2026-09-01): a template MAY open with an
  // attr block; it resolves against the schema instead of doubling up.
  //   - keys: schema order first, template-only keys APPEND after
  //   - values: a non-blank template value WINS over the scaffold default
  //     (except `id`, which stays scaffold-owned — stamped at write-time)
  //   - the attr block is STRIPPED from the body: exactly ONE attrbox
  describe('template attrs resolve against the schema', () => {

    const opts: DocOpts = { attrs: ['title', 'tldr'] };

    it('template-declared attr block is stripped from the body (single attrbox)', () => {
      const res = scaffold(opts, 'foo', {}, ': title ::\n: tldr ::\n\n# Heading\n\nbody\n');
      assert.strictEqual(res.body, '# Heading\n\nbody\n');
      assert.strictEqual(res.content, ': title :: foo\n: tldr ::\n\n# Heading\n\nbody\n');
    });

    it('template-only keys append after the schema keys, template order', () => {
      const res = scaffold(opts, 'foo', {}, ': synonym ::\n: antonym ::\n\nbody\n');
      assert.deepStrictEqual(Object.keys(res.attrs), ['title', 'tldr', 'synonym', 'antonym']);
    });

    it('a non-blank template value overrides the scaffold default', () => {
      const res = scaffold(opts, 'foo', {}, ': tldr :: TODO fill me\n\nbody\n');
      assert.strictEqual(res.attrs['tldr'], 'TODO fill me');
    });

    it('a BLANK template value does not clobber the auto-filled title', () => {
      const res = scaffold(opts, 'foo', {}, ': title ::\n\nbody\n');
      assert.strictEqual(res.attrs['title'], 'foo');
    });

    it('`id` stays scaffold-owned — a template id value is ignored', () => {
      const res = scaffold({ attrs: ['id', 'title'] }, 'foo', { id: 'REAL' }, ': id :: FAKE\n\nbody\n');
      assert.strictEqual(res.attrs['id'], 'REAL');
    });

    it('attr lines mid-body are BODY, not schema (only the leading block resolves)', () => {
      const res = scaffold(opts, 'foo', {}, '# Heading\n\n: key :: value\n');
      assert.strictEqual(res.attrs['key'], undefined);
      assert.ok(res.body.includes(': key :: value'));
    });

    it('body-only templates pass through untouched (the common case)', () => {
      const res = scaffold(opts, 'foo', {}, '# Heading\n\nbody\n');
      assert.strictEqual(res.body, '# Heading\n\nbody\n');
      assert.deepStrictEqual(Object.keys(res.attrs), ['title', 'tldr']);
    });

    it('no template → body empty, schema attrs only', () => {
      const res = scaffold(opts, 'foo');
      assert.strictEqual(res.body, '');
      assert.deepStrictEqual(Object.keys(res.attrs), ['title', 'tldr']);
    });

  });

});
