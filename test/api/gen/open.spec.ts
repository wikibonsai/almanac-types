import assert from 'node:assert/strict';

import { openAttrKey } from '../../../src/index';
import type { AttrTypeData } from '../../../src/index';


// fixtures

const OPEN_TYPES: AttrTypeData = { url: { compute: 'open' } };
const NO_OPEN_TYPES: AttrTypeData = { title: { case: 'Title Case' } };


describe('open', () => {

  describe('openAttrKey', () => {

    it('returns the attr name bound to compute="open"', () => {
      assert.strictEqual(openAttrKey(OPEN_TYPES), 'url');
    });

    it('empty string when no attr binds the open behavior', () => {
      assert.strictEqual(openAttrKey(NO_OPEN_TYPES), '');
      assert.strictEqual(openAttrKey({}), '');
    });

  });

});
