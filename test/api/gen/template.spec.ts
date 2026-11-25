/**
 * Tests for the template-file predicate, the "mention, not use" gate: files
 * matching <templateDir>/<templatePrefix>*.md are exempt from computed-attr
 * behaviors (id/timestamp stamping, title sync-on-rename).
 */
import assert from 'node:assert/strict';
import { isTemplate } from '../../../src/index';


interface IsTemplateCase {
  paths: string[];
  templateDir: string;
  templatePrefix: string;
  expected: boolean;
}

describe('template', () => {

  describe('isTemplate', () => {

    const testIsTemplate = (cse: IsTemplateCase) => (): void => {
      for (const path of cse.paths) {
        assert.strictEqual(isTemplate(path, cse.templateDir, cse.templatePrefix), cse.expected);
      }
    };

    it('matches <templateDir>/<templatePrefix>*.md', testIsTemplate({
      paths: ['/vault/template/t.book.md', '/vault/template/t.daily-note.md'],
      templateDir: '/template/',
      templatePrefix: 't.',
      expected: true,
    }));

    it('requires the dir AND the prefix: a README inside the dir stays live', testIsTemplate({
      paths: ['/vault/template/README.md'],
      templateDir: '/template/',
      templatePrefix: 't.',
      expected: false,
    }));

    it('a prefixed file OUTSIDE the dir stays live', testIsTemplate({
      paths: ['/vault/notes/t.book.md'],
      templateDir: '/template/',
      templatePrefix: 't.',
      expected: false,
    }));

    it('matches only .md files', testIsTemplate({
      paths: ['/vault/template/t.book.txt'],
      templateDir: '/template/',
      templatePrefix: 't.',
      expected: false,
    }));

    it('matches the dir as a whole path segment, not a substring', testIsTemplate({
      paths: ['/vault/not-template/t.book.md', '/vault/templates/t.book.md'],
      templateDir: '/template/',
      templatePrefix: 't.',
      expected: false,
    }));

    it('honors custom dir + prefix config', () => {
      assert.strictEqual(isTemplate('/vault/tmpl/sub/tpl-x.md', '/tmpl/sub/', 'tpl-'), true);
      assert.strictEqual(isTemplate('/vault/tmpl/tpl-x.md', '/tmpl/sub/', 'tpl-'), false);
    });

    it('with an empty prefix, the dir alone decides', () => {
      assert.strictEqual(isTemplate('/vault/template/anything.md', '/template/', ''), true);
      assert.strictEqual(isTemplate('/vault/notes/anything.md', '/template/', ''), false);
    });

    it('with the root as the dir, the prefix alone decides: match', testIsTemplate({
      paths: ['/vault/notes/t.book.md'],
      templateDir: '/',
      templatePrefix: 't.',
      expected: true,
    }));

    it('with the root as the dir, the prefix alone decides: no match', testIsTemplate({
      paths: ['/vault/notes/book.md'],
      templateDir: '/',
      templatePrefix: 't.',
      expected: false,
    }));

  });

});
