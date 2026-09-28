/**
 * Tests for the template-file predicate — the "mention, not use" gate: files
 * matching <templateDir>/<templatePrefix>*.md are exempt from computed-attr
 * behaviors (id/timestamp stamping, title sync-on-rename).
 */
import assert from 'node:assert/strict';
import { isTemplate } from '../../../src/index';


describe('template', () => {

  describe('isTemplate', () => {

    it('matches <templateDir>/<templatePrefix>*.md', () => {
      assert.strictEqual(isTemplate('/vault/template/t.book.md', '/template/', 't.'), true);
      assert.strictEqual(isTemplate('/vault/template/t.daily-note.md', '/template/', 't.'), true);
    });

    it('requires the dir AND the prefix — a README inside the dir stays live', () => {
      assert.strictEqual(isTemplate('/vault/template/README.md', '/template/', 't.'), false);
    });

    it('a prefixed file OUTSIDE the dir stays live', () => {
      assert.strictEqual(isTemplate('/vault/notes/t.book.md', '/template/', 't.'), false);
    });

    it('matches only .md files', () => {
      assert.strictEqual(isTemplate('/vault/template/t.book.txt', '/template/', 't.'), false);
    });

    it('matches the dir as a whole path segment, not a substring', () => {
      assert.strictEqual(isTemplate('/vault/not-template/t.book.md', '/template/', 't.'), false);
      assert.strictEqual(isTemplate('/vault/templates/t.book.md', '/template/', 't.'), false);
    });

    it('honors custom dir + prefix config', () => {
      assert.strictEqual(isTemplate('/vault/tmpl/sub/tpl-x.md', '/tmpl/sub/', 'tpl-'), true);
      assert.strictEqual(isTemplate('/vault/tmpl/tpl-x.md', '/tmpl/sub/', 'tpl-'), false);
    });

    it('with an empty prefix, the dir alone decides', () => {
      assert.strictEqual(isTemplate('/vault/template/anything.md', '/template/', ''), true);
      assert.strictEqual(isTemplate('/vault/notes/anything.md', '/template/', ''), false);
    });

  });

});
