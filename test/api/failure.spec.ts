import assert from 'node:assert/strict';

import {
  loadDocTypesFromString,
  loadAttrTypesFromString,
} from '../../src/index';

import type { DocTypeData, AttrTypeData } from '../../src/index';


// failure tier: every error branch gets a test that forces it. The string loaders must
// PROPAGATE parse errors (malformed toml/yaml throw, not swallowed); empty content or an
// unknown extension yields a well-defined empty result.

describe('failure', () => {

  describe('loadDocTypesFromString()', () => {

    it('malformed toml; parse error propagates (throws; not swallowed)', () => {
      assert.throws(() => loadDocTypesFromString('[entry\n'
                                               + 'color=', '.toml'));
    });

    it('malformed yaml; parse error propagates (throws; not swallowed)', () => {
      assert.throws(() => loadDocTypesFromString('entry:\n'
                                               + '  color: "unclosed\n'
                                               + ' bad', '.yaml'));
    });

    it('empty content; well-defined empty result', () => {
      const data: DocTypeData = loadDocTypesFromString('', '.toml');
      assert.deepStrictEqual(data, { resAttr: false });
    });

    it('unknown extension; well-defined empty result', () => {
      const data: DocTypeData = loadDocTypesFromString('[entry]', '.json');
      assert.deepStrictEqual(data, { resAttr: false });
    });

  });

  describe('loadAttrTypesFromString()', () => {

    it('malformed toml; parse error propagates (throws; not swallowed)', () => {
      assert.throws(() => loadAttrTypesFromString('[hypernym\n'
                                                + 'sync=', '.toml'));
    });

    it('malformed yaml; parse error propagates (throws; not swallowed)', () => {
      assert.throws(() => loadAttrTypesFromString('hypernym:\n'
                                                + '  sync: "unclosed\n'
                                                + ' bad', '.yaml'));
    });

    it('unknown extension; well-defined empty result', () => {
      const data: AttrTypeData = loadAttrTypesFromString('[hypernym]', '.json');
      assert.deepStrictEqual(data, {});
    });

  });

});
