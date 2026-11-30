import assert from 'node:assert/strict';

import { readAttrs } from '../../../src/index';


interface YamlPlaneCase {
  yaml: string;
  expected: Record<string, unknown>;
}

interface YamlKeyCase {
  yaml: string;
  key: string;
  expected: unknown;
}

describe('readAttrs', () => {

  it('reads CAML attrs into the caml plane and resolves them', () => {
    const r = readAttrs(': type :: entry\n'
                      + ': tags :: a\n'
                      + '\n'
                      + 'body');
    assert.strictEqual(r.caml.type, 'entry');
    assert.deepStrictEqual(r.yaml, {});
    assert.strictEqual(r.resolved.type, 'entry');
  });

  it('reads YAML frontmatter into the yaml plane and resolves them', () => {
    const r = readAttrs('---\n'
                      + 'type: note\n'
                      + '---\n'
                      + '\n'
                      + 'body');
    assert.strictEqual(r.yaml.type, 'note');
    assert.deepStrictEqual(r.caml, {});
    assert.strictEqual(r.resolved.type, 'note');
  });

  it('resolves caml-first when a key is in both engines (D7)', () => {
    const r = readAttrs('---\n'
                      + 'type: fromyaml\n'
                      + '---\n'
                      + ': type :: fromcaml\n'
                      + '\n'
                      + 'body');
    assert.strictEqual(r.resolved.type, 'fromcaml');
  });

  it('unions disjoint keys across engines', () => {
    const r = readAttrs('---\n'
                      + 'ykey: y\n'
                      + '---\n'
                      + ': ckey :: c\n'
                      + '\n'
                      + 'body');
    assert.strictEqual(r.resolved.ykey, 'y');
    assert.strictEqual(r.resolved.ckey, 'c');
  });

  it('returns empty planes for a doc with no attrs', () => {
    const r = readAttrs('# Just a heading\n'
                      + '\n'
                      + 'body');
    assert.deepStrictEqual(r.caml, {});
    assert.deepStrictEqual(r.yaml, {});
    assert.deepStrictEqual(r.resolved, {});
  });

  it('degrades a malformed YAML block to an empty yaml plane without throwing', () => {
    const r = readAttrs('---\n'
                      + 'key: [unclosed\n'
                      + '---\n'
                      + 'body');
    assert.deepStrictEqual(r.yaml, {});
  });

  it('reports no errors for a well-formed doc', () => {
    const r = readAttrs(': type :: entry\n'
                      + '\n'
                      + '---\n'
                      + 'title: My Note\n'
                      + '---\n'
                      + 'body');
    assert.deepStrictEqual(r.errors, []);
  });

  it('failure: a malformed YAML block surfaces the parse failure as data on errors', () => {
    const r = readAttrs('---\n'
                      + 'key: [unclosed\n'
                      + '---\n'
                      + 'body');
    assert.strictEqual(r.errors.length, 1);
    assert.strictEqual(r.errors[0].engine, 'yaml');
    assert.ok(r.errors[0].message.length > 0, 'original parse message is preserved');
    // the other plane is untouched by the failure
    assert.deepStrictEqual(r.caml, {});
  });

  it('failure: a non-string content fails BOTH engines as data, one entry per engine, never throws', () => {
    // caml.load never throws on a string, so a non-string is the one input that reaches its catch
    const r = readAttrs(undefined as unknown as string);
    assert.deepStrictEqual(r.caml, {});
    assert.deepStrictEqual(r.yaml, {});
    assert.deepStrictEqual(r.resolved, {});
    assert.deepStrictEqual(r.errors.map((e) => e.engine), ['caml', 'yaml']);
    for (const e of r.errors) {
      assert.ok(e.message.length > 0, `${e.engine}: original error message is preserved`);
    }
  });

  it('failure: a thrown value that is not an Error is kept as its text', () => {
    const content: string = new Proxy({}, {
      get: (): never => { throw 'raw reason'; },
    }) as unknown as string;
    assert.deepStrictEqual(readAttrs(content).errors, [
      { engine: 'caml', message: 'raw reason' },
      { engine: 'yaml', message: 'raw reason' },
    ]);
  });

  it('ignores a bare-list YAML frontmatter (not a top-level map)', () => {
    const r = readAttrs('---\n'
                      + '- a\n'
                      + '- b\n'
                      + '---\n'
                      + 'body');
    assert.deepStrictEqual(r.yaml, {});
  });

});

describe('readAttrs: yaml frontmatter fidelity (migrated from thresh-scan)', () => {

  const fm = (yaml: string): string => `---\n${yaml}\n---\n\nbody`;

  const testYamlPlane = (cse: YamlPlaneCase) => (): void => {
    assert.deepStrictEqual(readAttrs(fm(cse.yaml)).yaml, cse.expected);
  };

  const testYamlKey = (cse: YamlKeyCase) => (): void => {
    assert.deepStrictEqual(readAttrs(fm(cse.yaml)).yaml[cse.key], cse.expected);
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
    const y = readAttrs(fm('author:\n'
                         + '  name: someone\n'
                         + '  email: x@y.z')).yaml;
    assert.deepStrictEqual(y.author, { name: 'someone', email: 'x@y.z' });
    assert.strictEqual(y.name, undefined);
    assert.strictEqual(y.email, undefined);
  });

  it('block scalars parse whole — colon-bearing prose does not spawn phantom keys', () => {
    const y = readAttrs(fm('desc: |\n'
                         + '  first line\n'
                         + '  note: see below')).yaml;
    assert.strictEqual(y.desc, 'first line\n'
                             + 'note: see below\n');
    assert.strictEqual(y.note, undefined);
  });

  it('scalar types still infer: strings, quotes, numbers, bools, null', () => {
    const y = readAttrs(fm('s: plain\n'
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
