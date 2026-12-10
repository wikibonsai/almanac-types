import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface LoadCase {
  content: string;
  expected: almanac.AttrLoadPayload;
}

interface LoadErrorPlanes {
  data: Record<string, unknown>;
  caml: Record<string, unknown>;
  yaml: Record<string, unknown>;
}

interface LoadErrorCase {
  content: string;
  expected: LoadErrorPlanes;
  engines: string[];
}

interface DumpCase {
  attrs: Record<string, almanac.AttrValue>;
  opts?: almanac.DumpAttrsOpts;
  expected: string;
}

interface GetValCase {
  content: string;
  key: string;
  opts?: almanac.MutateOpts;
  expected: string | string[] | undefined;
}

/** what each write verb returns for one document */
interface WriteFacts {
  setVal: string | null;
  setIfEmpty: string | null;
  updateVal: string | null;
  initAttrs: string;
  setAttrs: string | null;
}

interface WriteCase {
  key: string;
  value: string;
  content: string;
  expected: WriteFacts;
}

interface WriteOneCase {
  key: string;
  value: string;
  content: string;
  opts?: almanac.MutateOpts;
  expected: string | null;
}

interface StampCase {
  attrs: Record<string, string>;
  content: string;
  expected: { initAttrs: string, setAttrs: string | null };
}

interface RenameCase {
  content: string;
  newKey?: string;
  opts?: almanac.MutateOpts;
  expected: string;
}

interface MergeCase {
  content: string;
  opts?: almanac.MutateOpts;
  expected: string;
}

interface MergeErrorCase {
  content: string;
  message: RegExp;
}

interface IdCase {
  content: string;
  engine: 'caml' | 'yaml';
  expected: almanac.CheckIdResult;
}

interface InjectCase {
  content: string;
  id?: string;
  engine: 'caml' | 'yaml';
  expected: string;
}

interface InjectErrorCase {
  content: string;
  engine: 'caml' | 'yaml';
  message: RegExp;
}

interface BlankCase {
  content: string;
  expected: string;
}

interface SplitCase {
  content: string;
  expected: { prefix: string, body: string };
}

const CAML: string = ': type :: entry\n'
                   + ': ctime ::\n'
                   + '\n'
                   + 'body\n';
const YAML: string = '---\n'
                   + 'type: entry\n'
                   + 'ctime:\n'
                   + '---\n'
                   + 'body\n';
const BOTH: string = '---\n'
                   + 'type: entry\n'
                   + '---\n'
                   + ': type :: entry\n'
                   + '\n'
                   + 'body\n';
/** a key in both engines, with a different value in each */
const MIXED: string = '---\n'
                    + 'type: fromyaml\n'
                    + '---\n'
                    + ': type :: fromcaml\n'
                    + '\n'
                    + 'body\n';
const PLAIN: string = 'body\n';
/** a top level key with a nested key of the same name above it */
const NESTED: string = '---\n'
                     + 'book:\n'
                     + '  title: Inner\n'
                     + 'title: Old\n'
                     + '---\n'
                     + 'body\n';

describe('contract: loading gives both engines, their merge, and the text without them', () => {

  const testLoad = (cse: LoadCase) => (): void => {
    assert.deepStrictEqual(almanac.loadAttrs(cse.content), cse.expected);
  };

  // a parser's own message text is not this package's to pin; the planes and engines are
  const testLoadError = (cse: LoadErrorCase) => (): void => {
    const loaded: almanac.AttrLoadPayload = almanac.loadAttrs(cse.content);
    assert.deepStrictEqual(
      {
        planes: { data: loaded.data, caml: loaded.caml, yaml: loaded.yaml },
        engines: loaded.errors.map((e: almanac.AttrLoadError): string => e.engine),
        messages: loaded.errors.every((e: almanac.AttrLoadError): boolean => e.message.length > 0),
      },
      { planes: cse.expected, engines: cse.engines, messages: true },
    );
  };

  describe('happy path', () => {

    it('a caml block', testLoad({
      content: ': type :: entry\n'
             + '\n'
             + 'body\n',
      expected: {
        data: { type: 'entry' },
        content: '\n'
               + 'body\n',
        caml: { type: 'entry' },
        yaml: {},
        errors: [],
      },
    }));

    it('a yaml frontmatter block', testLoad({
      content: '---\n'
             + 'type: entry\n'
             + 'tags: [a, b]\n'
             + '---\n'
             + 'body\n',
      expected: {
        data: { type: 'entry', tags: ['a', 'b'] },
        content: 'body\n',
        caml: {},
        yaml: { type: 'entry', tags: ['a', 'b'] },
        errors: [],
      },
    }));

    it('caml wins a key held in both', testLoad({
      content: '---\n'
             + 'type: fromyaml\n'
             + 'title: My Note\n'
             + '---\n'
             + ': type :: fromcaml\n'
             + '\n'
             + 'body\n',
      expected: {
        data: { type: 'fromcaml', title: 'My Note' },
        content: 'body\n',
        caml: { type: 'fromcaml' },
        yaml: { type: 'fromyaml', title: 'My Note' },
        errors: [],
      },
    }));

  });

  describe('edge', () => {

    it('a note with no attrs', testLoad({
      content: PLAIN,
      expected: { data: {}, content: PLAIN, caml: {}, yaml: {}, errors: [] },
    }));

    it('an empty note', testLoad({
      content: '',
      expected: { data: {}, content: '', caml: {}, yaml: {}, errors: [] },
    }));

    it('a frontmatter whose yaml is a scalar is markdown, so the whole note is body', testLoad({
      content: '---\n'
             + 'Title\n'
             + '---\n'
             + 'body\n',
      expected: {
        data: {},
        content: '---\n'
               + 'Title\n'
               + '---\n'
               + 'body\n',
        caml: {},
        yaml: {},
        errors: [],
      },
    }));

    it('four dashes on line 1 are no fence, so the note is body', testLoad({
      content: '----\n'
             + 'a: 1\n'
             + '---\n'
             + 'body\n',
      expected: {
        data: {},
        content: '----\n'
               + 'a: 1\n'
               + '---\n'
               + 'body\n',
        caml: {},
        yaml: {},
        errors: [],
      },
    }));

    it('three dashes followed by text on line 1 are no fence, so the note is body', testLoad({
      content: '---x\n'
             + 'a: 1\n'
             + '---\n'
             + 'body\n',
      expected: {
        data: {},
        content: '---x\n'
               + 'a: 1\n'
               + '---\n'
               + 'body\n',
        caml: {},
        yaml: {},
        errors: [],
      },
    }));

  });

  describe('error', () => {

    it('a frontmatter that never closes is body, loads no yaml attrs and says so', testLoad({
      content: '---\n'
             + 'a: 1\n'
             + 'body\n',
      expected: {
        data: {},
        content: '---\n'
               + 'a: 1\n'
               + 'body\n',
        caml: {},
        yaml: {},
        errors: [
          {
            engine: 'yaml',
            message: 'line 1 opens a yaml block with "---" that never closes,'
                   + ' so the note reads it as text',
          },
        ],
      },
    }));

    it('broken yaml empties its own plane, keeps caml and says why', () => {
      const loaded: almanac.AttrLoadPayload =
        almanac.loadAttrs('---\n'
                        + 'key: [unclosed\n'
                        + '---\n'
                        + ': type :: entry\n'
                        + '\n'
                        + 'body\n');
      const { errors, ...rest } = loaded;
      assert.deepStrictEqual(rest, {
        data: { type: 'entry' },
        content: 'body\n',
        caml: { type: 'entry' },
        yaml: {},
      });
      assert.deepStrictEqual(errors.map((e: almanac.AttrLoadError) => e.engine), ['yaml']);
      assert.match(errors[0].message, /unexpected end of the stream/);
    });

    it('broken yaml names the line inside the block where it fails', () => {
      const loaded: almanac.AttrLoadPayload =
        almanac.loadAttrs('---\n'
                        + 'key: [unclosed\n'
                        + '\n'
                        + '---\n'
                        + 'body\n');
      assert.deepStrictEqual(loaded.errors.map((e: almanac.AttrLoadError) => e.engine), ['yaml']);
      // the stream ends on the block's blank line 2; no line past the block is shown
      assert.match(loaded.errors[0].message, /\(2:1\)\n\n 1 \| key: \[unclosed\n 2 \| \n-----\^$/);
    });

    it('a frontmatter that is a list loads no yaml attrs and says so', testLoad({
      content: '---\n'
             + '- a\n'
             + '- b\n'
             + '---\n'
             + 'body\n',
      expected: {
        data: {},
        content: 'body\n',
        caml: {},
        yaml: {},
        errors: [
          { engine: 'yaml', message: 'the frontmatter is a list, not `key: value` attrs' },
        ],
      },
    }));

    it('content that is not text fails both engines as data', testLoadError({
      content: undefined as unknown as string,
      expected: { data: {}, caml: {}, yaml: {} },
      engines: ['caml', 'yaml'],
    }));

    it('a thrown value that is not an Error is kept as its text', () => {
      const content: string = new Proxy({}, {
        get: (): never => { throw 'raw reason'; },
      }) as unknown as string;
      assert.deepStrictEqual(almanac.loadAttrs(content).errors, [
        { engine: 'caml', message: 'raw reason' },
        { engine: 'yaml', message: 'raw reason' },
      ]);
    });

  });

});

describe('contract: an attr map dumps as the block a note opens with', () => {

  const testDump = (cse: DumpCase) => (): void => {
    assert.strictEqual(almanac.dumpAttrs(cse.attrs, cse.opts), cse.expected);
  };

  describe('happy path', () => {

    it('caml by default: one line per attr, a list joined by commas', testDump({
      attrs: { title: 'Dune', tags: ['a', 'b'] },
      expected: ': title :: Dune\n'
              + ': tags :: a, b',
    }));

    it('yaml: a frontmatter block, a list as items', testDump({
      attrs: { title: 'Dune', tags: ['a', 'b'] },
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'title: Dune\n'
              + 'tags:\n'
              + '  - a\n'
              + '  - b\n'
              + '---',
    }));

    it('a caml format writes through caml in the vault\'s style', testDump({
      attrs: { title: 'Dune', author: '' },
      opts: { camlFormat: { format: 'pretty', prefix: true } },
      expected: ': title  :: Dune\n'
              + ': author ::',
    }));

  });

  describe('edge', () => {

    it('no attrs is the empty string', testDump({
      attrs: {},
      expected: '',
    }));

    it('no attrs under yaml is the empty string, with no fences', testDump({
      attrs: {},
      opts: { engine: 'yaml' },
      expected: '',
    }));

    it('a blank caml value is a bare key line', testDump({
      attrs: { author: '' },
      expected: ': author ::',
    }));

    it('a blank yaml value is a bare key', testDump({
      attrs: { author: '' },
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'author:\n'
              + '---',
    }));

    it('a yaml value that would read as something else is quoted', testDump({
      attrs: { title: 'a: b', done: 'yes', items: ['- x', ''] },
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'title: "a: b"\n'
              + 'done: "yes"\n'
              + 'items:\n'
              + '  - "- x"\n'
              + '  - ""\n'
              + '---',
    }));

    it('yaml leaves the caml format out', testDump({
      attrs: { title: 'Dune' },
      opts: { engine: 'yaml', camlFormat: { format: 'pretty', prefix: true } },
      expected: '---\n'
              + 'title: Dune\n'
              + '---',
    }));

    it('a caml format with no prefix and no space', testDump({
      attrs: { title: 'Dune', author: '' },
      opts: { camlFormat: { format: 'none', prefix: false } },
      expected: 'title::Dune\n'
              + 'author::',
    }));

  });

});

describe('contract: a read takes the first engine that declares the key', () => {

  const testGetVal = (cse: GetValCase) => (): void => {
    assert.deepStrictEqual(almanac.getVal(cse.content, cse.key, cse.opts), cse.expected);
  };

  describe('happy path', () => {

    it('a caml value', testGetVal({
      content: CAML,
      key: 'type',
      expected: 'entry',
    }));

    it('a yaml value', testGetVal({
      content: YAML,
      key: 'type',
      expected: 'entry',
    }));

    it('caml goes before yaml', testGetVal({
      content: MIXED,
      key: 'type',
      expected: 'fromcaml',
    }));

    it('engine yaml reads only the frontmatter', testGetVal({
      content: MIXED,
      key: 'type',
      opts: { engine: 'yaml' },
      expected: 'fromyaml',
    }));

    it('engine caml reads only caml', testGetVal({
      content: '---\n'
             + 'type: fromyaml\n'
             + '---\n',
      key: 'type',
      opts: { engine: 'caml' },
      expected: undefined,
    }));

  });

  describe('edge', () => {

    it('an absent key is undefined', testGetVal({
      content: CAML,
      key: 'nope',
      expected: undefined,
    }));

    it('a blank yaml key is the empty string', testGetVal({
      content: YAML,
      key: 'ctime',
      expected: '',
    }));

    it('a blank caml key is undefined', testGetVal({
      content: CAML,
      key: 'ctime',
      expected: undefined,
    }));

    it('a blank caml key falls through to the yaml value', testGetVal({
      content: '---\n'
             + 'ctime: 2026\n'
             + '---\n'
             + ': ctime ::\n',
      key: 'ctime',
      expected: '2026',
    }));

    it('a caml list is a list', testGetVal({
      content: ': tags ::\n'
             + '  - a\n'
             + '  - b\n',
      key: 'tags',
      expected: ['a', 'b'],
    }));

    it('a double quoted yaml value is unquoted', testGetVal({
      content: '---\n'
             + 'title: "a: b"\n'
             + '---\n',
      key: 'title',
      expected: 'a: b',
    }));

    it('a yaml value that only looks quoted stays as written', testGetVal({
      content: '---\n'
             + 'title: "a" b"\n'
             + '---\n',
      key: 'title',
      expected: '"a" b"',
    }));

    it('a yaml read skips a nested key of the same name', testGetVal({
      content: NESTED,
      key: 'title',
      expected: 'Old',
    }));

  });

});

describe('contract: writes change declared keys only, and keep the rest of the text', () => {

  const testWrites = (cse: WriteCase) => (): void => {
    const actual: WriteFacts = {
      setVal: almanac.setVal(cse.key, cse.value, cse.content),
      setIfEmpty: almanac.setVal(cse.key, cse.value, cse.content, { ifEmpty: true }),
      updateVal: almanac.updateVal(cse.key, cse.value, cse.content),
      initAttrs: almanac.initAttrs({ [cse.key]: cse.value }, cse.content),
      setAttrs: almanac.setAttrs({ [cse.key]: cse.value }, cse.content),
    };
    assert.deepStrictEqual(actual, cse.expected);
  };

  describe('happy path', () => {

    it('a filled caml key is overwritten, and never by a write-once verb', testWrites({
      key: 'type',
      value: 'note',
      content: CAML,
      expected: {
        setVal: ': type :: note\n'
              + ': ctime ::\n'
              + '\n'
              + 'body\n',
        setIfEmpty: null,
        updateVal: ': type :: note\n'
                 + ': ctime ::\n'
                 + '\n'
                 + 'body\n',
        initAttrs: CAML,
        setAttrs: ': type :: note\n'
                + ': ctime ::\n'
                + '\n'
                + 'body\n',
      },
    }));

    it('a filled yaml key is overwritten, and never by a write-once verb', testWrites({
      key: 'type',
      value: 'note',
      content: YAML,
      expected: {
        setVal: '---\n'
              + 'type: note\n'
              + 'ctime:\n'
              + '---\n'
              + 'body\n',
        setIfEmpty: null,
        updateVal: '---\n'
                 + 'type: note\n'
                 + 'ctime:\n'
                 + '---\n'
                 + 'body\n',
        initAttrs: YAML,
        setAttrs: '---\n'
                + 'type: note\n'
                + 'ctime:\n'
                + '---\n'
                + 'body\n',
      },
    }));

    it('a blank caml key is filled by every verb', testWrites({
      key: 'ctime',
      value: '2026',
      content: CAML,
      expected: {
        setVal: ': type :: entry\n'
              + ': ctime :: 2026\n'
              + '\n'
              + 'body\n',
        setIfEmpty: ': type :: entry\n'
                  + ': ctime :: 2026\n'
                  + '\n'
                  + 'body\n',
        updateVal: ': type :: entry\n'
                 + ': ctime :: 2026\n'
                 + '\n'
                 + 'body\n',
        initAttrs: ': type :: entry\n'
                 + ': ctime :: 2026\n'
                 + '\n'
                 + 'body\n',
        setAttrs: ': type :: entry\n'
                + ': ctime :: 2026\n'
                + '\n'
                + 'body\n',
      },
    }));

    it('a blank yaml key is filled by every verb', testWrites({
      key: 'ctime',
      value: '2026',
      content: YAML,
      expected: {
        setVal: '---\n'
              + 'type: entry\n'
              + 'ctime: 2026\n'
              + '---\n'
              + 'body\n',
        setIfEmpty: '---\n'
                  + 'type: entry\n'
                  + 'ctime: 2026\n'
                  + '---\n'
                  + 'body\n',
        updateVal: '---\n'
                 + 'type: entry\n'
                 + 'ctime: 2026\n'
                 + '---\n'
                 + 'body\n',
        initAttrs: '---\n'
                 + 'type: entry\n'
                 + 'ctime: 2026\n'
                 + '---\n'
                 + 'body\n',
        setAttrs: '---\n'
                + 'type: entry\n'
                + 'ctime: 2026\n'
                + '---\n'
                + 'body\n',
      },
    }));

    it('a key held in both engines is written in both', testWrites({
      key: 'type',
      value: 'note',
      content: BOTH,
      expected: {
        setVal: '---\n'
              + 'type: note\n'
              + '---\n'
              + ': type :: note\n'
              + '\n'
              + 'body\n',
        setIfEmpty: null,
        updateVal: '---\n'
                 + 'type: note\n'
                 + '---\n'
                 + ': type :: note\n'
                 + '\n'
                 + 'body\n',
        initAttrs: BOTH,
        setAttrs: '---\n'
                + 'type: note\n'
                + '---\n'
                + ': type :: note\n'
                + '\n'
                + 'body\n',
      },
    }));

  });

  describe('edge', () => {

    it('a key that looks like an attr in the body of a yaml note is left alone', testWrites({
      key: 'type',
      value: 'note',
      content: '---\n'
             + 'type: entry\n'
             + '---\n'
             + 'type: prose\n',
      expected: {
        setVal: '---\n'
              + 'type: note\n'
              + '---\n'
              + 'type: prose\n',
        setIfEmpty: null,
        updateVal: '---\n'
                 + 'type: note\n'
                 + '---\n'
                 + 'type: prose\n',
        initAttrs: '---\n'
                 + 'type: entry\n'
                 + '---\n'
                 + 'type: prose\n',
        setAttrs: '---\n'
                + 'type: note\n'
                + '---\n'
                + 'type: prose\n',
      },
    }));

  });

  describe('error', () => {

    it('an undeclared key is never added to caml', testWrites({
      key: 'nope',
      value: 'x',
      content: CAML,
      expected: {
        setVal: null,
        setIfEmpty: null,
        updateVal: null,
        initAttrs: CAML,
        setAttrs: null,
      },
    }));

    it('an undeclared key is never added to yaml', testWrites({
      key: 'nope',
      value: 'x',
      content: YAML,
      expected: {
        setVal: null,
        setIfEmpty: null,
        updateVal: null,
        initAttrs: YAML,
        setAttrs: null,
      },
    }));

    it('a note with no attrs gets none', testWrites({
      key: 'type',
      value: 'x',
      content: PLAIN,
      expected: {
        setVal: null,
        setIfEmpty: null,
        updateVal: null,
        initAttrs: PLAIN,
        setAttrs: null,
      },
    }));

  });

});

describe('contract: a write narrowed to one engine leaves the other alone', () => {

  const testSetVal = (cse: WriteOneCase) => (): void => {
    assert.strictEqual(almanac.setVal(cse.key, cse.value, cse.content, cse.opts), cse.expected);
  };

  const testUpdateVal = (cse: WriteOneCase) => (): void => {
    assert.strictEqual(almanac.updateVal(cse.key, cse.value, cse.content, cse.opts), cse.expected);
  };

  describe('setVal()', () => {

    describe('happy path', () => {

      it('engine caml writes only caml', testSetVal({
        key: 'type',
        value: 'note',
        content: MIXED,
        opts: { engine: 'caml' },
        expected: '---\n'
                + 'type: fromyaml\n'
                + '---\n'
                + ': type :: note\n'
                + '\n'
                + 'body\n',
      }));

      it('engine yaml writes only yaml', testSetVal({
        key: 'type',
        value: 'note',
        content: MIXED,
        opts: { engine: 'yaml' },
        expected: '---\n'
                + 'type: note\n'
                + '---\n'
                + ': type :: fromcaml\n'
                + '\n'
                + 'body\n',
      }));

    });

    describe('edge', () => {

      it('a yaml value that would read as something else is quoted', testSetVal({
        key: 'type',
        value: 'a: b',
        content: YAML,
        expected: '---\n'
                + 'type: "a: b"\n'
                + 'ctime:\n'
                + '---\n'
                + 'body\n',
      }));

      it('a yaml value holding $& is written as it is', testSetVal({
        key: 'type',
        value: '$&',
        content: YAML,
        expected: '---\n'
                + 'type: $&\n'
                + 'ctime:\n'
                + '---\n'
                + 'body\n',
      }));

    });

    describe('error', () => {

      it('engine caml on a key only yaml declares is null', testSetVal({
        key: 'type',
        value: 'note',
        content: YAML,
        opts: { engine: 'caml' },
        expected: null,
      }));

    });

  });

  describe('updateVal()', () => {

    describe('happy path', () => {

      it('engine caml updates only caml', testUpdateVal({
        key: 'type',
        value: 'note',
        content: MIXED,
        opts: { engine: 'caml' },
        expected: '---\n'
                + 'type: fromyaml\n'
                + '---\n'
                + ': type :: note\n'
                + '\n'
                + 'body\n',
      }));

      it('with no engine, only the engine whose value differs changes', testUpdateVal({
        key: 'type',
        value: 'fromcaml',
        content: MIXED,
        expected: '---\n'
                + 'type: fromcaml\n'
                + '---\n'
                + ': type :: fromcaml\n'
                + '\n'
                + 'body\n',
      }));

    });

    describe('edge', () => {

      it('an equal value is null, with nothing to change', testUpdateVal({
        key: 'type',
        value: 'entry',
        content: CAML,
        expected: null,
      }));

      it('a caml datetime written back as the same text is null', testUpdateVal({
        key: 'ctime',
        value: '2026-01-02T03:04:05.000Z',
        content: ': ctime :: 2026-01-02T03:04:05.000Z\n',
        expected: null,
      }));

      it('a blank caml key fills, even with the text null', testUpdateVal({
        key: 'ctime',
        value: 'null',
        content: CAML,
        expected: ': type :: entry\n'
                + ': ctime :: null\n'
                + '\n'
                + 'body\n',
      }));

    });

    describe('error', () => {

      it('engine yaml on a key only caml declares is null', testUpdateVal({
        key: 'type',
        value: 'note',
        content: CAML,
        opts: { engine: 'yaml' },
        expected: null,
      }));

    });

  });

});

describe('contract: a yaml set replaces the whole value of the top level key', () => {

  const testSetVal = (cse: WriteOneCase) => (): void => {
    assert.strictEqual(almanac.setVal(cse.key, cse.value, cse.content, cse.opts), cse.expected);
  };

  describe('happy path', () => {

    it('a set on a yaml block scalar replaces its whole value', testSetVal({
      key: 'title',
      value: 'New',
      content: '---\n'
             + 'title: |\n'
             + '  line one\n'
             + '\n'
             + '  line two\n'
             + 'next: x\n'
             + '---\n',
      expected: '---\n'
              + 'title: New\n'
              + 'next: x\n'
              + '---\n',
    }));

    it('a set on an indented yaml list replaces its whole value', testSetVal({
      key: 'tags',
      value: 'x',
      content: '---\n'
             + 'tags:\n'
             + '  - a\n'
             + '  - b\n'
             + 'next: x\n'
             + '---\n',
      expected: '---\n'
              + 'tags: x\n'
              + 'next: x\n'
              + '---\n',
    }));

    it('a set on a yaml list with unindented items replaces its whole value', testSetVal({
      key: 'tags',
      value: 'x',
      content: '---\n'
             + 'tags:\n'
             + '- a\n'
             + '- b\n'
             + '---\n',
      expected: '---\n'
              + 'tags: x\n'
              + '---\n',
    }));

  });

  describe('edge', () => {

    it('a set on a yaml key leaves a nested key of the same name alone', testSetVal({
      key: 'title',
      value: 'New',
      content: NESTED,
      expected: '---\n'
              + 'book:\n'
              + '  title: Inner\n'
              + 'title: New\n'
              + '---\n'
              + 'body\n',
    }));

    it('a blank line between two keys stays', testSetVal({
      key: 'title',
      value: 'New',
      content: '---\n'
             + 'title: Old\n'
             + '\n'
             + 'next: x\n'
             + '---\n',
      expected: '---\n'
              + 'title: New\n'
              + '\n'
              + 'next: x\n'
              + '---\n',
    }));

  });

  describe('error', () => {

    it('a write-once set on a yaml list is null; a list is not blank', testSetVal({
      key: 'tags',
      value: 'x',
      content: '---\n'
             + 'tags:\n'
             + '  - a\n'
             + '---\n',
      opts: { ifEmpty: true },
      expected: null,
    }));

    it('a write-once set skips a blank nested key; the filled top level key is null', testSetVal({
      key: 'ctime',
      value: 'now',
      content: '---\n'
             + 'book:\n'
             + '  ctime:\n'
             + 'ctime: then\n'
             + '---\n',
      opts: { ifEmpty: true },
      expected: null,
    }));

  });

});

describe('contract: create and save stamps write many keys at once', () => {

  const testStamps = (cse: StampCase) => (): void => {
    assert.deepStrictEqual(
      {
        initAttrs: almanac.initAttrs(cse.attrs, cse.content),
        setAttrs: almanac.setAttrs(cse.attrs, cse.content),
      },
      cse.expected,
    );
  };

  describe('happy path', () => {

    it('init fills each blank key; set overwrites each declared key', testStamps({
      attrs: { id: 'abc', ctime: 'now', nope: 'x' },
      content: ': id ::\n'
             + ': ctime :: then\n'
             + '\n'
             + 'body\n',
      expected: {
        initAttrs: ': id :: abc\n'
                 + ': ctime :: then\n'
                 + '\n'
                 + 'body\n',
        setAttrs: ': id :: abc\n'
                + ': ctime :: now\n'
                + '\n'
                + 'body\n',
      },
    }));

  });

  describe('edge', () => {

    it('values already there; init keeps the text and set is null', testStamps({
      attrs: { mtime: 'then' },
      content: ': mtime :: then\n'
             + '\n'
             + 'body\n',
      expected: {
        initAttrs: ': mtime :: then\n'
                 + '\n'
                 + 'body\n',
        setAttrs: null,
      },
    }));

  });

});

describe('contract: renaming a key keeps its value', () => {

  const testRename = (cse: RenameCase) => (): void => {
    assert.strictEqual(
      almanac.renameKey('type', cse.newKey ?? 'kind', cse.content, cse.opts),
      cse.expected,
    );
  };

  describe('happy path', () => {

    it('in both engines', testRename({
      content: BOTH,
      expected: '---\n'
              + 'kind: entry\n'
              + '---\n'
              + ': kind :: entry\n'
              + '\n'
              + 'body\n',
    }));

    it('in caml alone', testRename({
      content: BOTH,
      opts: { engine: 'caml' },
      expected: '---\n'
              + 'type: entry\n'
              + '---\n'
              + ': kind :: entry\n'
              + '\n'
              + 'body\n',
    }));

    it('in yaml alone', testRename({
      content: BOTH,
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'kind: entry\n'
              + '---\n'
              + ': type :: entry\n'
              + '\n'
              + 'body\n',
    }));

  });

  describe('edge', () => {

    it('an absent key leaves the text as it was', testRename({
      content: PLAIN,
      expected: PLAIN,
    }));

    it('a yaml rename leaves a nested key of the same name alone', testRename({
      content: '---\n'
             + 'book:\n'
             + '  type: novel\n'
             + 'type: entry\n'
             + '---\n',
      expected: '---\n'
              + 'book:\n'
              + '  type: novel\n'
              + 'kind: entry\n'
              + '---\n',
    }));

    it('a new yaml key holding $& is written as it is', testRename({
      content: YAML,
      newKey: '$&',
      expected: '---\n'
              + '$&: entry\n'
              + 'ctime:\n'
              + '---\n'
              + 'body\n',
    }));

  });

});

describe('contract: merging a key onto an existing key keeps both values', () => {

  const testMerge = (cse: MergeCase) => (): void => {
    assert.strictEqual(almanac.mergeKey('type', 'kind', cse.content, cse.opts), cse.expected);
  };

  const testMergeError = (cse: MergeErrorCase) => (): void => {
    assert.throws(() => almanac.mergeKey('type', 'kind', cse.content), { message: cse.message });
  };

  // a key merged onto itself
  const testMergeSame = (cse: MergeCase) => (): void => {
    assert.strictEqual(almanac.mergeKey('type', 'type', cse.content, cse.opts), cse.expected);
  };

  describe('happy path', () => {

    it('yaml: a scalar onto a scalar makes a block list, in document order', testMerge({
      content: '---\n'
             + 'kind: a\n'
             + 'type: b\n'
             + '---\n'
             + 'body\n',
      expected: '---\n'
              + 'kind:\n'
              + '  - a\n'
              + '  - b\n'
              + '---\n'
              + 'body\n',
    }));

    it('yaml: a scalar onto a block list joins the list', testMerge({
      content: '---\n'
             + 'kind:\n'
             + '  - a\n'
             + '  - b\n'
             + 'type: c\n'
             + '---\n',
      expected: '---\n'
              + 'kind:\n'
              + '  - a\n'
              + '  - b\n'
              + '  - c\n'
              + '---\n',
    }));

    it('yaml: a block list onto a scalar takes the list syntax, the scalar first', testMerge({
      content: '---\n'
             + 'kind: a\n'
             + 'type:\n'
             + '  - b\n'
             + '  - c\n'
             + '---\n',
      expected: '---\n'
              + 'kind:\n'
              + '  - a\n'
              + '  - b\n'
              + '  - c\n'
              + '---\n',
    }));

    it('yaml: a block list onto a block list keeps the existing list\'s indent', testMerge({
      content: '---\n'
             + 'kind:\n'
             + '- a\n'
             + 'type:\n'
             + '  - b\n'
             + '---\n',
      expected: '---\n'
              + 'kind:\n'
              + '- a\n'
              + '- b\n'
              + '---\n',
    }));

    it('yaml: a flow list onto a flow list', testMerge({
      content: '---\n'
             + 'kind: [a, b]\n'
             + 'type: [c]\n'
             + '---\n',
      expected: '---\n'
              + 'kind: [a, b, c]\n'
              + '---\n',
    }));

    it('yaml: a scalar onto a flow list joins the list', testMerge({
      content: '---\n'
             + 'kind: [a]\n'
             + 'type: b\n'
             + '---\n',
      expected: '---\n'
              + 'kind: [a, b]\n'
              + '---\n',
    }));

    it('yaml: an old key above the existing key contributes its value first', testMerge({
      content: '---\n'
             + 'type: a\n'
             + 'kind: b\n'
             + '---\n',
      expected: '---\n'
              + 'kind:\n'
              + '  - a\n'
              + '  - b\n'
              + '---\n',
    }));

    it('yaml: every other line stays as written', testMerge({
      content: '---\n'
             + 'title: T\n'
             + 'kind: a\n'
             + '# a comment\n'
             + 'other: x\n'
             + 'type: b\n'
             + 'last: y\n'
             + '---\n'
             + ': tags :: t\n'
             + '\n'
             + 'body\n',
      expected: '---\n'
              + 'title: T\n'
              + 'kind:\n'
              + '  - a\n'
              + '  - b\n'
              + '# a comment\n'
              + 'other: x\n'
              + 'last: y\n'
              + '---\n'
              + ': tags :: t\n'
              + '\n'
              + 'body\n',
    }));

    it('caml: the renamed line stays beside the existing one', testMerge({
      content: ': kind :: a\n'
             + ': type :: b\n'
             + '\n'
             + 'body\n',
      expected: ': kind :: a\n'
              + ': kind :: b\n'
              + '\n'
              + 'body\n',
    }));

    it('in both engines', testMerge({
      content: '---\n'
             + 'kind: a\n'
             + 'type: b\n'
             + '---\n'
             + ': kind :: a\n'
             + ': type :: b\n'
             + '\n'
             + 'body\n',
      expected: '---\n'
              + 'kind:\n'
              + '  - a\n'
              + '  - b\n'
              + '---\n'
              + ': kind :: a\n'
              + ': kind :: b\n'
              + '\n'
              + 'body\n',
    }));

  });

  describe('edge', () => {

    it('yaml: the same key is a no op', testMergeSame({
      content: '---\n'
             + 'type: a\n'
             + '---\n'
             + 'body\n',
      expected: '---\n'
              + 'type: a\n'
              + '---\n'
              + 'body\n',
    }));

    it('caml: the same key is a no op', testMergeSame({
      content: CAML,
      expected: CAML,
    }));

    it('the same key in both engines is a no op', testMergeSame({
      content: BOTH,
      expected: BOTH,
    }));

    it(
      'yaml: an existing key on the block\'s last line keeps the closing fence on its own line',
      testMerge({
        content: '---\n'
               + 'type: b\n'
               + 'kind: a\n'
               + '---\n'
               + 'body\n',
        expected: '---\n'
                + 'kind:\n'
                + '  - b\n'
                + '  - a\n'
                + '---\n'
                + 'body\n',
      }),
    );

    it('a new key the text does not hold is a plain rename', testMerge({
      content: BOTH,
      expected: '---\n'
              + 'kind: entry\n'
              + '---\n'
              + ': kind :: entry\n'
              + '\n'
              + 'body\n',
    }));

    it('an absent old key leaves the text as it was', testMerge({
      content: PLAIN,
      expected: PLAIN,
    }));

    it('engine caml leaves the yaml alone', testMerge({
      content: '---\n'
             + 'kind: a\n'
             + 'type: b\n'
             + '---\n'
             + ': kind :: a\n'
             + ': type :: b\n',
      opts: { engine: 'caml' },
      expected: '---\n'
              + 'kind: a\n'
              + 'type: b\n'
              + '---\n'
              + ': kind :: a\n'
              + ': kind :: b\n',
    }));

    it('engine yaml leaves the caml alone', testMerge({
      content: '---\n'
             + 'kind: a\n'
             + 'type: b\n'
             + '---\n'
             + ': kind :: a\n'
             + ': type :: b\n',
      opts: { engine: 'yaml' },
      expected: '---\n'
              + 'kind:\n'
              + '  - a\n'
              + '  - b\n'
              + '---\n'
              + ': kind :: a\n'
              + ': type :: b\n',
    }));

    it('yaml: quoted items keep their quotes, commas inside them included', testMerge({
      content: '---\n'
             + 'kind: "a, b"\n'
             + 'type: [c, "d, e"]\n'
             + '---\n',
      expected: '---\n'
              + 'kind: ["a, b", c, "d, e"]\n'
              + '---\n',
    }));

    it('yaml: a blank old key contributes nothing and its line goes', testMerge({
      content: '---\n'
             + 'kind: a\n'
             + 'type:\n'
             + '---\n',
      expected: '---\n'
              + 'kind: a\n'
              + '---\n',
    }));

    it('yaml: a crlf note folds with crlf lines', testMerge({
      content: '---\r\n'
             + 'kind: a\r\n'
             + 'type: b\r\n'
             + '---\r\n'
             + 'body\r\n',
      expected: '---\r\n'
              + 'kind:\r\n'
              + '  - a\r\n'
              + '  - b\r\n'
              + '---\r\n'
              + 'body\r\n',
    }));

  });

  describe('error', () => {

    it(
      'yaml: an existing key holding a mapping throws naming the key and the shape',
      testMergeError({
        content: '---\n'
               + 'kind:\n'
               + '  x: 1\n'
               + 'type: b\n'
               + '---\n',
        message: /^mergeKey: yaml "kind" holds a mapping, not a scalar or a list of scalars$/,
      }),
    );

    it(
      'yaml: an old key holding a block scalar throws naming the key and the shape',
      testMergeError({
        content: '---\n'
               + 'kind: a\n'
               + 'type: |\n'
               + '  text\n'
               + '---\n',
        message: /^mergeKey: yaml "type" holds a block scalar, not a scalar or a list of scalars$/,
      }),
    );

    it('yaml: a flow mapping throws naming the key and the shape', testMergeError({
      content: '---\n'
             + 'kind: { x: 1 }\n'
             + 'type: b\n'
             + '---\n',
      message: /^mergeKey: yaml "kind" holds a mapping, not a scalar or a list of scalars$/,
    }));

    it(
      'yaml: a list item that is not a scalar throws naming the key and the shape',
      testMergeError({
        content: '---\n'
               + 'kind:\n'
               + '  - x: 1\n'
               + 'type: b\n'
               + '---\n',
        message: /^mergeKey: yaml "kind" holds a nested list item, not a scalar or a list of scalars$/,
      }),
    );

    it(
      'yaml: a scalar that runs over several lines throws naming the key and the shape',
      testMergeError({
        content: '---\n'
               + 'kind: a\n'
               + '  continued\n'
               + 'type: b\n'
               + '---\n',
        message: /^mergeKey: yaml "kind" holds a multi-line scalar, not a scalar or a list of scalars$/,
      }),
    );

  });

});

describe('contract: a note carries one durable id', () => {

  const testId = (cse: IdCase) => (): void => {
    assert.deepStrictEqual(almanac.checkID(cse.content, cse.engine, () => 'new'), cse.expected);
  };

  describe('happy path', () => {

    it('an existing id is echoed and the text kept', testId({
      content: ': id :: old\n'
             + '\n'
             + 'body\n',
      engine: 'caml',
      expected: { content: ': id :: old\n'
                         + '\n'
                         + 'body\n', id: 'old', changed: false },
    }));

    it('a blank caml id is filled in place, whatever the engine', testId({
      content: ': title :: x\n'
             + ': id    ::\n'
             + '\n'
             + 'body\n',
      engine: 'yaml',
      expected: { content: ': title :: x\n'
                         + ': id    :: new\n'
                         + '\n'
                         + 'body\n', id: 'new', changed: true },
    }));

    it('a blank yaml id is filled in place, whatever the engine', testId({
      content: '---\n'
             + 'title: x\n'
             + 'id:\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: { content: '---\n'
                         + 'title: x\n'
                         + 'id: new\n'
                         + '---\n'
                         + 'body\n', id: 'new', changed: true },
    }));

    it('frontmatter without an id gains one', testId({
      content: '---\n'
             + 'title: x\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: { content: '---\n'
                         + 'id: new\n'
                         + 'title: x\n'
                         + '---\n'
                         + 'body\n', id: 'new', changed: true },
    }));

    it('a note with no attrs gains a caml block', testId({
      content: 'body\n',
      engine: 'caml',
      expected: { content: ': id :: new\n'
                         + 'body\n', id: 'new', changed: true },
    }));

    it('a note with no attrs gains a yaml block', testId({
      content: 'body\n',
      engine: 'yaml',
      expected: { content: '---\n'
                         + 'id: new\n'
                         + '---\n'
                         + '\n'
                         + 'body\n', id: 'new', changed: true },
    }));

  });

  describe('edge', () => {

    it('a scalar frontmatter is markdown, not a block; a caml id line goes on top', testId({
      content: '---\n'
             + 'Title\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: { content: ': id :: new\n'
                         + '---\n'
                         + 'Title\n'
                         + '---\n'
                         + 'body\n', id: 'new', changed: true },
    }));

    it('a scalar frontmatter is markdown, not a block; a yaml block goes on top', testId({
      content: '---\n'
             + 'Title\n'
             + '---\n'
             + 'body\n',
      engine: 'yaml',
      expected: { content: '---\n'
                         + 'id: new\n'
                         + '---\n'
                         + '\n'
                         + '---\n'
                         + 'Title\n'
                         + '---\n'
                         + 'body\n', id: 'new', changed: true },
    }));

    it('a crlf frontmatter with a blank id gets the id on that line, its crlf kept', testId({
      content: '---\r\n'
             + 'id:\r\n'
             + 'title: x\r\n'
             + '---\r\n'
             + 'body\r\n',
      engine: 'caml',
      expected: {
        content: '---\r\n'
               + 'id: new\r\n'
               + 'title: x\r\n'
               + '---\r\n'
               + 'body\r\n',
        id: 'new',
        changed: true,
      },
    }));

    it('a crlf caml block with a blank id gets the id on that line, its crlf kept', testId({
      content: ': id ::\r\n'
             + ': title :: x\r\n'
             + '\r\n'
             + 'body\r\n',
      engine: 'caml',
      expected: {
        content: ': id :: new\r\n'
               + ': title :: x\r\n'
               + '\r\n'
               + 'body\r\n',
        id: 'new',
        changed: true,
      },
    }));

    it('ids that agree are one id', testId({
      content: '---\n'
             + 'id: same\n'
             + '---\n'
             + ': id :: same\n'
             + '\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: same\n'
               + '---\n'
               + ': id :: same\n'
               + '\n'
               + 'body\n',
        id: 'same',
        changed: false,
      },
    }));

    it('a caml id that reads as a number is kept; no second id is written', testId({
      content: ': id :: 123\n'
             + '\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: ': id :: 123\n'
               + '\n'
               + 'body\n',
        id: '123',
        changed: false,
      },
    }));

    it('a yaml id that reads as a number is kept; no second id is written', testId({
      content: '---\n'
             + 'id: 123\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: 123\n'
               + '---\n'
               + 'body\n',
        id: '123',
        changed: false,
      },
    }));

    it('a caml id with leading zeros keeps its text', testId({
      content: ': id :: 007\n'
             + '\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: ': id :: 007\n'
               + '\n'
               + 'body\n',
        id: '007',
        changed: false,
      },
    }));

    it('a yaml id with leading zeros keeps its text', testId({
      content: '---\n'
             + 'id: 007\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: 007\n'
               + '---\n'
               + 'body\n',
        id: '007',
        changed: false,
      },
    }));

    it('a caml id that reads as a float keeps its text', testId({
      content: ': id :: 1e3\n'
             + '\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: ': id :: 1e3\n'
               + '\n'
               + 'body\n',
        id: '1e3',
        changed: false,
      },
    }));

    it('a yaml id that reads as a float keeps its text', testId({
      content: '---\n'
             + 'id: 1e3\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: 1e3\n'
               + '---\n'
               + 'body\n',
        id: '1e3',
        changed: false,
      },
    }));

    it('a caml id that reads as a date keeps its text; no second id is written', testId({
      content: ': id :: 2024-01-01\n'
             + '\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: ': id :: 2024-01-01\n'
               + '\n'
               + 'body\n',
        id: '2024-01-01',
        changed: false,
      },
    }));

    it('a yaml id that reads as a date keeps its text; no second id is written', testId({
      content: '---\n'
             + 'id: 2024-01-01\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: 2024-01-01\n'
               + '---\n'
               + 'body\n',
        id: '2024-01-01',
        changed: false,
      },
    }));

    it('a caml id that reads as a boolean keeps its text; no second id is written', testId({
      content: ': id :: true\n'
             + '\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: ': id :: true\n'
               + '\n'
               + 'body\n',
        id: 'true',
        changed: false,
      },
    }));

    it('a yaml id that reads as a boolean keeps its text; no second id is written', testId({
      content: '---\n'
             + 'id: true\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: true\n'
               + '---\n'
               + 'body\n',
        id: 'true',
        changed: false,
      },
    }));

    it('a quoted yaml id reads without its quotes', testId({
      content: '---\n'
             + 'id: "007"\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: "007"\n'
               + '---\n'
               + 'body\n',
        id: '007',
        changed: false,
      },
    }));

    it('an explicit tag on another key leaves a text id as it is', testId({
      content: '---\n'
             + 'id: abc\n'
             + 'other: !!int 5\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: abc\n'
               + 'other: !!int 5\n'
               + '---\n'
               + 'body\n',
        id: 'abc',
        changed: false,
      },
    }));

    it('an explicit tag on another key and no id gains one below the opening fence', testId({
      content: '---\n'
             + 'other: !!int 5\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: new\n'
               + 'other: !!int 5\n'
               + '---\n'
               + 'body\n',
        id: 'new',
        changed: true,
      },
    }));

    it(
      'a caml id beside a frontmatter that does not parse is read, and nothing is written',
      testId({
        content: '---\n'
               + 'key: [unclosed\n'
               + '---\n'
               + ': id :: old\n'
               + '\n'
               + 'body\n',
        engine: 'caml',
        expected: {
          content: '---\n'
                 + 'key: [unclosed\n'
                 + '---\n'
                 + ': id :: old\n'
                 + '\n'
                 + 'body\n',
          id: 'old',
          changed: false,
        },
      }),
    );

  });

  describe('error', () => {

    it(
      'a frontmatter that does not parse refuses the write; the parser\'s reason rides error',
      () => {
        const content: string = '---\n'
                              + 'key: [unclosed\n'
                              + '---\n'
                              + 'body\n';
        const result: almanac.CheckIdResult = almanac.checkID(content, 'caml', () => 'new');
        const { error, ...rest } = result;
        assert.deepStrictEqual(rest, { content, id: '', changed: false });
        assert.ok(error !== undefined);
        assert.match(
          error,
          /^no id is written, because the frontmatter can't be read as attrs: unexpected end of the stream/,
        );
      },
    );

    it(
      'a blank caml id beside a frontmatter that does not parse is refused too',
      () => {
        const content: string = '---\n'
                              + 'key: [unclosed\n'
                              + '---\n'
                              + ': id ::\n'
                              + '\n'
                              + 'body\n';
        const result: almanac.CheckIdResult = almanac.checkID(content, 'caml', () => 'new');
        const { error, ...rest } = result;
        assert.deepStrictEqual(rest, { content, id: '', changed: false });
        assert.ok(error !== undefined);
        assert.match(error, /^no id is written, because the frontmatter can't be read as attrs: /);
      },
    );

    it('a frontmatter that is a list refuses the write; the error names the list', testId({
      content: '---\n'
             + '- a\n'
             + '- b\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + '- a\n'
               + '- b\n'
               + '---\n'
               + 'body\n',
        id: '',
        changed: false,
        error: 'no id is written, because the frontmatter can\'t be read as attrs:'
             + ' the frontmatter is a list, not `key: value` attrs',
      },
    }));

    it(
      'a caml id that holds a list is left alone and comes back as data, with its first value',
      testId({
        content: ': id :: a, b\n'
               + '\n'
               + 'body\n',
        engine: 'caml',
        expected: {
          content: ': id :: a, b\n'
                 + '\n'
                 + 'body\n',
          id: 'a',
          changed: false,
          error: 'the id attr holds several values ("a", "b"), not one id',
        },
      }),
    );

    it('two caml id lines are several values and come back as data, with the first', testId({
      content: ': id :: a\n'
             + ': id :: b\n'
             + '\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: ': id :: a\n'
               + ': id :: b\n'
               + '\n'
               + 'body\n',
        id: 'a',
        changed: false,
        error: 'the id attr holds several values ("a", "b"), not one id',
      },
    }));

    it(
      'a yaml id that holds a list is left alone and comes back as data, with its first value',
      testId({
        content: '---\n'
               + 'id:\n'
               + '- a\n'
               + '- b\n'
               + '---\n'
               + 'body\n',
        engine: 'caml',
        expected: {
          content: '---\n'
                 + 'id:\n'
                 + '- a\n'
                 + '- b\n'
                 + '---\n'
                 + 'body\n',
          id: 'a',
          changed: false,
          error: 'the id attr holds several values ("a", "b"), not one id',
        },
      }),
    );

    it(
      'a yaml id typed by an explicit tag is left alone and comes back as data from its typed value',
      () => {
        const content: string = '---\n'
                              + 'id: !!int 007\n'
                              + '---\n'
                              + 'body\n';
        const result: almanac.CheckIdResult = almanac.checkID(content, 'caml', () => 'new');
        const { error, ...rest } = result;
        assert.deepStrictEqual(rest, { content, id: '7', changed: false });
        assert.ok(error !== undefined);
        assert.match(error, /^the yaml id "7" comes from its typed value, not its text: unknown tag/);
      },
    );

    it(
      'a yaml id typed by an explicit timestamp tag comes back as data from its typed value',
      () => {
        const content: string = '---\n'
                              + 'id: !!timestamp 2024-01-01\n'
                              + '---\n'
                              + 'body\n';
        const result: almanac.CheckIdResult = almanac.checkID(content, 'caml', () => 'new');
        const { error, ...rest } = result;
        assert.deepStrictEqual(rest, { content, id: '2024-01-01T00:00:00.000Z', changed: false });
        assert.ok(error !== undefined);
        assert.match(error, /^the yaml id "2024-01-01T00:00:00.000Z" comes from its typed value/);
      },
    );

    it('ids that disagree come back as data, with the caml one', testId({
      content: '---\n'
             + 'id: fromyaml\n'
             + '---\n'
             + ': id :: fromcaml\n'
             + '\n'
             + 'body\n',
      engine: 'caml',
      expected: {
        content: '---\n'
               + 'id: fromyaml\n'
               + '---\n'
               + ': id :: fromcaml\n'
               + '\n'
               + 'body\n',
        id: 'fromcaml',
        changed: false,
        error: 'conflicting id fields in one file — caml "fromcaml" vs yaml "fromyaml"',
      },
    }));

  });

});

describe('contract: an id is written into the block the note uses', () => {

  const testInject = (cse: InjectCase) => (): void => {
    assert.strictEqual(almanac.injectId(cse.content, cse.id ?? 'new', cse.engine), cse.expected);
  };

  const testInjectError = (cse: InjectErrorCase) => (): void => {
    assert.throws(() => almanac.injectId(cse.content, 'new', cse.engine), { message: cse.message });
  };

  describe('happy path', () => {

    it('a blank caml id fills in place, its padding kept', testInject({
      content: ': title :: x\n'
             + ': id    ::\n',
      engine: 'caml',
      expected: ': title :: x\n'
              + ': id    :: new\n',
    }));

    it('a blank yaml id fills in place', testInject({
      content: '---\n'
             + 'id:\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: '---\n'
              + 'id: new\n'
              + '---\n'
              + 'body\n',
    }));

    it('a frontmatter with no id gains one below its opening fence', testInject({
      content: '---\n'
             + 'title: x\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: '---\n'
              + 'id: new\n'
              + 'title: x\n'
              + '---\n'
              + 'body\n',
    }));

    it('no attr block; engine caml puts a caml line on top', testInject({
      content: 'body\n',
      engine: 'caml',
      expected: ': id :: new\n'
              + 'body\n',
    }));

    it('no attr block; engine yaml puts a frontmatter block on top', testInject({
      content: 'body\n',
      engine: 'yaml',
      expected: '---\n'
              + 'id: new\n'
              + '---\n'
              + '\n'
              + 'body\n',
    }));

    it(
      'a frontmatter that is one scalar is markdown, not a block; a caml line goes on top',
      testInject({
        content: '---\n'
               + 'Title\n'
               + '---\n'
               + 'body\n',
        engine: 'caml',
        expected: ': id :: new\n'
                + '---\n'
                + 'Title\n'
                + '---\n'
                + 'body\n',
      }),
    );

    it(
      'a frontmatter that is one scalar is markdown, not a block; a yaml block goes on top',
      testInject({
        content: '---\n'
               + 'Title\n'
               + '---\n'
               + 'body\n',
        engine: 'yaml',
        expected: '---\n'
                + 'id: new\n'
                + '---\n'
                + '\n'
                + '---\n'
                + 'Title\n'
                + '---\n'
                + 'body\n',
      }),
    );

  });

  describe('edge', () => {

    it('a blank caml id with no prefix fills in place', testInject({
      content: 'id ::\n'
             + 'body\n',
      engine: 'caml',
      expected: 'id :: new\n'
              + 'body\n',
    }));

    it('an empty frontmatter gains the id', testInject({
      content: '---\n'
             + '---\n'
             + 'body\n',
      engine: 'caml',
      expected: '---\n'
              + 'id: new\n'
              + '---\n'
              + 'body\n',
    }));

    it('a frontmatter that never closes is not a block; a caml line goes on top', testInject({
      content: '---\n'
             + 'title: x\n'
             + 'body\n',
      engine: 'caml',
      expected: ': id :: new\n'
              + '---\n'
              + 'title: x\n'
              + 'body\n',
    }));

    it('a crlf note gains a crlf caml line', testInject({
      content: 'body\r\n'
             + 'more\r\n',
      engine: 'caml',
      expected: ': id :: new\r\n'
              + 'body\r\n'
              + 'more\r\n',
    }));

    it('a crlf frontmatter gains a crlf id line', testInject({
      content: '---\r\n'
             + 'title: x\r\n'
             + '---\r\n'
             + 'body\r\n',
      engine: 'caml',
      expected: '---\r\n'
              + 'id: new\r\n'
              + 'title: x\r\n'
              + '---\r\n'
              + 'body\r\n',
    }));

    it('a blank crlf yaml id fills in place, its crlf kept, with no second id line', testInject({
      content: '---\r\n'
             + 'id:\r\n'
             + 'title: x\r\n'
             + '---\r\n'
             + 'body\r\n',
      engine: 'caml',
      expected: '---\r\n'
              + 'id: new\r\n'
              + 'title: x\r\n'
              + '---\r\n'
              + 'body\r\n',
    }));

    it('a blank crlf caml id fills in place, its crlf kept, with no second id line', testInject({
      content: ': id ::\r\n'
             + 'body\r\n',
      engine: 'caml',
      expected: ': id :: new\r\n'
              + 'body\r\n',
    }));

    it('a blank nested yaml id is left alone; the top level gains one', testInject({
      content: '---\n'
             + 'book:\n'
             + '  id:\n'
             + '---\n',
      engine: 'caml',
      expected: '---\n'
              + 'id: new\n'
              + 'book:\n'
              + '  id:\n'
              + '---\n',
    }));

    it('an empty note is just the id line', testInject({
      content: '',
      engine: 'caml',
      expected: ': id :: new\n',
    }));

    it('an id holding $& fills a blank caml id as it is', testInject({
      content: ': id ::\n',
      id: '$&',
      engine: 'caml',
      expected: ': id :: $&\n',
    }));

    it('an id holding $& fills a blank yaml id as it is', testInject({
      content: '---\n'
             + 'id:\n'
             + '---\n',
      id: '$&',
      engine: 'caml',
      expected: '---\n'
              + 'id: $&\n'
              + '---\n',
    }));

  });

  describe('error', () => {

    it('a frontmatter that is a list throws; nothing is written', testInjectError({
      content: '---\n'
             + '- a\n'
             + '- b\n'
             + '---\n'
             + 'body\n',
      engine: 'yaml',
      message: /^injectId: no id is written, because the frontmatter can't be read as attrs: the frontmatter is a list, not `key: value` attrs$/,
    }));

    it(
      'a frontmatter that does not parse throws; the parser\'s reason rides the message',
      testInjectError({
        content: '---\n'
               + 'key: [unclosed\n'
               + '---\n'
               + 'body\n',
        engine: 'caml',
        message: /^injectId: no id is written, because the frontmatter can't be read as attrs: unexpected end of the stream/,
      }),
    );

    it(
      'a blank yaml id inside a frontmatter that does not parse is not filled; the write throws',
      testInjectError({
        content: '---\n'
               + 'id:\n'
               + 'key: [unclosed\n'
               + '---\n'
               + 'body\n',
        engine: 'caml',
        message: /^injectId: no id is written, because the frontmatter can't be read as attrs: unexpected end of the stream/,
      }),
    );

  });

});

describe('contract: an attr block blanks to its line breaks', () => {

  const testBlank = (cse: BlankCase) => (): void => {
    assert.strictEqual(almanac.blankAttrs(cse.content), cse.expected);
  };

  describe('happy path', () => {

    it('frontmatter and a body', testBlank({
      content: '---\n'
             + 'a: 1\n'
             + 'b: 2\n'
             + '---\n'
             + '\n'
             + 'body\n',
      expected: '\n\n\n\n\nbody\n',
    }));

    it('caml is not frontmatter, yet it is blanked', testBlank({
      content: ': a :: 1\n'
             + '\n'
             + 'body\n',
      expected: '\n\nbody\n',
    }));

  });

  describe('edge', () => {

    it('a block that never closes is body', testBlank({
      content: '---\n'
             + 'a: 1\n'
             + 'body\n',
      expected: '---\n'
              + 'a: 1\n'
              + 'body\n',
    }));

    it('four dashes on line 1 are no fence, so the note is body', testBlank({
      content: '----\n'
             + 'a: 1\n'
             + '---\n'
             + 'body\n',
      expected: '----\n'
              + 'a: 1\n'
              + '---\n'
              + 'body\n',
    }));

    it('a rule further down is body', testBlank({
      content: 'body\n'
             + '---\n'
             + 'more\n'
             + '---\n',
      expected: 'body\n'
              + '---\n'
              + 'more\n'
              + '---\n',
    }));

    it('an empty note', testBlank({
      content: '',
      expected: '',
    }));

    it('crlf line breaks are kept when blanked', testBlank({
      content: '---\r\n'
             + 'a: 1\r\n'
             + '---\r\n'
             + 'body\r\n',
      expected: '\r\n\r\n\r\nbody\r\n',
    }));

  });

});

describe('contract: a doc splits into the attrs that open it and its body', () => {

  const testSplit = (cse: SplitCase) => (): void => {
    assert.deepStrictEqual(almanac.splitAttrs(cse.content), cse.expected);
  };

  describe('happy path', () => {

    it('frontmatter, a caml block and the blank lines among them, then the body', testSplit({
      content: '---\n'
             + 'a: 1\n'
             + '---\n'
             + ': b :: 2\n'
             + '\n'
             + ': c :: 3\n'
             + '\n'
             + '- [[x]]\n',
      expected: {
        prefix: '---\n'
              + 'a: 1\n'
              + '---\n'
              + ': b :: 2\n'
              + '\n'
              + ': c :: 3\n'
              + '\n',
        body: '- [[x]]\n',
      },
    }));

    it('a doc of attrs alone is all prefix', testSplit({
      content: ': title :: x\n',
      expected: { prefix: ': title :: x\n', body: '' },
    }));

  });

  describe('edge', () => {

    it('no attrs is all body', testSplit({
      content: 'body\n',
      expected: { prefix: '', body: 'body\n' },
    }));

    it('an attr further down stays in the body', testSplit({
      content: ': a :: 1\n'
             + '\n'
             + 'body\n'
             + ': b :: 2\n',
      expected: {
        prefix: ': a :: 1\n'
              + '\n',
        body: 'body\n'
            + ': b :: 2\n',
      },
    }));

    it('a caml list attr keeps its items in the prefix', testSplit({
      content: ': tags ::\n'
             + '  - a\n'
             + '  - b\n'
             + '\n'
             + '- [[x]]\n',
      expected: {
        prefix: ': tags ::\n'
              + '  - a\n'
              + '  - b\n'
              + '\n',
        body: '- [[x]]\n',
      },
    }));

    it('a block scalar keeps its lines in the prefix', testSplit({
      content: ': note ::|\n'
             + '  line one\n'
             + '  line two\n'
             + '\n'
             + 'body\n',
      expected: {
        prefix: ': note ::|\n'
              + '  line one\n'
              + '  line two\n'
              + '\n',
        body: 'body\n',
      },
    }));

    it('crlf line breaks', testSplit({
      content: ': a :: 1\r\n'
             + '\r\n'
             + 'body\r\n',
      expected: {
        prefix: ': a :: 1\r\n'
              + '\r\n',
        body: 'body\r\n',
      },
    }));

    it('an empty doc', testSplit({
      content: '',
      expected: { prefix: '', body: '' },
    }));

  });

});
