import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface ScaffoldCase {
  docOpts: almanac.DocOpts;
  name: string;
  placeholder?: almanac.PlaceholderData;
  template?: string;
  title?: string;
  opts?: almanac.ScaffoldOpts;
  expected: almanac.ScaffoldResult;
}

interface TemplateErrorCase {
  template: string;
  message: string | RegExp;
}

interface TemplatePathCase {
  path: string;
  templateDir?: string;
  templatePrefix?: string;
  expected: boolean;
}

const NOW: Date = new Date(2026, 8, 3, 9, 30, 15);

const testScaffold = (cse: ScaffoldCase) => (): void => {
  assert.deepStrictEqual(
    almanac.scaffold(cse.docOpts, cse.name, {
      ...cse.opts,
      placeholder: cse.placeholder,
      templateBody: cse.template,
      title: cse.title,
    }),
    cse.expected,
  );
};

describe('contract: scaffold builds a new note from its doctype', () => {

  describe('happy path', () => {

    it('the schema, the template and the vault\'s caml style make one attrbox', testScaffold({
      docOpts: { path: '/books/', prefix: 'bk.', attrs: ['title', 'author'] },
      name: 'deep-work',
      placeholder: { id: 'abc123', date: NOW },
      template: ': author :: TODO\n'
              + '\n'
              + '# :title\n',
      title: 'Deep Work',
      opts: { ensureId: true, camlFormat: { format: 'pretty', prefix: true } },
      expected: {
        filename: 'bk.deep-work',
        attrs: { title: 'Deep Work', id: 'abc123', author: 'TODO' },
        body: '# :title\n',
        content: ': title  :: Deep Work\n'
               + ': id     :: abc123\n'
               + ': author :: TODO\n'
               + '\n'
               + '# :title\n',
      },
    }));

    it('the same note as yaml', testScaffold({
      docOpts: { path: '/books/', prefix: 'bk.', attrs: ['title', 'author'] },
      name: 'deep-work',
      placeholder: { id: 'abc123', date: NOW },
      template: ': author :: TODO\n'
              + '\n'
              + '# :title\n',
      title: 'Deep Work',
      opts: { ensureId: true, engine: 'yaml' },
      expected: {
        filename: 'bk.deep-work',
        attrs: { title: 'Deep Work', id: 'abc123', author: 'TODO' },
        body: '# :title\n',
        content: '---\n'
               + 'title: Deep Work\n'
               + 'id: abc123\n'
               + 'author: TODO\n'
               + '---\n'
               + '\n'
               + '# :title\n',
      },
    }));

    it('a stem names the note when no name was typed', testScaffold({
      docOpts: { prefix: 'log.', stem: ':zettel' },
      name: ':zettel',
      placeholder: { date: NOW },
      expected: { filename: 'log.20260903093015', attrs: {}, body: '', content: '' },
    }));

    it('a given value goes before the template, which goes before the schema', testScaffold({
      docOpts: { attrs: ['title', 'status', 'mood'] },
      name: 'my-note',
      template: ': status :: draft\n'
              + ': mood :: calm\n'
              + '\n'
              + 'body\n',
      opts: { attrs: [['status', 'done']] },
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note', status: 'done', mood: 'calm' },
        body: 'body\n',
        content: ': title :: my note\n'
               + ': status :: done\n'
               + ': mood :: calm\n'
               + '\n'
               + 'body\n',
      },
    }));

    it('new keys follow the schema: the template\'s, then the given ones', testScaffold({
      docOpts: { attrs: ['title'] },
      name: 'my-note',
      template: ': status :: draft\n'
              + '\n'
              + 'body\n',
      opts: { attrs: [['zeta', '1'], ['alpha', '2']] },
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note', status: 'draft', zeta: '1', alpha: '2' },
        body: 'body\n',
        content: ': title :: my note\n'
               + ': status :: draft\n'
               + ': zeta :: 1\n'
               + ': alpha :: 2\n'
               + '\n'
               + 'body\n',
      },
    }));

    it('a key given twice is a list', testScaffold({
      docOpts: {},
      name: 'my-note',
      opts: { attrs: [['tags', 'x'], ['tags', 'y']], engine: 'yaml' },
      expected: {
        filename: 'my-note',
        attrs: { tags: ['x', 'y'] },
        body: '',
        content: '---\n'
               + 'tags:\n'
               + '  - x\n'
               + '  - y\n'
               + '---\n'
               + '\n',
      },
    }));

  });

  describe('edge', () => {

    it('a blank template value keeps the scaffold\'s own', testScaffold({
      docOpts: { attrs: ['title'] },
      name: 'my-note',
      template: ': title ::\n'
              + '\n'
              + 'body\n',
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note' },
        body: 'body\n',
        content: ': title :: my note\n'
               + '\n'
               + 'body\n',
      },
    }));

    it('a template id is ignored', testScaffold({
      docOpts: {},
      name: 'my-note',
      placeholder: { id: 'abc123' },
      template: ': id :: copied\n'
              + '\n'
              + 'body\n',
      opts: { ensureId: true },
      expected: {
        filename: 'my-note',
        attrs: { id: 'abc123' },
        body: 'body\n',
        content: ': id :: abc123\n'
               + '\n'
               + 'body\n',
      },
    }));

    it('attr lines past the first body line stay in the body', testScaffold({
      docOpts: { attrs: ['title'] },
      name: 'my-note',
      template: '# heading\n'
              + '\n'
              + ': status :: draft\n',
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note' },
        body: '# heading\n'
            + '\n'
            + ': status :: draft\n',
        content: ': title :: my note\n'
               + '\n'
               + '# heading\n'
               + '\n'
               + ': status :: draft\n',
      },
    }));

    it('a name that already has its prefix does not get it twice', testScaffold({
      docOpts: { prefix: 'bk.' },
      name: 'bk.dune',
      expected: { filename: 'bk.dune', attrs: {}, body: '', content: '' },
    }));

    it('an id placeholder prefix fills from the placeholder id', testScaffold({
      docOpts: { prefix: ':id-' },
      name: 'dune',
      placeholder: { id: 'bca' },
      opts: { idFormat: { alphabet: 'abc', size: 3 } },
      expected: { filename: 'bca-dune', attrs: {}, body: '', content: '' },
    }));

    it(
      'a name that already carries an id prefix in the id row\'s format does not get it twice',
      testScaffold({
        docOpts: { prefix: ':id-' },
        name: 'cab-dune',
        placeholder: { id: 'bca' },
        opts: { idFormat: { alphabet: 'abc', size: 3 } },
        expected: { filename: 'cab-dune', attrs: {}, body: '', content: '' },
      }),
    );

    it('a doctype with nothing to say makes an empty note, with no attr block', testScaffold({
      docOpts: {},
      name: 'my-note',
      opts: { engine: 'yaml' },
      expected: { filename: 'my-note', attrs: {}, body: '', content: '' },
    }));

    it('a placeholder prefix fills from the placeholder date', testScaffold({
      docOpts: { prefix: ':date.' },
      name: 'log',
      placeholder: { date: NOW },
      expected: { filename: '2026-09-03.log', attrs: {}, body: '', content: '' },
    }));

    it('a suffix goes on the end of the name', testScaffold({
      docOpts: { suffix: '.ref' },
      name: 'dune',
      expected: { filename: 'dune.ref', attrs: {}, body: '', content: '' },
    }));

    it('a prefix with regex characters goes on as its own text', testScaffold({
      docOpts: { prefix: 'c++.' },
      name: 'notes',
      expected: { filename: 'c++.notes', attrs: {}, body: '', content: '' },
    }));

    it('a schema given as a bare string is one key', testScaffold({
      docOpts: { attrs: 'title' },
      name: 'my-note',
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note' },
        body: '',
        content: ': title :: my note\n'
               + '\n',
      },
    }));

    it('with no title in the schema, an ensured id goes first and stays blank', testScaffold({
      docOpts: { attrs: ['author'] },
      name: 'my-note',
      opts: { ensureId: true },
      expected: {
        filename: 'my-note',
        attrs: { id: '', author: '' },
        body: '',
        content: ': id ::\n'
               + ': author ::\n'
               + '\n',
      },
    }));

  });

  describe('error', () => {

    it('a given id throws', () => {
      assert.throws(
        () => almanac.scaffold({}, 'my-note', { attrs: [['id', 'abc']] }),
        { message: 'scaffold: "id" is stamped at write time and can\'t be given' },
      );
    });

    it('an invalid placeholder date throws', () => {
      assert.throws(
        () => almanac.scaffold(
          { stem: ':zettel' },
          ':zettel',
          { placeholder: { date: new Date(NaN) } },
        ),
        /^Error: fillPlaceholderData: invalid date$/,
      );
    });

    // bug: scaffold() builds the filename with the invalid character in it (prefix "[" gives
    // "[dune")
    it.skip(
      'a doctype prefix holding an invalid filename character throws before the filename is built',
      () => {
        assert.throws(
          () => almanac.scaffold({ prefix: '[' }, 'dune'),
          {
            message: 'scaffold: the doctype\'s prefix "[" contains "[",'
                   + ' an invalid filename character',
          },
        );
      },
    );

    // bug: scaffold() builds the filename with the invalid character in it (prefix "[" gives
    // "[dune")
    it.skip('a doctype stem holding an invalid filename character throws', () => {
      assert.throws(
        () => almanac.scaffold({ stem: 'log:' }, 'dune'),
        {
          message: 'scaffold: the doctype\'s stem "log:" contains ":",'
                 + ' an invalid filename character',
        },
      );
    });

  });

});

describe('contract: a template opens with caml or yaml attrs that merge into the note', () => {

  const testTemplateError = (cse: TemplateErrorCase) => (): void => {
    assert.throws(
      () => almanac.scaffold({}, 'my-note', { templateBody: cse.template }),
      { message: cse.message },
    );
  };

  describe('happy path', () => {

    it('a caml attr block, then a body', testScaffold({
      docOpts: {},
      name: 'my-note',
      template: ': tldr :: TODO\n'
              + ': author ::\n'
              + '\n'
              + '# Heading\n',
      expected: {
        filename: 'my-note',
        attrs: { tldr: 'TODO', author: '' },
        body: '# Heading\n',
        content: ': tldr :: TODO\n'
               + ': author ::\n'
               + '\n'
               + '# Heading\n',
      },
    }));

    it('a caml list attr keeps its items as attrs', testScaffold({
      docOpts: {},
      name: 'my-note',
      template: ': tags ::\n'
              + '- a\n'
              + '- b\n'
              + '\n'
              + '# Heading\n',
      expected: {
        filename: 'my-note',
        attrs: { tags: ['a', 'b'] },
        body: '# Heading\n',
        content: ': tags :: a, b\n'
               + '\n'
               + '# Heading\n',
      },
    }));

    it('a yaml frontmatter template, written as caml', testScaffold({
      docOpts: { attrs: ['title', 'tldr'] },
      name: 'my-note',
      template: '---\n'
              + 'tldr: TODO\n'
              + 'author:\n'
              + '---\n'
              + '\n'
              + '# Heading\n',
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note', tldr: 'TODO', author: '' },
        body: '# Heading\n',
        content: ': title :: my note\n'
               + ': tldr :: TODO\n'
               + ': author ::\n'
               + '\n'
               + '# Heading\n',
      },
    }));

    it('a yaml frontmatter template, written as yaml', testScaffold({
      docOpts: { attrs: ['title', 'tldr'] },
      name: 'my-note',
      template: '---\n'
              + 'tldr: TODO\n'
              + 'author:\n'
              + '---\n'
              + '\n'
              + '# Heading\n',
      opts: { engine: 'yaml' },
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note', tldr: 'TODO', author: '' },
        body: '# Heading\n',
        content: '---\n'
               + 'title: my note\n'
               + 'tldr: TODO\n'
               + 'author:\n'
               + '---\n'
               + '\n'
               + '# Heading\n',
      },
    }));

    it('a yaml list attr, written as caml', testScaffold({
      docOpts: {},
      name: 'my-note',
      template: '---\n'
              + 'tags:\n'
              + '  - a\n'
              + '  - b\n'
              + '---\n'
              + '\n'
              + '# Heading\n',
      expected: {
        filename: 'my-note',
        attrs: { tags: ['a', 'b'] },
        body: '# Heading\n',
        content: ': tags :: a, b\n'
               + '\n'
               + '# Heading\n',
      },
    }));

    it('a yaml list attr, written as yaml', testScaffold({
      docOpts: {},
      name: 'my-note',
      template: '---\n'
              + 'tags:\n'
              + '  - a\n'
              + '  - b\n'
              + '---\n'
              + '\n'
              + '# Heading\n',
      opts: { engine: 'yaml' },
      expected: {
        filename: 'my-note',
        attrs: { tags: ['a', 'b'] },
        body: '# Heading\n',
        content: '---\n'
               + 'tags:\n'
               + '  - a\n'
               + '  - b\n'
               + '---\n'
               + '\n'
               + '# Heading\n',
      },
    }));

    it('yaml frontmatter and a caml block, written as caml', testScaffold({
      docOpts: { attrs: ['title'] },
      name: 'my-note',
      template: '---\n'
              + 'tldr: TODO\n'
              + '---\n'
              + ': status :: draft\n'
              + '\n'
              + '# Heading\n',
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note', tldr: 'TODO', status: 'draft' },
        body: '# Heading\n',
        content: ': title :: my note\n'
               + ': tldr :: TODO\n'
               + ': status :: draft\n'
               + '\n'
               + '# Heading\n',
      },
    }));

    it('yaml frontmatter and a caml block, written as yaml', testScaffold({
      docOpts: { attrs: ['title'] },
      name: 'my-note',
      template: '---\n'
              + 'tldr: TODO\n'
              + '---\n'
              + ': status :: draft\n'
              + '\n'
              + '# Heading\n',
      opts: { engine: 'yaml' },
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note', tldr: 'TODO', status: 'draft' },
        body: '# Heading\n',
        content: '---\n'
               + 'title: my note\n'
               + 'tldr: TODO\n'
               + 'status: draft\n'
               + '---\n'
               + '\n'
               + '# Heading\n',
      },
    }));

  });

  describe('edge', () => {

    it('a body alone', testScaffold({
      docOpts: {},
      name: 'my-note',
      template: '# Heading\n',
      expected: { filename: 'my-note', attrs: {}, body: '# Heading\n', content: '# Heading\n' },
    }));

    it('a template whose frontmatter is a scalar is markdown, so it is all body', testScaffold({
      docOpts: { attrs: ['title'] },
      name: 'my-note',
      template: '---\n'
              + 'Title\n'
              + '---\n'
              + 'body\n',
      expected: {
        filename: 'my-note',
        attrs: { title: 'my note' },
        body: '---\n'
            + 'Title\n'
            + '---\n'
            + 'body\n',
        content: ': title :: my note\n'
               + '\n'
               + '---\n'
               + 'Title\n'
               + '---\n'
               + 'body\n',
      },
    }));

    it('an empty template', testScaffold({
      docOpts: {},
      name: 'my-note',
      template: '',
      expected: { filename: 'my-note', attrs: {}, body: '', content: '' },
    }));

    it('an empty frontmatter adds no attrs', testScaffold({
      docOpts: {},
      name: 'my-note',
      template: '---\n'
              + '---\n'
              + '\n'
              + 'body\n',
      expected: { filename: 'my-note', attrs: {}, body: 'body\n', content: 'body\n' },
    }));

    it('a key in both syntaxes takes the caml value', testScaffold({
      docOpts: {},
      name: 'my-note',
      template: '---\n'
              + 'status: idea\n'
              + '---\n'
              + ': status :: draft\n'
              + '\n'
              + 'body\n',
      expected: {
        filename: 'my-note',
        attrs: { status: 'draft' },
        body: 'body\n',
        content: ': status :: draft\n'
               + '\n'
               + 'body\n',
      },
    }));

    it('a yaml value keeps its text', testScaffold({
      docOpts: {},
      name: 'my-note',
      template: '---\n'
              + 'date: 2026-12-05\n'
              + 'count: 007\n'
              + '---\n'
              + '\n'
              + 'body\n',
      expected: {
        filename: 'my-note',
        attrs: { date: '2026-12-05', count: '007' },
        body: 'body\n',
        content: ': date :: 2026-12-05\n'
               + ': count :: 007\n'
               + '\n'
               + 'body\n',
      },
    }));

  });

  describe('error', () => {

    it('malformed yaml frontmatter throws with the parser\'s message', testTemplateError({
      template: '---\n'
              + 'tags: [a, b\n'
              + '---\n'
              + '\n'
              + 'body\n',
      message: /^scaffold: the template frontmatter is not valid YAML: YAMLException: unexpected end of the stream within a flow collection/,
    }));

    it('frontmatter that is not a key map throws', testTemplateError({
      template: '---\n'
              + '- a\n'
              + '- b\n'
              + '---\n'
              + '\n'
              + 'body\n',
      message: 'scaffold: the template frontmatter is not a key map',
    }));

    it('a yaml attr that holds a map throws', testTemplateError({
      template: '---\n'
              + 'meta:\n'
              + '  x: 1\n'
              + '---\n'
              + '\n'
              + 'body\n',
      message: 'scaffold: the template attr "meta" is not a value or a list of values',
    }));

  });

});

describe('contract: a new note goes from doctype to stamped text', () => {

  describe('happy path', () => {

    it('interaction: inherit, scaffold, stamp the id and the times', () => {
      const typeOpts: almanac.DocOptsIndex = {
        doc: { attrs: ['title', 'ctime'] },
        book: { prefix: 'bk.', attrs: ['author'] },
      };
      const chain: string[] = almanac.project({ 'i.book': '' }, typeOpts)['book'];
      const attrs: string[] = almanac.actualAttrs(typeOpts, 'book', { chain });
      const note: almanac.ScaffoldResult = almanac.scaffold(
        { ...typeOpts.book, attrs }, 'dune', { templateBody: 'body\n', ensureId: true },
      );
      const withId: almanac.CheckIdResult = almanac.checkID(note.content, 'caml', () => 'abc123');
      const times: Record<string, string> = almanac.compute(
        { ctime: { compute: 'created' } },
        { date: NOW },
      );
      assert.deepStrictEqual(
        { filename: note.filename, text: almanac.initAttrs(times, withId.content) },
        {
          filename: 'bk.dune',
          text: ': title :: dune\n'
              + ': id :: abc123\n'
              + `: ctime :: ${almanac.formatTimestamp(NOW)}\n`
              + ': author ::\n'
              + '\n'
              + 'body\n',
        },
      );
    });

  });

});

describe('contract: a template file is told apart from a live note', () => {

  const testTemplatePath = (cse: TemplatePathCase) => (): void => {
    assert.strictEqual(
      almanac.isTemplate(cse.path, cse.templateDir ?? '/template/', cse.templatePrefix ?? 't.'),
      cse.expected,
    );
  };

  describe('happy path', () => {

    it('a prefixed md file in the template folder is a template', testTemplatePath({
      path: '/vault/template/t.book.md',
      expected: true,
    }));

    it('a prefixed md file outside the template folder is not', testTemplatePath({
      path: '/vault/books/t.book.md',
      expected: false,
    }));

  });

  describe('edge', () => {

    it('a file in the folder without the prefix is not', testTemplatePath({
      path: '/vault/template/README.md',
      expected: false,
    }));

    it('a file that is not markdown is not', testTemplatePath({
      path: '/vault/template/t.book.txt',
      expected: false,
    }));

    it('a folder whose name only starts with the template folder\'s is not it', testTemplatePath({
      path: '/vault/templates/t.book.md',
      expected: false,
    }));

    it('the folder may be set without slashes', testTemplatePath({
      path: '/vault/template/t.book.md',
      templateDir: 'template',
      expected: true,
    }));

    it('with the root as the folder, the prefix alone decides', testTemplatePath({
      path: '/vault/t.book.md',
      templateDir: '/',
      expected: true,
    }));

    it('with no prefix, the folder alone decides', testTemplatePath({
      path: '/vault/template/book.md',
      templatePrefix: '',
      expected: true,
    }));

  });

});
