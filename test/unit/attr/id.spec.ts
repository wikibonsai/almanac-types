/** checkID / injectId: the durable-id write side (format-preserving). */
import assert from 'node:assert/strict';

import { checkID, readAttrs, ID_ATTR } from '../../../src/index';

// read the id back the way the read-side does (readAttrs), so these stay thresh-free.
const readId = (content: string): unknown => readAttrs(content).resolved[ID_ATTR];

describe('checkID', () => {

  it('injects a CAML id line when absent, and it reads back', () => {
    const res = checkID('# Note\n', 'caml', () => 'new-caml-id');
    assert.strictEqual(res.changed, true);
    assert.strictEqual(res.id, 'new-caml-id');
    assert.strictEqual(readId(res.content), 'new-caml-id');
  });

  it('is idempotent (no change, keeps existing id) when one is present', () => {
    const res = checkID(': id :: existing\n\n# Note', 'caml', () => 'should-not-be-used');
    assert.strictEqual(res.changed, false);
    assert.strictEqual(res.id, 'existing');
    assert.ok(res.content.includes(': id :: existing'));
  });

  it('injects into an existing YAML frontmatter block (yaml engine)', () => {
    const res = checkID('---\ntitle: Note\n---\n\n# Note', 'yaml', () => 'new-yaml-id');
    assert.strictEqual(res.changed, true);
    assert.strictEqual(readId(res.content), 'new-yaml-id');
  });

  it('creates a YAML frontmatter block when none exists (yaml engine)', () => {
    const res = checkID('# Note', 'yaml', () => 'yid');
    assert.strictEqual(readId(res.content), 'yid');
  });

  it('fills a BLANK caml id line IN PLACE (scaffolded block stays one aligned unit)', () => {
    const content: string = ': title :: Note\n: id    ::\n: ctime ::\n\nbody';
    const res = checkID(content, 'caml', () => 'fresh1');
    assert.strictEqual(res.changed, true);
    assert.strictEqual(res.content, ': title :: Note\n: id    :: fresh1\n: ctime ::\n\nbody');
    assert.strictEqual(readId(res.content), 'fresh1');
  });

  it('fills a blank prefix-less id line ([attr.caml] prefix = false)', () => {
    const content: string = 'title:: Note\nid::\n\nbody';
    const res = checkID(content, 'caml', () => 'fresh2');
    assert.ok(res.content.includes('id:: fresh2'));
  });

  it('fills a BLANK yaml id line IN PLACE (scaffolded frontmatter stays intact)', () => {
    const content: string = '---\ntitle: untitled\nid:\nctime:\n---\n\n';
    const res = checkID(content, 'yaml', () => 'yfresh');
    assert.strictEqual(res.content, '---\ntitle: untitled\nid: yfresh\nctime:\n---\n\n');
  });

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

  it('accepts MATCHING caml + yaml ids (they agree, so no conflict)', () => {
    const content: string = '---\nid: same-id\n---\n: id :: same-id\n\nbody';
    const res = checkID(content, 'caml', () => 'should-not-be-used');
    assert.strictEqual(res.changed, false);
    assert.strictEqual(res.id, 'same-id');
  });

});
