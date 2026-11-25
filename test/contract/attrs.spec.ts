import assert from 'node:assert/strict';

import * as almanac from '../../src';

interface ReadCase {
  content: string;
  expected: almanac.AttrPlanes;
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

const CAML: string = ': type :: entry\n: ctime ::\n\nbody\n';
const YAML: string = '---\ntype: entry\nctime:\n---\nbody\n';
const BOTH: string = '---\ntype: entry\n---\n: type :: entry\n\nbody\n';
const PLAIN: string = 'body\n';

describe('contract: reading gives both engines and what they resolve to', () => {

  const testRead = (cse: ReadCase) => (): void => {
    assert.deepStrictEqual(almanac.readAttrs(cse.content), cse.expected);
  };

  describe('success', () => {

    it('caml', testRead({
      content: ': type :: entry\n\nbody\n',
      expected: { caml: { type: 'entry' }, yaml: {}, resolved: { type: 'entry' }, errors: [] },
    }));

    it('yaml', testRead({
      content: '---\ntype: entry\ntags: [a, b]\n---\nbody\n',
      expected: {
        caml: {},
        yaml: { type: 'entry', tags: ['a', 'b'] },
        resolved: { type: 'entry', tags: ['a', 'b'] },
        errors: [],
      },
    }));

    it('caml wins a key held in both', testRead({
      content: '---\ntype: fromyaml\ntitle: My Note\n---\n: type :: fromcaml\n\nbody\n',
      expected: {
        caml: { type: 'fromcaml' },
        yaml: { type: 'fromyaml', title: 'My Note' },
        resolved: { type: 'fromcaml', title: 'My Note' },
        errors: [],
      },
    }));

  });

  describe('error', () => {

    it('broken yaml empties its own plane, keeps caml and says why', () => {
      const planes: almanac.AttrPlanes =
        almanac.readAttrs('---\nkey: [unclosed\n---\n: type :: entry\n\nbody\n');
      const { errors, ...rest } = planes;
      assert.deepStrictEqual(rest, {
        caml: { type: 'entry' },
        yaml: {},
        resolved: { type: 'entry' },
      });
      assert.deepStrictEqual(errors.map((e: almanac.AttrReadError) => e.engine), ['yaml']);
      assert.match(errors[0].message, /unexpected end of the stream/);
    });

  });

  describe('edge', () => {

    it('a note with no attrs', testRead({
      content: PLAIN,
      expected: { caml: {}, yaml: {}, resolved: {}, errors: [] },
    }));

    it('an empty note', testRead({
      content: '',
      expected: { caml: {}, yaml: {}, resolved: {}, errors: [] },
    }));

    it('frontmatter that is a list is not attrs', testRead({
      content: '---\n- a\n- b\n---\nbody\n',
      expected: { caml: {}, yaml: {}, resolved: {}, errors: [] },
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
        setVal: ': type :: note\n: ctime ::\n\nbody\n',
        setIfEmpty: null,
        updateVal: ': type :: note\n: ctime ::\n\nbody\n',
        initAttrs: CAML,
        setAttrs: ': type :: note\n: ctime ::\n\nbody\n',
      },
    }));

    it('a filled yaml key is overwritten, and never by a write-once verb', testWrites({
      key: 'type',
      value: 'note',
      content: YAML,
      expected: {
        setVal: '---\ntype: note\nctime:\n---\nbody\n',
        setIfEmpty: null,
        updateVal: '---\ntype: note\nctime:\n---\nbody\n',
        initAttrs: YAML,
        setAttrs: '---\ntype: note\nctime:\n---\nbody\n',
      },
    }));

    it('a blank caml key is filled by every verb', testWrites({
      key: 'ctime',
      value: '2026',
      content: CAML,
      expected: {
        setVal: ': type :: entry\n: ctime :: 2026\n\nbody\n',
        setIfEmpty: ': type :: entry\n: ctime :: 2026\n\nbody\n',
        updateVal: ': type :: entry\n: ctime :: 2026\n\nbody\n',
        initAttrs: ': type :: entry\n: ctime :: 2026\n\nbody\n',
        setAttrs: ': type :: entry\n: ctime :: 2026\n\nbody\n',
      },
    }));

    it('a blank yaml key is filled by every verb', testWrites({
      key: 'ctime',
      value: '2026',
      content: YAML,
      expected: {
        setVal: '---\ntype: entry\nctime: 2026\n---\nbody\n',
        setIfEmpty: '---\ntype: entry\nctime: 2026\n---\nbody\n',
        updateVal: '---\ntype: entry\nctime: 2026\n---\nbody\n',
        initAttrs: '---\ntype: entry\nctime: 2026\n---\nbody\n',
        setAttrs: '---\ntype: entry\nctime: 2026\n---\nbody\n',
      },
    }));

    it('a key held in both engines is written in both', testWrites({
      key: 'type',
      value: 'note',
      content: BOTH,
      expected: {
        setVal: '---\ntype: note\n---\n: type :: note\n\nbody\n',
        setIfEmpty: null,
        updateVal: '---\ntype: note\n---\n: type :: note\n\nbody\n',
        initAttrs: BOTH,
        setAttrs: '---\ntype: note\n---\n: type :: note\n\nbody\n',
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
      content: '---\ntype: entry\n---\ntype: prose\n',
      expected: {
        setVal: '---\ntype: note\n---\ntype: prose\n',
        setIfEmpty: null,
        updateVal: '---\ntype: note\n---\ntype: prose\n',
        initAttrs: '---\ntype: entry\n---\ntype: prose\n',
        setAttrs: '---\ntype: note\n---\ntype: prose\n',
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
    expected: '---\nkind: entry\n---\n: kind :: entry\n\nbody\n',
  }));

  it('success: in caml alone', testRename({
    content: BOTH,
    opts: { engine: 'caml' },
    expected: '---\ntype: entry\n---\n: kind :: entry\n\nbody\n',
  }));

  it('success: in yaml alone', testRename({
    content: BOTH,
    opts: { engine: 'yaml' },
    expected: '---\nkind: entry\n---\n: type :: entry\n\nbody\n',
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
      content: ': id :: old\n\nbody\n',
      engine: 'caml',
      expected: { content: ': id :: old\n\nbody\n', id: 'old', changed: false },
    }));

    it('a blank caml id is filled in place, whatever the engine', testId({
      content: ': title :: x\n: id    ::\n\nbody\n',
      engine: 'yaml',
      expected: { content: ': title :: x\n: id    :: new\n\nbody\n', id: 'new', changed: true },
    }));

    it('a blank yaml id is filled in place, whatever the engine', testId({
      content: '---\ntitle: x\nid:\n---\nbody\n',
      engine: 'caml',
      expected: { content: '---\ntitle: x\nid: new\n---\nbody\n', id: 'new', changed: true },
    }));

    it('frontmatter without an id gains one', testId({
      content: '---\ntitle: x\n---\nbody\n',
      engine: 'caml',
      expected: { content: '---\nid: new\ntitle: x\n---\nbody\n', id: 'new', changed: true },
    }));

    it('a note with no attrs gains a caml block', testId({
      content: 'body\n',
      engine: 'caml',
      expected: { content: ': id :: new\nbody\n', id: 'new', changed: true },
    }));

    it('a note with no attrs gains a yaml block', testId({
      content: 'body\n',
      engine: 'yaml',
      expected: { content: '---\nid: new\n---\n\nbody\n', id: 'new', changed: true },
    }));

  });

  describe('error', () => {

    it('ids that disagree come back as data, with the caml one', testId({
      content: '---\nid: fromyaml\n---\n: id :: fromcaml\n\nbody\n',
      engine: 'caml',
      expected: {
        content: '---\nid: fromyaml\n---\n: id :: fromcaml\n\nbody\n',
        id: 'fromcaml',
        changed: false,
        error: 'conflicting id fields in one file — caml "fromcaml" vs yaml "fromyaml"',
      },
    }));

  });

  describe('edge', () => {

    it('ids that agree are one id', testId({
      content: '---\nid: same\n---\n: id :: same\n\nbody\n',
      engine: 'caml',
      expected: {
        content: '---\nid: same\n---\n: id :: same\n\nbody\n',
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
    content: '---\na: 1\nb: 2\n---\n\nbody\n',
    expected: {
      split: { frontmatter: '---\na: 1\nb: 2\n---', body: '\n\nbody\n' },
      text: 'a: 1\nb: 2',
      stripped: 'body\n',
      blanked: '\n\n\n\n\nbody\n',
    },
  }));

  it('success: caml is not frontmatter, yet it is blanked', testBlock({
    content: ': a :: 1\n\nbody\n',
    expected: {
      split: null,
      text: null,
      stripped: ': a :: 1\n\nbody\n',
      blanked: '\n\nbody\n',
    },
  }));

  it('edge: a block that never closes is body', testBlock({
    content: '---\na: 1\nbody\n',
    expected: {
      split: null,
      text: null,
      stripped: '---\na: 1\nbody\n',
      blanked: '---\na: 1\nbody\n',
    },
  }));

  it('edge: a rule further down is body', testBlock({
    content: 'body\n---\nmore\n---\n',
    expected: {
      split: null,
      text: null,
      stripped: 'body\n---\nmore\n---\n',
      blanked: 'body\n---\nmore\n---\n',
    },
  }));

  it('edge: an empty note', testBlock({
    content: '',
    expected: { split: null, text: null, stripped: '', blanked: '' },
  }));

});
