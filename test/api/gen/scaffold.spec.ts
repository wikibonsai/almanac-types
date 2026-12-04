import assert from 'node:assert/strict';

import { dumpAttrs, scaffold, fillPlaceholderBody } from '../../../src/index';
import type {
  AttrValue,
  DocOpts,
  DumpAttrsOpts,
  PlaceholderData,
  ScaffoldOpts,
  ScaffoldResult,
} from '../../../src/index';


interface ContentCase {
  docOpts: DocOpts;
  name: string;
  placeholder?: PlaceholderData;
  template?: string;
  title?: string;
  opts?: ScaffoldOpts;
  expected: string;
}

interface AttrsCase {
  docOpts: DocOpts;
  name: string;
  placeholder?: PlaceholderData;
  template?: string;
  title?: string;
  opts?: ScaffoldOpts;
  expected: Record<string, string | string[]>;
}

interface AttrKeysCase {
  docOpts: DocOpts;
  name: string;
  placeholder?: PlaceholderData;
  template?: string;
  title?: string;
  opts?: ScaffoldOpts;
  expected: string[];
}

interface AttrCase {
  docOpts: DocOpts;
  name: string;
  placeholder?: PlaceholderData;
  template?: string;
  title?: string;
  opts?: ScaffoldOpts;
  key: string;
  expected: string;
}

interface DumpCase {
  attrs: Record<string, AttrValue>;
  opts?: DumpAttrsOpts;
  expected: string;
}

interface FillBodyCase {
  body: string;
  title: string;
  date: Date;
  expected: string;
}

const runScaffold = (cse: ContentCase | AttrsCase | AttrKeysCase | AttrCase): ScaffoldResult =>
  scaffold(cse.docOpts, cse.name, cse.placeholder, cse.template, cse.title, cse.opts);

const testFilename = (cse: ContentCase) => (): void => {
  assert.strictEqual(runScaffold(cse).filename, cse.expected);
};

const testContent = (cse: ContentCase) => (): void => {
  assert.strictEqual(runScaffold(cse).content, cse.expected);
};

const testAttrs = (cse: AttrsCase) => (): void => {
  assert.deepStrictEqual(runScaffold(cse).attrs, cse.expected);
};

const testAttrKeys = (cse: AttrKeysCase) => (): void => {
  assert.deepStrictEqual(Object.keys(runScaffold(cse).attrs), cse.expected);
};

const testAttr = (cse: AttrCase) => (): void => {
  assert.strictEqual(runScaffold(cse).attrs[cse.key], cse.expected);
};

describe('scaffold', () => {

  describe('filename', () => {

    it('bare name (no affixes)', testFilename({
      docOpts: {},
      name: 'my-note',
      expected: 'my-note',
    }));

    it('applies the doctype prefix', testFilename({
      docOpts: { prefix: 'i.' },
      name: 'my-index',
      expected: 'i.my-index',
    }));

    it('applies prefix + suffix', testFilename({
      docOpts: { prefix: 'bk.', suffix: '.ref' },
      name: 'title',
      expected: 'bk.title.ref',
    }));

    it('fills :date / :id placeholders in the prefix', testFilename({
      docOpts: { prefix: ':date.' },
      name: 'log',
      placeholder: { date: new Date('2020-01-02T00:00:00') },
      expected: '2020-01-02.log',
    }));

    // a doctype's `stem` is passed as the name; scaffold fills its placeholders. this is
    // what lets a whole filename be generated with no typed name (daily notes, zettel logs).
    it('fills a name-pattern stem (:date) + affixes', testFilename({
      docOpts: { prefix: 'log.' },
      name: ':date',
      placeholder: { date: new Date('2020-01-02T00:00:00') },
      expected: 'log.2020-01-02',
    }));

    it('fills a :zettel stem into the 14-digit timestamp', testFilename({
      docOpts: {},
      name: ':zettel',
      placeholder: { date: new Date('2020-01-02T03:04:05') },
      expected: '20200102030405',
    }));

  });

  describe('attrs', () => {

    it('no attrs declared → empty', testAttrs({
      docOpts: {},
      name: 'foo',
      expected: {},
    }));

    it('keys come from docOpts.attrs; title filled from name, rest blank', testAttrs({
      docOpts: { attrs: ['title', 'author', 'pdate'] },
      name: 'my-note',
      expected: { title: 'my note', author: '', pdate: '' },
    }));

    it('explicit title param overrides the name-derived title (verbatim)', testAttrs({
      docOpts: { attrs: ['title'] },
      name: 'my-note',
      placeholder: {},
      title: 'My Note',
      expected: { title: 'My Note' },
    }));

    it('id filled from placeholder when declared', testAttrs({
      docOpts: { attrs: ['title', 'id'] },
      name: 'note',
      placeholder: { id: 'abc123' },
      expected: { title: 'note', id: 'abc123' },
    }));

    it('id blank when not provided', testAttrs({
      docOpts: { attrs: ['id'] },
      name: 'note',
      expected: { id: '' },
    }));

    it('attrs as a single string is treated as one key', testAttrs({
      docOpts: { attrs: 'title' },
      name: 'foo-bar',
      expected: { title: 'foo bar' },
    }));

  });

  // engine: 'caml' (the default) → a `: key :: value` attrbox. Mirror of `engine: yaml` below.
  describe('engine: caml (default)', () => {

    it('emits a CAML attrbox + blank line + body', testContent({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      placeholder: {},
      template: '# Heading\n'
              + '\n'
              + 'body\n',
      expected: ': title :: foo\n'
              + '\n'
              + '# Heading\n'
              + '\n'
              + 'body\n',
    }));

    it('attrs, no body → attrbox + trailing blank line', testContent({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      expected: ': title :: foo\n\n',
    }));

    it('blank attr values render as a bare `: key ::` (no trailing space)', testContent({
      docOpts: { attrs: ['title', 'author'] },
      name: 'my-note',
      expected: ': title :: my note\n'
              + ': author ::\n'
              + '\n',
    }));

    it('places a blank id after title (ensureId) as a caml line', testContent({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      placeholder: {},
      title: 'Foo',
      opts: { ensureId: true },
      expected: ': title :: Foo\n'
              + ': id ::\n'
              + '\n',
    }));

    it('no attrs → body only', testContent({
      docOpts: {},
      name: 'foo',
      placeholder: {},
      template: 'just a body',
      expected: 'just a body',
    }));

    it('no attrs, no body → empty', testContent({
      docOpts: {},
      name: 'foo',
      expected: '',
    }));

  });

  // engine: 'yaml' → a `---` frontmatter block instead of a caml attrbox (the vault's
  // attrEngine flows through so a yaml vault creates yaml-native notes).
  describe('engine: yaml', () => {

    it('emits a `---` frontmatter block + blank line + body', testContent({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      placeholder: {},
      template: '# Heading\n'
              + '\n'
              + 'body\n',
      title: 'Foo',
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'title: Foo\n'
              + '---\n'
              + '\n'
              + '# Heading\n'
              + '\n'
              + 'body\n',
    }));

    it('blank attr values render as a bare `key:`', testContent({
      docOpts: { attrs: ['title', 'author'] },
      name: 'my-note',
      placeholder: {},
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'title: my note\n'
              + 'author:\n'
              + '---\n'
              + '\n',
    }));

    it('places a blank id after title (ensureId) as frontmatter', testContent({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      placeholder: {},
      title: 'Foo',
      opts: { engine: 'yaml', ensureId: true },
      expected: '---\n'
              + 'title: Foo\n'
              + 'id:\n'
              + '---\n'
              + '\n',
    }));

    it('quotes values that are not plain scalars (colon, wikilink)', () => {
      const colon: ScaffoldResult = scaffold({ attrs: ['title'] }, 'x', {}, undefined, 'Note: Sub', { engine: 'yaml' });
      assert.strictEqual(colon.content, '---\n'
                                      + 'title: "Note: Sub"\n'
                                      + '---\n'
                                      + '\n');
      const wiki: ScaffoldResult = scaffold({ attrs: ['related'] }, 'n', {}, ': related :: [[x]]\n'
                                                                           + '\n'
                                                                           + 'body', undefined, { engine: 'yaml' });
      assert.strictEqual(wiki.content, '---\n'
                                     + 'related: "[[x]]"\n'
                                     + '---\n'
                                     + '\n'
                                     + 'body');
    });

    it('quotes a title that opens with a sequence indicator', testContent({
      docOpts: { attrs: ['title'] },
      name: 'n',
      placeholder: {},
      title: '- foo',
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'title: "- foo"\n'
              + '---\n'
              + '\n',
    }));

    it('quotes a title that opens with a mapping-key indicator', testContent({
      docOpts: { attrs: ['title'] },
      name: 'n',
      placeholder: {},
      title: '? foo',
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'title: "? foo"\n'
              + '---\n'
              + '\n',
    }));

    it('no attrs → body only (no empty frontmatter)', testContent({
      docOpts: {},
      name: 'foo',
      placeholder: {},
      template: 'just a body',
      opts: { engine: 'yaml' },
      expected: 'just a body',
    }));

  });

  // a template may open with an attr block:
  //   - keys: schema order first, template-only keys APPEND after
  //   - values: a non-blank template value WINS over the scaffold default
  //     (except `id`, which stays scaffold-owned, stamped at write-time)
  //   - the attr block is STRIPPED from the body: exactly ONE attrbox
  describe('template attrs resolve against the schema', () => {

    const opts: DocOpts = { attrs: ['title', 'tldr'] };

    it('template-declared attr block is stripped from the body (single attrbox)', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, ': title ::\n'
                                                          + ': tldr ::\n'
                                                          + '\n'
                                                          + '# Heading\n'
                                                          + '\n'
                                                          + 'body\n');
      assert.strictEqual(res.body, '# Heading\n'
                                 + '\n'
                                 + 'body\n');
      assert.strictEqual(res.content, ': title :: foo\n'
                                    + ': tldr ::\n'
                                    + '\n'
                                    + '# Heading\n'
                                    + '\n'
                                    + 'body\n');
    });

    it('template-only keys append after the schema keys, template order', testAttrKeys({
      docOpts: opts,
      name: 'foo',
      placeholder: {},
      template: ': synonym ::\n'
              + ': antonym ::\n'
              + '\n'
              + 'body\n',
      expected: ['title', 'tldr', 'synonym', 'antonym'],
    }));

    it('a non-blank template value overrides the scaffold default', testAttr({
      docOpts: opts,
      name: 'foo',
      placeholder: {},
      template: ': tldr :: TODO fill me\n'
              + '\n'
              + 'body\n',
      key: 'tldr',
      expected: 'TODO fill me',
    }));

    it('a BLANK template value does not clobber the auto-filled title', testAttr({
      docOpts: opts,
      name: 'foo',
      placeholder: {},
      template: ': title ::\n'
              + '\n'
              + 'body\n',
      key: 'title',
      expected: 'foo',
    }));

    it('`id` stays scaffold-owned: a template id value is ignored', testAttr({
      docOpts: { attrs: ['id', 'title'] },
      name: 'foo',
      placeholder: { id: 'REAL' },
      template: ': id :: FAKE\n'
              + '\n'
              + 'body\n',
      key: 'id',
      expected: 'REAL',
    }));

    it('attr lines mid-body are BODY, not schema (only the leading block resolves)', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, '# Heading\n'
                                                          + '\n'
                                                          + ': key :: value\n');
      assert.strictEqual(res.attrs['key'], undefined);
      assert.ok(res.body.includes(': key :: value'));
    });

    it('an escaped \\:: delimiter is BODY, not an attr (caml COL escape guard)', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, 'look \\:: at this\n'
                                                          + '\n'
                                                          + 'body\n');
      assert.strictEqual(res.attrs['look'], undefined);
      assert.ok(res.body.includes('look \\:: at this'));
    });

    it('spaced keys parse (caml KEY charset)', testAttr({
      docOpts: opts,
      name: 'foo',
      placeholder: {},
      template: ': my key :: val\n'
              + '\n'
              + 'body\n',
      key: 'my key',
      expected: 'val',
    }));

    it('body-only templates pass through untouched (the common case)', () => {
      const res: ScaffoldResult = scaffold(opts, 'foo', {}, '# Heading\n'
                                                          + '\n'
                                                          + 'body\n');
      assert.strictEqual(res.body, '# Heading\n'
                                 + '\n'
                                 + 'body\n');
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

    it('ensureId with no title → id first', testAttrKeys({
      docOpts: { attrs: ['tldr'] },
      name: 'foo',
      placeholder: {},
      opts: { ensureId: true },
      expected: ['id', 'tldr'],
    }));

    it('ensureId is a no-op when the schema already declares id', () => {
      const res: ScaffoldResult = scaffold({ attrs: ['id', 'title'] }, 'foo', { id: 'X' }, undefined, undefined, { ensureId: true });
      assert.deepStrictEqual(Object.keys(res.attrs), ['id', 'title']);
      assert.strictEqual(res.attrs['id'], 'X');
    });

    it('camlFormat: content serializes via caml.dump (pretty aligns keys, lines trimmed)', testContent({
      docOpts: { attrs: ['title', 'tldr'] },
      name: 'foo',
      placeholder: {},
      template: 'body\n',
      opts: { camlFormat: { format: 'pretty', prefix: true } },
      expected: ': title :: foo\n'
              + ': tldr  ::\n'
              + '\n'
              + 'body\n',
    }));

    it('camlFormat pad + no prefix', testContent({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      placeholder: {},
      opts: { camlFormat: { format: 'pad', prefix: false } },
      expected: 'title :: foo\n\n',
    }));

  });

  // caller attrs (e.g. `tendr add --attr`): merged after the schema + template, in input order
  describe('scaffold opts: attrs', () => {

    it('a given value wins over the schema default (title included)', testAttrs({
      docOpts: { attrs: ['title', 'tldr'] },
      name: 'foo',
      placeholder: {},
      opts: { attrs: [['title', 'My Note'], ['tldr', 'short']] },
      expected: { title: 'My Note', tldr: 'short' },
    }));

    it('a given value wins over a template value', testAttrs({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      placeholder: {},
      template: ': status :: wip\n'
              + '\n'
              + 'body\n',
      opts: { attrs: [['status', 'draft']] },
      expected: { title: 'foo', status: 'draft' },
    }));

    it('new keys append after the schema + template keys, in input order', testAttrKeys({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      placeholder: {},
      template: ': status :: wip\n',
      opts: { attrs: [['zeta', '1'], ['alpha', '2']] },
      expected: ['title', 'status', 'zeta', 'alpha'],
    }));

    it('a repeated key becomes a list, in input order', testAttrs({
      docOpts: { attrs: ['tags'] },
      name: 'foo',
      placeholder: {},
      opts: { attrs: [['tags', 'x'], ['status', 'draft'], ['tags', 'y']] },
      expected: { tags: ['x', 'y'], status: 'draft' },
    }));

    it('no attrs given → the schema result is unchanged', testAttrs({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      placeholder: {},
      opts: { attrs: [] },
      expected: { title: 'foo' },
    }));

    it('caml: a list value serializes as a caml list', testContent({
      docOpts: {},
      name: 'foo',
      placeholder: {},
      opts: { attrs: [['tags', 'x'], ['tags', 'y']], camlFormat: { format: 'pretty', prefix: true } },
      expected: ': tags ::\n'
              + '          - x\n'
              + '          - y\n'
              + '\n',
    }));

    it('yaml: a list value serializes as a block sequence', testContent({
      docOpts: { attrs: ['title'] },
      name: 'foo',
      placeholder: {},
      title: 'Foo',
      opts: { attrs: [['tags', 'x'], ['tags', 'a: b']], engine: 'yaml' },
      expected: '---\n'
              + 'title: Foo\n'
              + 'tags:\n'
              + '  - x\n'
              + '  - "a: b"\n'
              + '---\n'
              + '\n',
    }));

    it('error; id is stamped at write time, so a given id throws', () => {
      assert.throws(
        () => scaffold({ attrs: ['title'] }, 'foo', {}, undefined, undefined, { attrs: [['id', 'abc']] }),
        /scaffold: "id" is stamped at write time and can't be given/,
      );
    });

  });

  // the attr block alone: what scaffold puts above the body, and what a writer puts
  // above a new doc's body
  describe('dumpAttrs', () => {

    const testDump = (cse: DumpCase) => (): void => {
      assert.strictEqual(dumpAttrs(cse.attrs, cse.opts), cse.expected);
    };

    it('caml (default); one simple line per attr, a blank value a bare `: key ::`', testDump({
      attrs: { title: 'foo', tldr: '' },
      expected: ': title :: foo\n'
              + ': tldr ::',
    }));

    it('caml (default); a list joins with commas', testDump({
      attrs: { tags: ['x', 'y'] },
      expected: ': tags :: x, y',
    }));

    it('camlFormat; serializes via caml.dump (pretty aligns keys, lines trimmed)', testDump({
      attrs: { title: 'foo', tldr: '' },
      opts: { camlFormat: { format: 'pretty', prefix: true } },
      expected: ': title :: foo\n'
              + ': tldr  ::',
    }));

    it('camlFormat; a list serializes as a caml list', testDump({
      attrs: { tags: ['x', 'y'] },
      opts: { camlFormat: { format: 'pretty', prefix: true } },
      expected: ': tags ::\n'
              + '          - x\n'
              + '          - y',
    }));

    it('camlFormat; an empty list ends its line, the next attr on its own', testDump({
      attrs: { tags: [], title: 'x' },
      opts: { camlFormat: { format: 'pretty', prefix: true } },
      expected: ': tags  ::\n'
              + ': title :: x',
    }));

    it('yaml; a `---` frontmatter block, a blank value a bare `key:`', testDump({
      attrs: { title: 'Foo', tldr: '' },
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'title: Foo\n'
              + 'tldr:\n'
              + '---',
    }));

    it('yaml; a list is a block sequence, ambiguous items quoted', testDump({
      attrs: { tags: ['x', 'a: b'] },
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'tags:\n'
              + '  - x\n'
              + '  - "a: b"\n'
              + '---',
    }));

    it('yaml; camlFormat is ignored', testDump({
      attrs: { title: 'Foo' },
      opts: { engine: 'yaml', camlFormat: { format: 'pretty', prefix: true } },
      expected: '---\n'
              + 'title: Foo\n'
              + '---',
    }));

    it('no attrs; caml → the empty string', testDump({
      attrs: {},
      expected: '',
    }));

    it('no attrs; yaml → the empty string (no empty frontmatter)', testDump({
      attrs: {},
      opts: { engine: 'yaml' },
      expected: '',
    }));

  });

  // body-side placeholder fill: fills :title + the date vocab GLOBALLY (headings,
  // repeated tokens); filenames use fillPlaceholderData (first occurrence only).
  // :id is never filled; the durable id is stamped at write-time into the attr
  // block only.
  describe('fillPlaceholderBody', () => {

    const testFillBody = (cse: FillBodyCase) => (): void => {
      assert.strictEqual(fillPlaceholderBody(cse.body, cse.title, cse.date), cse.expected);
    };

    const d: Date = new Date('2020-01-02T03:04:00');

    it('fills :title into headings, every occurrence', testFillBody({
      body: '# :title\n'
          + '\n'
          + ':title again',
      title: 'My Note',
      date: d,
      expected: '# My Note\n'
              + '\n'
              + 'My Note again',
    }));

    it('fills the date vocab', testFillBody({
      body: ':date :year-:month-:day :hour::minute',
      title: 'x',
      date: d,
      expected: '2020-01-02 2020-01-02 03:04',
    }));

    it('keeps $-sequences in titles verbatim (replacer fn, no regex magic)', testFillBody({
      body: ':title',
      title: 'a$&b',
      date: d,
      expected: 'a$&b',
    }));

    it('leaves longer identifiers alone (:titlecase is not :title)', testFillBody({
      body: ':titlecase',
      title: 'x',
      date: d,
      expected: ':titlecase',
    }));

    it('does NOT fill :id', testFillBody({
      body: ':id',
      title: 'x',
      date: d,
      expected: ':id',
    }));

    it('no-op on placeholder-free bodies', testFillBody({
      body: 'plain',
      title: 'x',
      date: d,
      expected: 'plain',
    }));

  });

});
