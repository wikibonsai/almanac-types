import assert from 'node:assert/strict';

import { isOpenableUri } from '../../src/index';


describe('open', () => {

  describe('isOpenableUri', () => {

    it('true for explicit OS-openable schemes (file / http(s) / mailto)', () => {
      assert.strictEqual(isOpenableUri('file:///Users/me/scan.pdf'), true);
      assert.strictEqual(isOpenableUri('http://example.com'), true);
      assert.strictEqual(isOpenableUri('https://example.com/x'), true);
      assert.strictEqual(isOpenableUri('mailto:a@b.com'), true);
      assert.strictEqual(isOpenableUri('  file://x  '), true); // trims
    });

    it('false for non-scheme values (vault hrefs, wikirefs, bare paths, text)', () => {
      assert.strictEqual(isOpenableUri('/note'), false);
      assert.strictEqual(isOpenableUri('[[some-note]]'), false);
      assert.strictEqual(isOpenableUri('/Users/me/scan.pdf'), false); // bare abs path — needs file://
      assert.strictEqual(isOpenableUri('just some text'), false);
      assert.strictEqual(isOpenableUri(''), false);
    });

  });

});
