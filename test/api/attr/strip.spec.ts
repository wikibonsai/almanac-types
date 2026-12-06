import assert from 'node:assert/strict';

import { strip } from '../../../src/index';


interface StripCase {
  content: string;
  expected: string;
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
