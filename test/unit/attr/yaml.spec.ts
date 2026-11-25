import assert from 'node:assert/strict';

import { stripFrontmatter } from '../../../src/index';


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
      content: '---\ntitle: x\n---\n\nbody text',
      expected: 'body text',
    }));

    it('leaves text without frontmatter unchanged', testStripFrontmatter({
      content: 'no frontmatter\nhere',
      expected: 'no frontmatter\nhere',
    }));

    it('leaves text unchanged when the closing fence is missing', testStripFrontmatter({
      content: '---\nunclosed',
      expected: '---\nunclosed',
    }));

    it('does not touch CAML (unfenced) attrs', testStripFrontmatter({
      content: ': type :: note\nbody',
      expected: ': type :: note\nbody',
    }));

  });

});
