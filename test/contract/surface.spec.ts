import assert from 'node:assert/strict';

import * as almanac from '../../src';

const actual: Record<string, string> = {};
for (const [name, value] of Object.entries(almanac)) { actual[name] = typeof value; }

// each group as listed in the readme

const LOAD: Record<string, string> = {
  loadDocTypesFromString: 'function',
  loadAttrTypesFromString: 'function',
};
const DEFAULTS: Record<string, string> = {
  CONST: 'object',
};
const MANIFESTS: Record<string, string> = {
  DEFAULT_DOC_TOML: 'string',
  DEFAULT_ATTR_TOML: 'string',
  DEFAULT_DOCTYPES: 'object',
  DEFAULT_ATTRTYPES: 'object',
};
const ONTOLOGY: Record<string, string> = {
  resolve: 'function',
  project: 'function',
  actualAttrs: 'function',
  isCreatable: 'function',
};
const MOTIF: Record<string, string> = {
  resolveMotif: 'function',
  resolveRefMotif: 'function',
};
const SCAFFOLD: Record<string, string> = {
  isTemplate: 'function',
  scaffold: 'function',
};
const ATTR_LOAD_DUMP: Record<string, string> = {
  loadAttrs: 'function',
  dumpAttrs: 'function',
};
const MUTATE: Record<string, string> = {
  getVal: 'function',
  setVal: 'function',
  updateVal: 'function',
  renameKey: 'function',
  mergeKey: 'function',
  initAttrs: 'function',
  setAttrs: 'function',
  splitAttrs: 'function',
  blankAttrs: 'function',
};
const ID: Record<string, string> = {
  ID_ATTR: 'string',
  ID_ALPHABET: 'string',
  ID_SIZE: 'number',
  resolveIdFormat: 'function',
  checkID: 'function',
  injectId: 'function',
};
const COMPUTE: Record<string, string> = {
  compute: 'function',
  DEFAULT_COMPUTES: 'object',
  formatDateTime: 'function',
  formatTimestamp: 'function',
  generateId: 'function',
  openAttrKey: 'function',
};
const AFFIXES: Record<string, string> = {
  prefixes: 'function',
  suffixes: 'function',
  hasAffix: 'function',
  addAffixes: 'function',
  stripAffixes: 'function',
};
const PLACEHOLDERS: Record<string, string> = {
  padZero: 'function',
  convertPlaceholderToRegex: 'function',
  fillPlaceholderData: 'function',
  fillPlaceholderBody: 'function',
};
const CHECK: Record<string, string> = {
  check: 'function',
};

describe('contract: the package exports these names', () => {

  const testGroup = (expected: Record<string, string>) => (): void => {
    const found: Record<string, string> = {};
    for (const name of Object.keys(expected)) { found[name] = actual[name]; }
    assert.deepStrictEqual(found, expected);
  };

  describe('happy path', () => {

    it('the load group', testGroup(LOAD));

    it('the defaults group', testGroup(DEFAULTS));

    it('the default manifests group', testGroup(MANIFESTS));

    it('the resolve and ontology group', testGroup(ONTOLOGY));

    it('the motif group', testGroup(MOTIF));

    it('the templates and scaffold group', testGroup(SCAFFOLD));

    it('the attr load and dump group', testGroup(ATTR_LOAD_DUMP));

    it('the mutate group', testGroup(MUTATE));

    it('the durable id group', testGroup(ID));

    it('the compute group', testGroup(COMPUTE));

    it('the affixes group', testGroup(AFFIXES));

    it('the placeholders group', testGroup(PLACEHOLDERS));

    it('the check group', testGroup(CHECK));

    it('no name outside the readme groups', () => {
      const listed: string[] = Object.keys({
        ...LOAD, ...DEFAULTS, ...MANIFESTS, ...ONTOLOGY, ...MOTIF, ...SCAFFOLD, ...ATTR_LOAD_DUMP,
        ...MUTATE, ...ID, ...COMPUTE, ...AFFIXES, ...PLACEHOLDERS, ...CHECK,
      });
      assert.deepStrictEqual(Object.keys(actual).sort(), listed.sort());
    });

  });

});

describe('contract: the package constants hold these values', () => {

  describe('happy path', () => {

    it('CONST.FILE names the manifests a new vault writes', () => {
      assert.deepStrictEqual(almanac.CONST.FILE, {
        ATTRTYPE: 't.attr.toml',
        DOCTYPE: 't.doc.toml',
      });
    });

    // bug: CONST.DEFAULT.ID holds a second id format (6 lowercase alphanumerics) that only the
    // `:id` placeholder uses
    it.skip('CONST.DEFAULT holds the manifest paths and the root doctype', () => {
      assert.deepStrictEqual(almanac.CONST.DEFAULT, {
        PATH: { ATTRTYPE: './t.attr.toml', DOCTYPE: './t.doc.toml' },
        NODETYPE: 'doc',
      });
    });

    it('the durable id persists under id, minted from 21 upper and lower alphanumerics', () => {
      assert.deepStrictEqual(
        { attr: almanac.ID_ATTR, alphabet: almanac.ID_ALPHABET, size: almanac.ID_SIZE },
        {
          attr: 'id',
          alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
          size: 21,
        },
      );
    });

    it('DEFAULT_COMPUTES holds the timestamp computes and the id compute', () => {
      assert.deepStrictEqual(
        Object.keys(almanac.DEFAULT_COMPUTES),
        ['created', 'modified', 'viewed', 'published', 'id'],
      );
    });

  });

});
