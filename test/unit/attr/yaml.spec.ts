import assert from 'node:assert/strict';

import { stripFrontmatter } from '../../../src/lib/attr/yaml';


interface StripFrontmatterCase {
  content: string;
  expected: string;
}

describe('yaml', () => {

  describe('stripFrontmatter', () => {

    const testStripFrontmatter = (cse: StripFrontmatterCase) => (): void => {
      assert.strictEqual(stripFrontmatter(cse.content), cse.expected);
    };

    it('strips a leading --- … --- block and trims leading newlines', testStripFrontmatter({
      content: '---\n'
             + 'title: x\n'
             + '---\n'
             + '\n'
             + 'body text',
      expected: 'body text',
    }));

    it('leaves text without frontmatter unchanged', testStripFrontmatter({
      content: 'no frontmatter\n'
             + 'here',
      expected: 'no frontmatter\n'
              + 'here',
    }));

    it('leaves text unchanged when the closing fence is missing', testStripFrontmatter({
      content: '---\n'
             + 'unclosed',
      expected: '---\n'
              + 'unclosed',
    }));

    it('does not touch CAML (unfenced) attrs', testStripFrontmatter({
      content: ': type :: note\n'
             + 'body',
      expected: ': type :: note\n'
              + 'body',
    }));

    it('windows line endings: no stray line break opens the body', testStripFrontmatter({
      content: '---\r\n'
             + 'title: x\r\n'
             + '---\r\n'
             + '\r\n'
             + 'body',
      expected: 'body',
    }));

  });

});
