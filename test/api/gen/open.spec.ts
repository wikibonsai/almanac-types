import assert from 'node:assert/strict';

import { isOpenableUri, openAttrKey, resolveOpenTarget } from '../../../src/index';
import type { AttrTypeData, OpenTarget } from '../../../src/index';


// fixtures
const OPEN_TYPES: AttrTypeData = { url: { compute: 'open' } };
const NO_OPEN_TYPES: AttrTypeData = { title: { case: 'Title Case' } };


interface OpenTargetCase {
  content: string;
  attrTypes: AttrTypeData;
  expected: OpenTarget | null;
}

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
      assert.strictEqual(isOpenableUri('/Users/me/scan.pdf'), false); // bare abs path, needs file://
      assert.strictEqual(isOpenableUri('just some text'), false);
      assert.strictEqual(isOpenableUri(''), false);
    });

  });

  describe('openAttrKey', () => {

    it('returns the attr name bound to compute="open"', () => {
      assert.strictEqual(openAttrKey(OPEN_TYPES), 'url');
    });

    it('empty string when no attr binds the open behavior', () => {
      assert.strictEqual(openAttrKey(NO_OPEN_TYPES), '');
      assert.strictEqual(openAttrKey({}), '');
    });

  });

  describe('resolveOpenTarget', () => {

    const testOpenTarget = (cse: OpenTargetCase) => (): void => {
      assert.deepStrictEqual(resolveOpenTarget(cse.content, cse.attrTypes), cse.expected);
    };

    it('caml: reads the open-attr value → { key, url }', testOpenTarget({
      content: ': url :: file:///x/scan.pdf\n'
             + '\n'
             + 'body',
      attrTypes: OPEN_TYPES,
      expected: { key: 'url', url: 'file:///x/scan.pdf' },
    }));

    it('yaml: reads the open-attr value → { key, url } (engine-transparent)', testOpenTarget({
      content: '---\n'
             + 'url: https://ex.com\n'
             + '---\n'
             + 'body',
      attrTypes: OPEN_TYPES,
      expected: { key: 'url', url: 'https://ex.com' },
    }));

    it('null when the value is not an openable URI', testOpenTarget({
      content: ': url :: just text\n'
             + '\n'
             + 'b',
      attrTypes: OPEN_TYPES,
      expected: null,
    }));

    it('null when no attr binds the open behavior', testOpenTarget({
      content: ': url :: file:///x\n'
             + '\n'
             + 'b',
      attrTypes: NO_OPEN_TYPES,
      expected: null,
    }));

    it('null when the open attr is declared but the note does not carry it', testOpenTarget({
      content: ': other :: x\n'
             + '\n'
             + 'b',
      attrTypes: OPEN_TYPES,
      expected: null,
    }));

    it('picks the first openable value when the attr holds a list', testOpenTarget({
      content: ': url :: not-a-uri, https://ex.com\n'
             + '\n'
             + 'b',
      attrTypes: OPEN_TYPES,
      expected: { key: 'url', url: 'https://ex.com' },
    }));

  });

});
