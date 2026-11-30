import assert from 'node:assert/strict';

import { strip, blankAttrs, splitMkdnContent } from '../../../src/index';


interface StripCase {
  content: string;
  expected: string;
}

interface SplitCase {
  raw: string;
  body: string;
}

describe('strip', () => {

  const testStrip = (cse: StripCase) => (): void => {
    assert.strictEqual(strip(cse.content), cse.expected);
  };

  it('strips prefixed CAML attributes', testStrip({
    content: ': title :: My Note\n'
           + ': tags :: a, b\n'
           + '\n'
           + '- [[item1]]\n'
           + '- [[item2]]',
    expected: '- [[item1]]\n'
            + '- [[item2]]',
  }));

  it('strips unprefixed CAML attributes', testStrip({
    content: 'title :: My Note\n'
           + 'tags :: a, b\n'
           + '\n'
           + '- [[item1]]',
    expected: '- [[item1]]',
  }));

  it('preserves non-attribute content', testStrip({
    content: '- [[alpha]]\n'
           + '  - [[beta]]\n'
           + '- [[gamma]]',
    expected: '- [[alpha]]\n'
            + '  - [[beta]]\n'
            + '- [[gamma]]',
  }));

  it('handles content with only attributes', testStrip({
    content: ': title :: Note\n'
           + ': id :: abc123',
    expected: '',
  }));

  it('strips leading newlines after attribute removal', testStrip({
    content: ': title :: Note\n'
           + '\n'
           + '\n'
           + '- [[item]]',
    expected: '- [[item]]',
  }));

  it('handles empty content', testStrip({
    content: '',
    expected: '',
  }));

  it('strips YAML frontmatter', testStrip({
    content: '---\n'
           + 'title: reading index\n'
           + 'tags: [a, b]\n'
           + '---\n'
           + '\n'
           + '- [[alpha]]',
    expected: '- [[alpha]]',
  }));

  it('strips frontmatter AND caml attrs together', testStrip({
    content: '---\n'
           + 'title: x\n'
           + '---\n'
           + ': type :: index\n'
           + '\n'
           + '- [[alpha]]',
    expected: '- [[alpha]]',
  }));

  it('keeps wikilinks inside frontmatter OUT of the body', testStrip({
    content: '---\n'
           + 'related: "[[alpha]]"\n'
           + '---\n'
           + '- [[alpha]]\n'
           + '- [[beta]]',
    expected: '- [[alpha]]\n'
            + '- [[beta]]',
  }));

  it('does not treat a mid-document --- (horizontal rule) as frontmatter', testStrip({
    content: '- [[alpha]]\n'
           + '---\n'
           + '- [[beta]]',
    expected: '- [[alpha]]\n'
            + '---\n'
            + '- [[beta]]',
  }));

  it('an attr line below the outline start stays in the body', testStrip({
    content: ': title :: x\n'
           + '\n'
           + '- a\n'
           + '\n'
           + 'foo :: bar\n',
    expected: '- a\n'
            + '\n'
            + 'foo :: bar\n',
  }));

  it('windows line endings: caml attrs', testStrip({
    content: ': title :: x\r\n'
           + '\r\n'
           + '- [[a]]\r\n',
    expected: '- [[a]]\r\n',
  }));

  it('windows line endings: frontmatter', testStrip({
    content: '---\r\n'
           + 'title: x\r\n'
           + '---\r\n'
           + '\r\n'
           + '- [[a]]\r\n',
    expected: '- [[a]]\r\n',
  }));

});

describe('blankAttrs', () => {

  // LINE-PRESERVING removal: the index-closure feeds semtree.update(), whose lint reports
  // line numbers; deleting lines would shift every reported number, so blank them in place.

  it('blanks caml attr lines in place — line count unchanged', () => {
    const content = ': title :: My Note\n'
                  + ': tldr :: quick\n'
                  + '\n'
                  + '- [[a]]\n'
                  + '  - [[b]]';
    const out = blankAttrs(content);
    assert.strictEqual(out.split('\n').length, content.split('\n').length);
    assert.strictEqual(out.split('\n')[0], '');
    assert.strictEqual(out.split('\n')[3], '- [[a]]');
    assert.ok(!out.includes('title'));
  });

  it('blanks frontmatter lines in place — line count unchanged', () => {
    const content = '---\n'
                  + 'title: My Note\n'
                  + '---\n'
                  + '\n'
                  + '- [[a]]';
    const out = blankAttrs(content);
    assert.strictEqual(out.split('\n').length, content.split('\n').length);
    assert.strictEqual(out.split('\n')[4], '- [[a]]');
    assert.ok(!out.includes('title'));
  });

  it('attr wikirefs vanish (the index-closure must not follow them)', () => {
    const content = ': related :: [[i.other]]\n'
                  + '\n'
                  + '- [[a]]';
    assert.ok(!blankAttrs(content).includes('i.other'));
  });

});

describe('splitMkdnContent', () => {

  const testSplit = (cse: SplitCase) => (): void => {
    const { prefix, body } = splitMkdnContent(cse.raw);
    assert.strictEqual(body, cse.body);
    assert.strictEqual(prefix + body, cse.raw);
  };

  it('splits into preserved prefix + outline body (prefix + body === raw)', testSplit({
    raw: ': title :: x index\n'
       + '\n'
       + '- [[alpha]]',
    body: '- [[alpha]]',
  }));

  it('frontmatter rides in the prefix', testSplit({
    raw: '---\n'
       + 'title: x\n'
       + '---\n'
       + '\n'
       + '- [[alpha]]',
    body: '- [[alpha]]',
  }));

  it('an attr line below the outline start stays in the body', testSplit({
    raw: ': title :: x\n'
       + '\n'
       + '- [[a]]\n'
       + 'foo :: bar\n'
       + '- [[b]]\n',
    body: '- [[a]]\n'
        + 'foo :: bar\n'
        + '- [[b]]\n',
  }));

  it('a typed wikilink line in the outline stays in the body', testSplit({
    raw: '---\n'
       + 'title: x\n'
       + '---\n'
       + '- [[a]]\n'
       + ':kind::[[b]]\n',
    body: '- [[a]]\n'
        + ':kind::[[b]]\n',
  }));

  it('attrs below a heading stay in the body', testSplit({
    raw: '# x\n'
       + ': title :: x\n'
       + '- [[a]]\n',
    body: '# x\n'
        + ': title :: x\n'
        + '- [[a]]\n',
  }));

  it('a body whose text also appears in the attrs is cut at the body', testSplit({
    raw: '---\n'
       + 'title: x\n'
       + '---\n'
       + 'x',
    body: 'x',
  }));

  it('frontmatter, then caml attrs', testSplit({
    raw: '---\n'
       + 'title: x\n'
       + '---\n'
       + ': type :: index\n'
       + '\n'
       + '- [[a]]\n'
       + 'foo :: bar\n',
    body: '- [[a]]\n'
        + 'foo :: bar\n',
  }));

  it('windows line endings', testSplit({
    raw: ': title :: x\r\n'
       + '\r\n'
       + '- [[a]]\r\n'
       + 'foo :: bar\r\n',
    body: '- [[a]]\r\n'
        + 'foo :: bar\r\n',
  }));

  it('an indented first bullet keeps its indent', testSplit({
    raw: ': title :: x\n'
       + '\n'
       + '  - [[a]]\n',
    body: '  - [[a]]\n',
  }));

  it('no attrs: the whole file is body', testSplit({
    raw: '- [[a]]\n',
    body: '- [[a]]\n',
  }));

  it('an empty file', testSplit({
    raw: '',
    body: '',
  }));

  it('EMPTY body: the whole file is prefix (attrs-only index must not lose its title)', () => {
    const raw = ': title :: zombie index\n\n';
    const { prefix, body } = splitMkdnContent(raw);
    assert.strictEqual(body, '');
    assert.strictEqual(prefix, raw);
  });

});
