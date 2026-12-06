import assert from 'node:assert/strict';

import { frontmatterText, stripFrontmatter } from '../../../src/lib/attr/yaml';


interface StripFrontmatterCase {
  content: string;
  expected: string;
}

interface FrontmatterTextCase {
  content: string;
  expected: string | null;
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

  describe('frontmatterText', () => {

    const testFrontmatterText = (cse: FrontmatterTextCase) => (): void => {
      assert.strictEqual(frontmatterText(cse.content), cse.expected);
    };

    it('the yaml between the fences', testFrontmatterText({
      content: '---\n'
             + 'a: 1\n'
             + 'b: 2\n'
             + '---\n'
             + '\n'
             + 'body\n',
      expected: 'a: 1\n'
              + 'b: 2',
    }));

    it('null for caml attrs', testFrontmatterText({
      content: ': a :: 1\n'
             + '\n'
             + 'body\n',
      expected: null,
    }));

    it('null when the block never closes', testFrontmatterText({
      content: '---\n'
             + 'a: 1\n'
             + 'body\n',
      expected: null,
    }));

    it('null for a rule further down', testFrontmatterText({
      content: 'body\n'
             + '---\n'
             + 'more\n'
             + '---\n',
      expected: null,
    }));

    it('null for an empty note', testFrontmatterText({
      content: '',
      expected: null,
    }));

  });

});
