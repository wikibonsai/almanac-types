import assert from 'node:assert/strict';

import { stripFrontmatter } from '../../../src/index';


describe('yaml', () => {

  describe('stripFrontmatter', () => {

    it('strips a leading --- … --- block and trims leading newlines', () => {
      assert.strictEqual(stripFrontmatter('---\ntitle: x\n---\n\nbody text'), 'body text');
    });

    it('leaves text without frontmatter unchanged', () => {
      assert.strictEqual(stripFrontmatter('no frontmatter\nhere'), 'no frontmatter\nhere');
    });

    it('leaves text unchanged when the closing fence is missing', () => {
      assert.strictEqual(stripFrontmatter('---\nunclosed'), '---\nunclosed');
    });

    it('does not touch CAML (unfenced) attrs', () => {
      assert.strictEqual(stripFrontmatter(': type :: note\nbody'), ': type :: note\nbody');
    });

  });

});
