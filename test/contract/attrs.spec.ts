import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface LoadCase {
  content: string;
  expected: almanac.AttrLoadPayload;
}

// what each write verb returns for one document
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

interface RenameCase {
  content: string;
  opts?: almanac.MutateOpts;
  expected: string;
}

interface IdCase {
  content: string;
  engine: 'caml' | 'yaml';
  expected: almanac.CheckIdResult;
}

// a document seen as frontmatter, body and attr-blanked text
interface BlockFacts {
  split: { frontmatter: string, body: string } | null;
  text: string | null;
  stripped: string;
  blanked: string;
}

interface BlockCase {
  content: string;
  expected: BlockFacts;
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
const PLAIN: string = 'body\n';

describe('contract: loading gives both engines, their merge, and the text without them', () => {

  const testLoad = (cse: LoadCase) => (): void => {
    assert.deepStrictEqual(almanac.loadAttrs(cse.content), cse.expected);
  };

  describe('success', () => {

    it('caml', testLoad({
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

    it('yaml', testLoad({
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

  describe('error', () => {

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

    it('frontmatter that is a list is not attrs', testLoad({
      content: '---\n'
             + '- a\n'
             + '- b\n'
             + '---\n'
             + 'body\n',
      expected: { data: {}, content: 'body\n', caml: {}, yaml: {}, errors: [] },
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

  describe('success', () => {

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

    it('an undeclared key is never added to caml', testWrites({
      key: 'nope',
      value: 'x',
      content: CAML,
      expected: { setVal: null, setIfEmpty: null, updateVal: null, initAttrs: CAML, setAttrs: null },
    }));

    it('an undeclared key is never added to yaml', testWrites({
      key: 'nope',
      value: 'x',
      content: YAML,
      expected: { setVal: null, setIfEmpty: null, updateVal: null, initAttrs: YAML, setAttrs: null },
    }));

    it('a note with no attrs gets none', testWrites({
      key: 'type',
      value: 'x',
      content: PLAIN,
      expected: { setVal: null, setIfEmpty: null, updateVal: null, initAttrs: PLAIN, setAttrs: null },
    }));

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

});

describe('contract: renaming a key keeps its value', () => {

  const testRename = (cse: RenameCase) => (): void => {
    assert.strictEqual(almanac.renameKey('type', 'kind', cse.content, cse.opts), cse.expected);
  };

  it('success: in both engines', testRename({
    content: BOTH,
    expected: '---\n'
            + 'kind: entry\n'
            + '---\n'
            + ': kind :: entry\n'
            + '\n'
            + 'body\n',
  }));

  it('success: in caml alone', testRename({
    content: BOTH,
    opts: { engine: 'caml' },
    expected: '---\n'
            + 'type: entry\n'
            + '---\n'
            + ': kind :: entry\n'
            + '\n'
            + 'body\n',
  }));

  it('success: in yaml alone', testRename({
    content: BOTH,
    opts: { engine: 'yaml' },
    expected: '---\n'
            + 'kind: entry\n'
            + '---\n'
            + ': type :: entry\n'
            + '\n'
            + 'body\n',
  }));

  it('edge: an absent key leaves the text as it was', testRename({
    content: PLAIN,
    expected: PLAIN,
  }));

});

describe('contract: a note carries one durable id', () => {

  const testId = (cse: IdCase) => (): void => {
    assert.deepStrictEqual(almanac.checkID(cse.content, cse.engine, () => 'new'), cse.expected);
  };

  describe('success', () => {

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

  describe('error', () => {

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

  describe('edge', () => {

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

  });

});

describe('contract: a frontmatter block can be split off, dropped or blanked', () => {

  const testBlock = (cse: BlockCase) => (): void => {
    const actual: BlockFacts = {
      split: almanac.splitFrontmatter(cse.content),
      text: almanac.frontmatterText(cse.content),
      stripped: almanac.stripFrontmatter(cse.content),
      blanked: almanac.blankAttrs(cse.content),
    };
    assert.deepStrictEqual(actual, cse.expected);
  };

  it('success: frontmatter and a body', testBlock({
    content: '---\n'
           + 'a: 1\n'
           + 'b: 2\n'
           + '---\n'
           + '\n'
           + 'body\n',
    expected: {
      split: { frontmatter: '---\n'
                          + 'a: 1\n'
                          + 'b: 2\n'
                          + '---', body: '\n\nbody\n' },
      text: 'a: 1\n'
          + 'b: 2',
      stripped: 'body\n',
      blanked: '\n\n\n\n\nbody\n',
    },
  }));

  it('success: caml is not frontmatter, yet it is blanked', testBlock({
    content: ': a :: 1\n'
           + '\n'
           + 'body\n',
    expected: {
      split: null,
      text: null,
      stripped: ': a :: 1\n'
              + '\n'
              + 'body\n',
      blanked: '\n\nbody\n',
    },
  }));

  it('edge: a block that never closes is body', testBlock({
    content: '---\n'
           + 'a: 1\n'
           + 'body\n',
    expected: {
      split: null,
      text: null,
      stripped: '---\n'
              + 'a: 1\n'
              + 'body\n',
      blanked: '---\n'
             + 'a: 1\n'
             + 'body\n',
    },
  }));

  it('edge: a rule further down is body', testBlock({
    content: 'body\n'
           + '---\n'
           + 'more\n'
           + '---\n',
    expected: {
      split: null,
      text: null,
      stripped: 'body\n'
              + '---\n'
              + 'more\n'
              + '---\n',
      blanked: 'body\n'
             + '---\n'
             + 'more\n'
             + '---\n',
    },
  }));

  it('edge: an empty note', testBlock({
    content: '',
    expected: { split: null, text: null, stripped: '', blanked: '' },
  }));

});
