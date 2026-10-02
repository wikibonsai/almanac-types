import assert from 'node:assert/strict';

import { stripAttrs, blankAttrs, splitTreeContent } from '../../../src/index';


describe('strip', () => {

  describe('stripAttrs', () => {

    it('removes YAML frontmatter and CAML attr lines, leaving the body', () => {
      assert.strictEqual(
        stripAttrs('---\ntype: index\n---\n: tags :: a\n\n- [[child]]'),
        '- [[child]]',
      );
    });

    it('leaves a body with no attrs unchanged', () => {
      assert.strictEqual(stripAttrs('- [[a]]\n- [[b]]'), '- [[a]]\n- [[b]]');
    });

  });

  describe('blankAttrs', () => {

    it('blanks attr/frontmatter lines but preserves the line count', () => {
      const raw: string = '---\ntype: index\n---\n: tags :: a\n- [[child]]';
      const out: string = blankAttrs(raw);
      assert.strictEqual(out.split('\n').length, raw.split('\n').length);
      assert.ok(out.includes('- [[child]]'));
      assert.ok(!out.includes('type: index'));
    });

  });

  describe('splitTreeContent', () => {

    it('splits prefix (metadata) from body (outline); prefix + body === raw', () => {
      const raw: string = '---\ntitle: x\n---\n\n- [[child]]';
      const { prefix, body } = splitTreeContent(raw);
      assert.strictEqual(prefix + body, raw);
      assert.strictEqual(body, '- [[child]]');
    });

    it('treats a metadata-only file as all prefix (empty-body guard)', () => {
      const raw: string = ': title :: x index\n\n';
      const { prefix, body } = splitTreeContent(raw);
      assert.strictEqual(body, '');
      assert.strictEqual(prefix, raw);
    });

  });

});
