/** checkID / injectId: the durable-id write side (format-preserving). */
import assert from 'node:assert/strict';

import { checkID, readAttrs, ID_ATTR } from '../../../src/index';
import type { CheckIdResult } from '../../../src/index';

// read the id back the way the read-side does (readAttrs), so these stay thresh-free.
const readId = (content: string): unknown => readAttrs(content).resolved[ID_ATTR];

// the result plus the id its content reads back as
interface CheckIdFacts extends CheckIdResult {
  readBack: unknown;
}

interface CheckIdCase {
  content: string;
  engine: 'caml' | 'yaml';
  newId: string;
  // the facts the case pins
  expected: Record<string, unknown>;
}

describe('checkID', () => {

  const testCheckId = (cse: CheckIdCase) => (): void => {
    const res: CheckIdResult = checkID(cse.content, cse.engine, () => cse.newId);
    const facts: CheckIdFacts = { ...res, readBack: readId(res.content) };
    for (const [fact, value] of Object.entries(cse.expected)) {
      assert.strictEqual(facts[fact as keyof CheckIdFacts], value);
    }
  };

  it('injects a CAML id line when absent, and it reads back', testCheckId({
    content: '# Note\n',
    engine: 'caml',
    newId: 'new-caml-id',
    expected: {
      changed: true,
      id: 'new-caml-id',
      readBack: 'new-caml-id',
    },
  }));

  it('is idempotent (no change, keeps existing id) when one is present', () => {
    const res = checkID(': id :: existing\n\n# Note', 'caml', () => 'should-not-be-used');
    assert.strictEqual(res.changed, false);
    assert.strictEqual(res.id, 'existing');
    assert.ok(res.content.includes(': id :: existing'));
  });

  it('injects into an existing YAML frontmatter block (yaml engine)', testCheckId({
    content: '---\ntitle: Note\n---\n\n# Note',
    engine: 'yaml',
    newId: 'new-yaml-id',
    expected: {
      changed: true,
      readBack: 'new-yaml-id',
    },
  }));

  it('creates a YAML frontmatter block when none exists (yaml engine)', testCheckId({
    content: '# Note',
    engine: 'yaml',
    newId: 'yid',
    expected: {
      readBack: 'yid',
    },
  }));

  it('fills a BLANK caml id line IN PLACE (scaffolded block stays one aligned unit)', testCheckId({
    content: ': title :: Note\n: id    ::\n: ctime ::\n\nbody',
    engine: 'caml',
    newId: 'fresh1',
    expected: {
      changed: true,
      content: ': title :: Note\n: id    :: fresh1\n: ctime ::\n\nbody',
      readBack: 'fresh1',
    },
  }));

  it('fills a blank prefix-less id line ([attr.caml] prefix = false)', () => {
    const content: string = 'title:: Note\nid::\n\nbody';
    const res = checkID(content, 'caml', () => 'fresh2');
    assert.ok(res.content.includes('id:: fresh2'));
  });

  it('fills a BLANK yaml id line IN PLACE (scaffolded frontmatter stays intact)', testCheckId({
    content: '---\ntitle: untitled\nid:\nctime:\n---\n\n',
    engine: 'yaml',
    newId: 'yfresh',
    expected: {
      content: '---\ntitle: untitled\nid: yfresh\nctime:\n---\n\n',
    },
  }));

  it('format-preserving: a stale caml engine does NOT prepend a caml id above a yaml note', () => {
    const content: string = '---\ntitle: untitled\nid:\n---\n\nbody';
    const res = checkID(content, 'caml', () => 'yid');
    assert.strictEqual(res.content, '---\ntitle: untitled\nid: yid\n---\n\nbody');
    assert.strictEqual(res.content.startsWith('---'), true);
  });

  // a file carries ONE durable identity; multiple ids in one file must not float.
  it('reports CONFLICTING caml + yaml ids as DATA (never thrown)', () => {
    const content: string = '---\nid: yaml-id\n---\n: id :: caml-id\n\nbody';
    const res = checkID(content, 'caml', () => 'new');
    assert.match(res.error ?? '', /conflicting id/);
    assert.strictEqual(res.changed, false);
    assert.strictEqual(res.id, 'caml-id');   // caml-first value the node resolves to
  });

  it('accepts MATCHING caml + yaml ids (they agree, so no conflict)', testCheckId({
    content: '---\nid: same-id\n---\n: id :: same-id\n\nbody',
    engine: 'caml',
    newId: 'should-not-be-used',
    expected: {
      changed: false,
      id: 'same-id',
    },
  }));

  it('an opening fence that never closes is body, so a block is created above it', testCheckId({
    content: '---\nunclosed',
    engine: 'caml',
    newId: 'fresh',
    expected: {
      changed: true,
      id: 'fresh',
      content: ': id :: fresh\n---\nunclosed',
    },
  }));

});
