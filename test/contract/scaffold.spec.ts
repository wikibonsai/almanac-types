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

interface SplitCase {
  template: string;
  expected: { attrs: [string, string][], body: string };
}

const NOW: Date = new Date(2026, 8, 3, 9, 30, 15);

describe('contract: scaffold builds a new note from its doctype', () => {

  const testScaffold = (cse: ScaffoldCase) => (): void => {
    assert.deepStrictEqual(
      almanac.scaffold(cse.docOpts, cse.name, cse.placeholder, cse.template, cse.title, cse.opts),
      cse.expected,
    );
  };

  describe('success', () => {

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

  describe('error', () => {

    it('a given id throws', () => {
      assert.throws(
        () => almanac.scaffold({}, 'my-note', {}, undefined, undefined, { attrs: [['id', 'abc']] }),
        { message: 'scaffold: "id" is stamped at write time and can\'t be given' },
      );
    });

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

    it('a doctype with nothing to say makes an empty note, with no attr block', testScaffold({
      docOpts: {},
      name: 'my-note',
      opts: { engine: 'yaml' },
      expected: { filename: 'my-note', attrs: {}, body: '', content: '' },
    }));

  });

});

describe('contract: a template splits into its attrs and its body', () => {

  const testSplit = (cse: SplitCase) => (): void => {
    assert.deepStrictEqual(almanac.splitTemplateAttrs(cse.template), cse.expected);
  };

  it('success: an attr block, then a body', testSplit({
    template: ': tldr :: TODO\n'
            + ': author ::\n'
            + '\n'
            + '# Heading\n',
    expected: { attrs: [['tldr', 'TODO'], ['author', '']], body: '# Heading\n' },
  }));

  it('edge: a body alone', testSplit({
    template: '# Heading\n',
    expected: { attrs: [], body: '# Heading\n' },
  }));

  it('edge: an empty template', testSplit({
    template: '',
    expected: { attrs: [], body: '' },
  }));

});

describe('contract: a new note goes from doctype to stamped text', () => {

  it('interaction: inherit, scaffold, stamp the id and the times', () => {
    const typeOpts: almanac.DocOptsIndex = {
      doc: { attrs: ['title', 'ctime'] },
      book: { prefix: 'bk.', attrs: ['author'] },
    };
    const chain: string[] = almanac.project({ 'i.book': '' }, typeOpts)['book'];
    const attrs: string[] = almanac.actualAttrs(typeOpts, 'book', { chain });
    const note: almanac.ScaffoldResult = almanac.scaffold(
      { ...typeOpts.book, attrs }, 'dune', {}, 'body\n', undefined, { ensureId: true },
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
