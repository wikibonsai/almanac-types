/** checkID / injectId: the durable-id write side (format-preserving) */
import assert from 'node:assert/strict';

import { checkID, loadAttrs, ID_ATTR } from '../../../src/index';
import type { CheckIdResult } from '../../../src/index';

/** the result plus the id its content reads back as */
interface CheckIdFacts extends CheckIdResult {
  readBack: unknown;
}

interface CheckIdCase {
  content: string;
  engine: 'caml' | 'yaml';
  newId: string;
  /** the facts the case pins */
  expected: Record<string, unknown>;
}

/** read the id back the way the read-side does (loadAttrs), so these stay thresh-free */
const readId = (content: string): unknown => loadAttrs(content).data[ID_ATTR];

describe('checkID', () => {

  const testCheckId = (cse: CheckIdCase) => (): void => {
    const res: CheckIdResult = checkID(cse.engine, () => cse.newId, cse.content);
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
    const res = checkID('caml', () => 'should-not-be-used', ': id :: existing\n'
                      + '\n'
                      + '# Note');
    assert.strictEqual(res.changed, false);
    assert.strictEqual(res.id, 'existing');
    assert.ok(res.content.includes(': id :: existing'));
  });

  it('injects into an existing YAML frontmatter block (yaml engine)', testCheckId({
    content: '---\n'
           + 'title: Note\n'
           + '---\n'
           + '\n'
           + '# Note',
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
    content: ': title :: Note\n'
           + ': id    ::\n'
           + ': ctime ::\n'
           + '\n'
           + 'body',
    engine: 'caml',
    newId: 'fresh1',
    expected: {
      changed: true,
      content: ': title :: Note\n'
             + ': id    :: fresh1\n'
             + ': ctime ::\n'
             + '\n'
             + 'body',
      readBack: 'fresh1',
    },
  }));

  it('fills a blank prefix-less id line ([attr.caml] prefix = false)', () => {
    const content: string = 'title:: Note\n'
                          + 'id::\n'
                          + '\n'
                          + 'body';
    const res = checkID('caml', () => 'fresh2', content);
    assert.ok(res.content.includes('id:: fresh2'));
  });

  it('fills a BLANK yaml id line IN PLACE (scaffolded frontmatter stays intact)', testCheckId({
    content: '---\n'
           + 'title: untitled\n'
           + 'id:\n'
           + 'ctime:\n'
           + '---\n'
           + '\n',
    engine: 'yaml',
    newId: 'yfresh',
    expected: {
      content: '---\n'
             + 'title: untitled\n'
             + 'id: yfresh\n'
             + 'ctime:\n'
             + '---\n'
             + '\n',
    },
  }));

  it('format-preserving: a stale caml engine does NOT prepend a caml id above a yaml note', () => {
    const content: string = '---\n'
                          + 'title: untitled\n'
                          + 'id:\n'
                          + '---\n'
                          + '\n'
                          + 'body';
    const res = checkID('caml', () => 'yid', content);
    assert.strictEqual(res.content, '---\n'
                                  + 'title: untitled\n'
                                  + 'id: yid\n'
                                  + '---\n'
                                  + '\n'
                                  + 'body');
    assert.strictEqual(res.content.startsWith('---'), true);
  });

  // a file carries ONE durable identity; multiple ids in one file must not float.
  it('reports CONFLICTING caml + yaml ids as DATA (never thrown)', () => {
    const content: string = '---\n'
                          + 'id: yaml-id\n'
                          + '---\n'
                          + ': id :: caml-id\n'
                          + '\n'
                          + 'body';
    const res = checkID('caml', () => 'new', content);
    assert.match(res.error ?? '', /conflicting id/);
    assert.strictEqual(res.changed, false);
    assert.strictEqual(res.id, 'caml-id');   // caml-first value the node resolves to
  });

  it('accepts MATCHING caml + yaml ids (they agree, so no conflict)', testCheckId({
    content: '---\n'
           + 'id: same-id\n'
           + '---\n'
           + ': id :: same-id\n'
           + '\n'
           + 'body',
    engine: 'caml',
    newId: 'should-not-be-used',
    expected: {
      changed: false,
      id: 'same-id',
    },
  }));

  it('windows line endings: the id line joins the frontmatter on its own CRLF', testCheckId({
    content: '---\r\n'
           + 'title: x\r\n'
           + '---\r\n'
           + 'body',
    engine: 'yaml',
    newId: 'I',
    expected: {
      changed: true,
      content: '---\r\n'
             + 'id: I\r\n'
             + 'title: x\r\n'
             + '---\r\n'
             + 'body',
      readBack: 'I',
    },
  }));

  it('windows line endings: a note with no attrs gains a CRLF yaml block', testCheckId({
    content: '# x\r\n'
           + 'body',
    engine: 'yaml',
    newId: 'I',
    expected: {
      content: '---\r\n'
             + 'id: I\r\n'
             + '---\r\n'
             + '\r\n'
             + '# x\r\n'
             + 'body',
      readBack: 'I',
    },
  }));

  it('windows line endings: a note with no attrs gains a CRLF caml line', testCheckId({
    content: '# x\r\n'
           + 'body',
    engine: 'caml',
    newId: 'I',
    expected: {
      content: ': id :: I\r\n'
             + '# x\r\n'
             + 'body',
      readBack: 'I',
    },
  }));

  it('an opening fence that never closes is body, so a block is created above it', testCheckId({
    content: '---\n'
           + 'unclosed',
    engine: 'caml',
    newId: 'fresh',
    expected: {
      changed: true,
      id: 'fresh',
      content: ': id :: fresh\n'
             + '---\n'
             + 'unclosed',
    },
  }));

});
