import assert from 'node:assert/strict';

import { strip, blankAttrs, splitTreeContent } from '../../../src/index';


describe('strip', () => {

  it('strips prefixed CAML attributes', () => {
    const content = ': title :: My Note\n: tags :: a, b\n\n- [[item1]]\n- [[item2]]';
    assert.strictEqual(strip(content), '- [[item1]]\n- [[item2]]');
  });

  it('strips unprefixed CAML attributes', () => {
    const content = 'title :: My Note\ntags :: a, b\n\n- [[item1]]';
    assert.strictEqual(strip(content), '- [[item1]]');
  });

  it('preserves non-attribute content', () => {
    const content = '- [[alpha]]\n  - [[beta]]\n- [[gamma]]';
    assert.strictEqual(strip(content), '- [[alpha]]\n  - [[beta]]\n- [[gamma]]');
  });

  it('handles content with only attributes', () => {
    assert.strictEqual(strip(': title :: Note\n: id :: abc123'), '');
  });

  it('strips leading newlines after attribute removal', () => {
    assert.strictEqual(strip(': title :: Note\n\n\n- [[item]]'), '- [[item]]');
  });

  it('handles empty content', () => {
    assert.strictEqual(strip(''), '');
  });

  it('strips YAML frontmatter', () => {
    const content = '---\ntitle: reading index\ntags: [a, b]\n---\n\n- [[alpha]]';
    assert.strictEqual(strip(content), '- [[alpha]]');
  });

  it('strips frontmatter AND caml attrs together', () => {
    const content = '---\ntitle: x\n---\n: type :: index\n\n- [[alpha]]';
    assert.strictEqual(strip(content), '- [[alpha]]');
  });

  it('keeps wikilinks inside frontmatter OUT of the body', () => {
    const content = '---\nrelated: "[[alpha]]"\n---\n- [[alpha]]\n- [[beta]]';
    assert.strictEqual(strip(content), '- [[alpha]]\n- [[beta]]');
  });

  it('does not treat a mid-document --- (horizontal rule) as frontmatter', () => {
    const content = '- [[alpha]]\n---\n- [[beta]]';
    assert.strictEqual(strip(content), '- [[alpha]]\n---\n- [[beta]]');
  });

});


describe('blankAttrs', () => {

  // LINE-PRESERVING removal: the index-closure feeds semtree.update(), whose lint reports
  // line numbers; deleting lines would shift every reported number, so blank them in place.

  it('blanks caml attr lines in place — line count unchanged', () => {
    const content = ': title :: My Note\n: tldr :: quick\n\n- [[a]]\n  - [[b]]';
    const out = blankAttrs(content);
    assert.strictEqual(out.split('\n').length, content.split('\n').length);
    assert.strictEqual(out.split('\n')[0], '');
    assert.strictEqual(out.split('\n')[3], '- [[a]]');
    assert.ok(!out.includes('title'));
  });

  it('blanks frontmatter lines in place — line count unchanged', () => {
    const content = '---\ntitle: My Note\n---\n\n- [[a]]';
    const out = blankAttrs(content);
    assert.strictEqual(out.split('\n').length, content.split('\n').length);
    assert.strictEqual(out.split('\n')[4], '- [[a]]');
    assert.ok(!out.includes('title'));
  });

  it('attr wikirefs vanish (the index-closure must not follow them)', () => {
    const content = ': related :: [[i.other]]\n\n- [[a]]';
    assert.ok(!blankAttrs(content).includes('i.other'));
  });

});


describe('splitTreeContent', () => {

  it('splits into preserved prefix + outline body (prefix + body === raw)', () => {
    const raw = ': title :: x index\n\n- [[alpha]]';
    const { prefix, body } = splitTreeContent(raw);
    assert.strictEqual(body, '- [[alpha]]');
    assert.strictEqual(prefix + body, raw);
  });

  it('frontmatter rides in the prefix', () => {
    const raw = '---\ntitle: x\n---\n\n- [[alpha]]';
    const { prefix, body } = splitTreeContent(raw);
    assert.strictEqual(body, '- [[alpha]]');
    assert.strictEqual(prefix + body, raw);
  });

  it('EMPTY body: the whole file is prefix (attrs-only index must not lose its title)', () => {
    const raw = ': title :: zombie index\n\n';
    const { prefix, body } = splitTreeContent(raw);
    assert.strictEqual(body, '');
    assert.strictEqual(prefix, raw);
  });

});
