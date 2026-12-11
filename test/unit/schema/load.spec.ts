import assert from 'node:assert/strict';

import { loadAttrTypesFromString, loadDocTypesFromString } from '../../../src/lib/schema/load';
import type { AttrTypeData, DocTypeData } from '../../../src/lib/types';

interface DocTypesCase {
  content: string;
  expected: DocTypeData;
}

interface AttrTypesCase {
  content: string;
  expected: AttrTypeData;
}

describe('load', () => {

  describe('loadDocTypesFromString', () => {

    const testDocTypes = (cse: DocTypesCase) => (): void => {
      assert.deepStrictEqual(loadDocTypesFromString('.yaml', cse.content), cse.expected);
    };

    it('yaml that parses to null', testDocTypes({
      content: '# a comment alone\n',
      expected: { resAttr: false },
    }));

    it('top-level scalars and lists are not doctypes; each is reported', testDocTypes({
      content: 'version: 1\n'
             + 'names: [a, b]\n'
             + 'entry: { prefix: e. }\n',
      expected: {
        resAttr: false,
        types: { entry: { prefix: 'e.' } },
        warnings: [
          {
            rule: 'toplevel-key',
            message: 'the manifest drops top level key "version", which belongs to no doctype',
          },
          {
            rule: 'toplevel-key',
            message: 'the manifest drops top level key "names", which belongs to no doctype',
          },
        ],
      },
    }));

    it('a falsy attr does not set resAttr', testDocTypes({
      content: 'entry: { attr: false }\n',
      expected: { resAttr: false, types: { entry: { attr: false as unknown as string } } },
    }));

  });

  describe('loadAttrTypesFromString', () => {

    const testAttrTypes = (cse: AttrTypesCase) => (): void => {
      assert.deepStrictEqual(loadAttrTypesFromString('.yaml', cse.content), cse.expected);
    };

    it('yaml that parses to null', testAttrTypes({
      content: '# a comment alone\n',
      expected: {},
    }));

  });

});
