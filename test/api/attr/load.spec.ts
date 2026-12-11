import assert from 'node:assert/strict';

import { loadAttrs } from '../../../src/index';
import type { AttrLoadPayload } from '../../../src/index';


/** what a load puts in its data and each plane */
interface PlanesCase {
  content: string;
  expected: {
    data: Record<string, unknown>;
    caml: Record<string, unknown>;
    yaml: Record<string, unknown>;
  };
}

interface ContentCase {
  content: string;
  expected: string;
}

interface YamlPlaneCase {
  yaml: string;
  expected: Record<string, unknown>;
}

interface YamlKeyCase {
  yaml: string;
  key: string;
  expected: unknown;
}

describe('loadAttrs', () => {

  const testPlanes = (cse: PlanesCase) => (): void => {
    const { data, caml, yaml }: AttrLoadPayload = loadAttrs(cse.content);
    assert.deepStrictEqual({ data, caml, yaml }, cse.expected);
  };

  it('loads CAML attrs into the caml plane and the data', testPlanes({
    content: ': type :: entry\n'
           + ': tags :: a\n'
           + '\n'
           + 'body',
    expected: {
      data: { type: 'entry', tags: 'a' },
      caml: { type: 'entry', tags: 'a' },
      yaml: {},
    },
  }));

  it('loads YAML frontmatter into the yaml plane and the data', testPlanes({
    content: '---\n'
           + 'type: note\n'
           + '---\n'
           + '\n'
           + 'body',
    expected: {
      data: { type: 'note' },
      caml: {},
      yaml: { type: 'note' },
    },
  }));

  it('caml wins a key held in both engines; each plane keeps its own value (D7)', testPlanes({
    content: '---\n'
           + 'type: fromyaml\n'
           + '---\n'
           + ': type :: fromcaml\n'
           + '\n'
           + 'body',
    expected: {
      data: { type: 'fromcaml' },
      caml: { type: 'fromcaml' },
      yaml: { type: 'fromyaml' },
    },
  }));

  it('unions disjoint keys across engines', testPlanes({
    content: '---\n'
           + 'ykey: y\n'
           + '---\n'
           + ': ckey :: c\n'
           + '\n'
           + 'body',
    expected: {
      data: { ykey: 'y', ckey: 'c' },
      caml: { ckey: 'c' },
      yaml: { ykey: 'y' },
    },
  }));

  it('returns empty planes for a doc with no attrs', testPlanes({
    content: '# Just a heading\n'
           + '\n'
           + 'body',
    expected: { data: {}, caml: {}, yaml: {} },
  }));

  it('degrades a malformed YAML block to an empty yaml plane without throwing', () => {
    const r = loadAttrs('---\n'
                      + 'key: [unclosed\n'
                      + '---\n'
                      + 'body');
    assert.deepStrictEqual(r.yaml, {});
  });

  it('reports no errors for a well-formed doc', () => {
    const r = loadAttrs(': type :: entry\n'
                      + '\n'
                      + '---\n'
                      + 'title: My Note\n'
                      + '---\n'
                      + 'body');
    assert.deepStrictEqual(r.errors, []);
  });

  it('failure: a malformed YAML block surfaces the parse failure as data on errors', () => {
    const r = loadAttrs('---\n'
                      + 'key: [unclosed\n'
                      + '---\n'
                      + 'body');
    assert.strictEqual(r.errors.length, 1);
    assert.strictEqual(r.errors[0].engine, 'yaml');
    assert.ok(r.errors[0].message.length > 0, 'original parse message is preserved');
    // the other plane is untouched by the failure
    assert.deepStrictEqual(r.caml, {});
  });

  it('failure: a malformed YAML block still comes off the content, and caml still loads', () => {
    const r = loadAttrs('---\n'
                      + 'key: [unclosed\n'
                      + '---\n'
                      + ': type :: entry\n'
                      + '\n'
                      + 'body\n');
    assert.deepStrictEqual(r.data, { type: 'entry' });
    assert.strictEqual(r.content, 'body\n');
    assert.deepStrictEqual(r.errors.map((e) => e.engine), ['yaml']);
  });

  it(
    'failure: a non-string content fails BOTH engines as data, one entry per engine, never throws',
    () => {
      // caml.load never throws on a string, so a non-string is the one input that reaches its catch
      const r: AttrLoadPayload = loadAttrs(undefined as unknown as string);
      assert.deepStrictEqual(r.caml, {});
      assert.deepStrictEqual(r.yaml, {});
      assert.deepStrictEqual(r.data, {});
      assert.deepStrictEqual(r.errors.map((e) => e.engine), ['caml', 'yaml']);
      for (const e of r.errors) {
        assert.ok(e.message.length > 0, `${e.engine}: original error message is preserved`);
      }
    },
  );

  it('failure: a content neither engine loads comes back as given', () => {
    const r = loadAttrs(undefined as unknown as string);
    assert.strictEqual(r.content, undefined);
  });

  it('failure: a thrown value that is not an Error is kept as its text', () => {
    const content: string = new Proxy({}, {
      get: (): never => { throw 'raw reason'; },
    }) as unknown as string;
    assert.deepStrictEqual(loadAttrs(content).errors, [
      { engine: 'caml', message: 'raw reason' },
      { engine: 'yaml', message: 'raw reason' },
    ]);
  });

  it('ignores a bare-list YAML frontmatter (not a top-level map)', () => {
    const r = loadAttrs('---\n'
                      + '- a\n'
                      + '- b\n'
                      + '---\n'
                      + 'body');
    assert.deepStrictEqual(r.yaml, {});
  });

});

describe('loadAttrs: content', () => {

  const testContent = (cse: ContentCase) => (): void => {
    assert.strictEqual(loadAttrs(cse.content).content, cse.expected);
  };

  describe('success', () => {

    it('caml attrs come off; the blank line below them stays', testContent({
      content: ': type :: entry\n'
             + ': tags :: a\n'
             + '\n'
             + 'body\n',
      expected: '\n'
              + 'body\n',
    }));

    it('a caml list attr comes off with its items', testContent({
      content: ': tags ::\n'
             + '  - a\n'
             + '  - b\n'
             + '\n'
             + '- [[x]]\n',
      expected: '\n'
              + '- [[x]]\n',
    }));

    it('a caml block scalar comes off with its lines', testContent({
      content: ': desc :: |\n'
             + '  line one\n'
             + '  line two\n'
             + ': b :: 2\n'
             + '\n'
             + 'body\n',
      expected: '\n'
              + 'body\n',
    }));

    it('frontmatter comes off with the line breaks below it', testContent({
      content: '---\n'
             + 'type: note\n'
             + '---\n'
             + '\n'
             + 'body\n',
      expected: 'body\n',
    }));

    it('frontmatter and caml attrs both come off', testContent({
      content: '---\n'
             + 'type: fromyaml\n'
             + 'title: My Note\n'
             + '---\n'
             + ': type :: fromcaml\n'
             + '\n'
             + 'body\n',
      expected: 'body\n',
    }));

  });

  describe('edge', () => {

    it('a caml attr further down comes off too, as caml.load removes it', testContent({
      content: ': title :: x\n'
             + '\n'
             + '- a\n'
             + '\n'
             + 'foo :: bar\n',
      expected: '\n'
              + '- a\n'
              + '\n',
    }));

    it('a doc with no attrs comes back unchanged', testContent({
      content: '# Just a heading\n'
             + '\n'
             + 'body\n',
      expected: '# Just a heading\n'
              + '\n'
              + 'body\n',
    }));

    it('a rule further down is not frontmatter', testContent({
      content: 'body\n'
             + '---\n'
             + 'more\n'
             + '---\n',
      expected: 'body\n'
              + '---\n'
              + 'more\n'
              + '---\n',
    }));

    it('a frontmatter block that never closes stays', testContent({
      content: '---\n'
             + 'title: x\n'
             + 'body\n',
      expected: '---\n'
              + 'title: x\n'
              + 'body\n',
    }));

    it('windows line endings: caml attrs', testContent({
      content: ': title :: x\r\n'
             + '\r\n'
             + '- [[a]]\r\n',
      expected: '\r\n'
              + '- [[a]]\r\n',
    }));

    it('windows line endings: frontmatter', testContent({
      content: '---\r\n'
             + 'title: x\r\n'
             + '---\r\n'
             + '\r\n'
             + '- [[a]]\r\n',
      expected: '- [[a]]\r\n',
    }));

    it('an empty doc', testContent({
      content: '',
      expected: '',
    }));

  });

});

describe('loadAttrs: yaml frontmatter fidelity (migrated from thresh-scan)', () => {

  const fm = (yaml: string): string => `---\n${yaml}\n---\n\nbody`;

  const testYamlPlane = (cse: YamlPlaneCase) => (): void => {
    assert.deepStrictEqual(loadAttrs(fm(cse.yaml)).yaml, cse.expected);
  };

  const testYamlKey = (cse: YamlKeyCase) => (): void => {
    assert.deepStrictEqual(loadAttrs(fm(cse.yaml)).yaml[cse.key], cse.expected);
  };

  it('flow lists parse to real arrays, not bracket-strings', testYamlKey({
    yaml: 'tags: [a, b, c]',
    key: 'tags',
    expected: ['a', 'b', 'c'],
  }));

  it('block lists parse to real arrays, items not dropped', testYamlKey({
    yaml: 'tags:\n'
        + '  - a\n'
        + '  - b',
    key: 'tags',
    expected: ['a', 'b'],
  }));

  it('nested maps stay nested — inner keys are NOT hoisted to top level', () => {
    const y = loadAttrs(fm('author:\n'
                         + '  name: someone\n'
                         + '  email: x@y.z')).yaml;
    assert.deepStrictEqual(y.author, { name: 'someone', email: 'x@y.z' });
    assert.strictEqual(y.name, undefined);
    assert.strictEqual(y.email, undefined);
  });

  it('block scalars parse whole — colon-bearing prose does not spawn phantom keys', () => {
    const y = loadAttrs(fm('desc: |\n'
                         + '  first line\n'
                         + '  note: see below')).yaml;
    assert.strictEqual(y.desc, 'first line\n'
                             + 'note: see below\n');
    assert.strictEqual(y.note, undefined);
  });

  it('scalar types still infer: strings, quotes, numbers, bools, null', () => {
    const y = loadAttrs(fm('s: plain\n'
                         + 'q: "quoted"\n'
                         + 'n: 3\n'
                         + 'b: true\n'
                         + 'z: null')).yaml;
    const expected: Record<string, unknown> = { s: 'plain', q: 'quoted', n: 3, b: true, z: null };
    for (const k of Object.keys(expected)) {
      assert.deepStrictEqual((y as any)[k], (expected as any)[k]);
    }
  });

  it('malformed yaml degrades to empty attrs, never throws', testYamlPlane({
    yaml: 'key: [unclosed\n'
        + '  bad ::: {',
    expected: {},
  }));

  it('non-map yaml docs (bare list/scalar) degrade to empty attrs', testYamlPlane({
    yaml: '- just\n'
        + '- a list',
    expected: {},
  }));

  it('unquoted [[link]] is yaml nested-list syntax — parses as data', testYamlKey({
    yaml: 'rel: [[a]]',
    key: 'rel',
    expected: [['a']],
  }));

  it('mixed lists keep raw items in the yaml plane', testYamlKey({
    yaml: 'related:\n'
        + '  - "[[a]]"\n'
        + '  - plain text',
    key: 'related',
    expected: ['[[a]]', 'plain text'],
  }));

});
