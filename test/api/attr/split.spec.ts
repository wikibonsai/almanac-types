import assert from 'node:assert/strict';

import { blankAttrs, splitAttrs } from '../../../src/index';


interface SplitCase {
  raw: string;
  body: string;
}

interface BlankCase {
  content: string;
  expected: string;
}

describe('splitAttrs', () => {

  const testSplit = (cse: SplitCase) => (): void => {
    const { prefix, body }: { prefix: string; body: string } = splitAttrs(cse.raw);
    assert.strictEqual(body, cse.body);
    assert.strictEqual(prefix + body, cse.raw);
  };

  describe('success', () => {

    it('caml attrs ride in the prefix, the outline is the body', testSplit({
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

    it('a caml list attr\'s indented items ride in the prefix', testSplit({
      raw: ': title :: x\n'
         + ': tags ::\n'
         + '  - a\n'
         + '  - b\n'
         + '\n'
         + '- [[alpha]]\n'
         + '  - [[beta]]\n',
      body: '- [[alpha]]\n'
          + '  - [[beta]]\n',
    }));

    it('a caml list attr\'s wikiref items ride in the prefix', testSplit({
      raw: ': related ::\n'
         + '- [[x]]\n'
         + '- [[y]]\n'
         + '\n'
         + '- [[alpha]]\n',
      body: '- [[alpha]]\n',
    }));

    it('a caml list attr below frontmatter rides in the prefix', testSplit({
      raw: '---\n'
         + 'title: x\n'
         + '---\n'
         + ': tags ::\n'
         + '  - a\n'
         + '\n'
         + '- [[alpha]]\n',
      body: '- [[alpha]]\n',
    }));

    it('a caml block scalar attr\'s lines ride in the prefix', testSplit({
      raw: ': tldr :: |\n'
         + '  line one\n'
         + '  line two\n'
         + '\n'
         + '- [[alpha]]\n',
      body: '- [[alpha]]\n',
    }));

    it('a hyphenated caml key rides in the prefix', testSplit({
      raw: ': my-key :: x\n'
         + '\n'
         + '- [[alpha]]\n',
      body: '- [[alpha]]\n',
    }));

    it('unprefixed caml attrs ride in the prefix', testSplit({
      raw: 'title :: My Note\n'
         + 'tags :: a, b\n'
         + '\n'
         + '- [[item1]]',
      body: '- [[item1]]',
    }));

    it('a wikiref inside frontmatter rides in the prefix', testSplit({
      raw: '---\n'
         + 'related: "[[alpha]]"\n'
         + '---\n'
         + '- [[alpha]]\n'
         + '- [[beta]]',
      body: '- [[alpha]]\n'
          + '- [[beta]]',
    }));

    it('every blank line below the attrs rides in the prefix', testSplit({
      raw: ': title :: Note\n'
         + '\n'
         + '\n'
         + '- [[item]]',
      body: '- [[item]]',
    }));

  });

  describe('edge', () => {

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

    it('a list attr below the outline start stays in the body', testSplit({
      raw: ': title :: x\n'
         + '\n'
         + '- [[a]]\n'
         + '\n'
         + ': tags ::\n'
         + '  - b\n',
      body: '- [[a]]\n'
          + '\n'
          + ': tags ::\n'
          + '  - b\n',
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

    it('a bullet right below a list attr\'s items is one more item in the prefix', testSplit({
      raw: ': tags ::\n'
         + '  - a\n'
         + '- [[x]]\n',
      body: '',
    }));

    it('a body whose text also appears in the attrs is cut at the body', testSplit({
      raw: '---\n'
         + 'title: x\n'
         + '---\n'
         + 'x',
      body: 'x',
    }));

    it('windows line endings', testSplit({
      raw: ': title :: x\r\n'
         + '\r\n'
         + '- [[a]]\r\n'
         + 'foo :: bar\r\n',
      body: '- [[a]]\r\n'
          + 'foo :: bar\r\n',
    }));

    it('windows line endings: frontmatter', testSplit({
      raw: '---\r\n'
         + 'title: x\r\n'
         + '---\r\n'
         + '\r\n'
         + '- [[a]]\r\n',
      body: '- [[a]]\r\n',
    }));

    it('a rule further down is body', testSplit({
      raw: '- [[alpha]]\n'
         + '---\n'
         + '- [[beta]]',
      body: '- [[alpha]]\n'
          + '---\n'
          + '- [[beta]]',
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

    it('an attrs-only doc is all prefix, so an outline edit keeps its title', testSplit({
      raw: ': title :: zombie index\n'
         + '\n',
      body: '',
    }));

    it('an attrs-only doc ending in a list attr is all prefix', testSplit({
      raw: ': title :: x\n'
         + ': tags ::\n'
         + '  - a\n'
         + '  - b\n',
      body: '',
    }));

    it('an attrs-only doc ending without a line break is all prefix', testSplit({
      raw: ': title :: x',
      body: '',
    }));

  });

  describe('failure', () => {

    it('list items under no attr key are body', testSplit({
      raw: '  - a\n'
         + '  - b\n',
      body: '  - a\n'
          + '  - b\n',
    }));

    it('list items after a blank line are not the attr\'s items, so they are body', testSplit({
      raw: ': tags ::\n'
         + '\n'
         + '  - a\n'
         + '\n'
         + '- [[x]]\n',
      body: '  - a\n'
          + '\n'
          + '- [[x]]\n',
    }));

    it('an escaped attr marker is body', testSplit({
      raw: '\\: a :: b\n'
         + '- [[x]]\n',
      body: '\\: a :: b\n'
          + '- [[x]]\n',
    }));

    it('a line with no attr key is body', testSplit({
      raw: ':: x\n'
         + '- [[a]]\n',
      body: ':: x\n'
          + '- [[a]]\n',
    }));

    it('a frontmatter block that never closes is body', testSplit({
      raw: '---\n'
         + 'title: x\n'
         + '- [[a]]\n',
      body: '---\n'
          + 'title: x\n'
          + '- [[a]]\n',
    }));

  });

});

describe('blankAttrs', () => {

  // line-preserving: knowtree.update's lint reports line numbers, so attr lines blank in place
  const testBlank = (cse: BlankCase) => (): void => {
    const blanked: string = blankAttrs(cse.content);
    assert.strictEqual(blanked, cse.expected);
    assert.strictEqual(blanked.split('\n').length, cse.content.split('\n').length);
  };

  describe('success', () => {

    it('blanks caml attr lines in place', testBlank({
      content: ': title :: My Note\n'
             + ': tldr :: quick\n'
             + '\n'
             + '- [[a]]\n'
             + '  - [[b]]',
      expected: '\n'
              + '\n'
              + '\n'
              + '- [[a]]\n'
              + '  - [[b]]',
    }));

    it('blanks frontmatter lines in place', testBlank({
      content: '---\n'
             + 'title: My Note\n'
             + '---\n'
             + '\n'
             + '- [[a]]',
      expected: '\n'
              + '\n'
              + '\n'
              + '\n'
              + '- [[a]]',
    }));

    it('blanks attr wikirefs, so the index closure does not follow them', testBlank({
      content: ': related :: [[i.other]]\n'
             + '\n'
             + '- [[a]]',
      expected: '\n'
              + '\n'
              + '- [[a]]',
    }));

    it('blanks a caml list attr with its items', testBlank({
      content: ': related ::\n'
             + '  - [[i.other]]\n'
             + '  - [[i.more]]\n'
             + '\n'
             + '- [[a]]\n',
      expected: '\n'
              + '\n'
              + '\n'
              + '\n'
              + '- [[a]]\n',
    }));

    it('blanks a hyphenated caml key', testBlank({
      content: ': my-key :: [[i.other]]\n'
             + '\n'
             + '- [[a]]\n',
      expected: '\n'
              + '\n'
              + '- [[a]]\n',
    }));

  });

  describe('edge', () => {

    it('an attr line below the outline start stays', testBlank({
      content: ': title :: x\n'
             + '\n'
             + '- [[a]]\n'
             + 'foo :: [[i.other]]\n',
      expected: '\n'
              + '\n'
              + '- [[a]]\n'
              + 'foo :: [[i.other]]\n',
    }));

    it('windows line endings: a blanked line keeps its line break', testBlank({
      content: ': title :: x\r\n'
             + '\r\n'
             + '- [[a]]\r\n',
      expected: '\r\n'
              + '\r\n'
              + '- [[a]]\r\n',
    }));

    it('no attrs: unchanged', testBlank({
      content: '- [[a]]\n',
      expected: '- [[a]]\n',
    }));

    it('an empty note', testBlank({
      content: '',
      expected: '',
    }));

  });

  describe('failure', () => {

    it('list items after a blank line below an attr stay', testBlank({
      content: ': tags ::\n'
             + '\n'
             + '  - [[i.other]]\n',
      expected: '\n'
              + '\n'
              + '  - [[i.other]]\n',
    }));

    it('an escaped attr marker stays', testBlank({
      content: '\\: a :: [[i.other]]\n'
             + '- [[a]]\n',
      expected: '\\: a :: [[i.other]]\n'
              + '- [[a]]\n',
    }));

  });

});
