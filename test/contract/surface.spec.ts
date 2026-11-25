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
  DOCTYPE_FILE: 'string',
  ATTRTYPE_FILE: 'string',
  DOCTYPE_FILES: 'object',
  ATTRTYPE_FILES: 'object',
  DEFAULT_DOCTYPE_PATH: 'string',
  DEFAULT_ATTRTYPE_PATH: 'string',
  DEFAULT_ID_ALPHABET: 'string',
  DEFAULT_ID_SIZE: 'number',
  NODE_TYPE_DEFAULT: 'string',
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
  splitTemplateAttrs: 'function',
};
const MUTATE: Record<string, string> = {
  readAttrs: 'function',
  getVal: 'function',
  setVal: 'function',
  updateVal: 'function',
  renameKey: 'function',
  initAttrs: 'function',
  setAttrs: 'function',
  strip: 'function',
  stripFrontmatter: 'function',
  splitFrontmatter: 'function',
  frontmatterText: 'function',
  blankAttrs: 'function',
  splitMkdnContent: 'function',
};
const ID: Record<string, string> = {
  ID_ATTR: 'string',
  ID_ALPHABET: 'string',
  ID_SIZE: 'number',
  checkID: 'function',
  injectId: 'function',
};
const COMPUTE: Record<string, string> = {
  compute: 'function',
  DEFAULT_COMPUTES: 'object',
  formatDateTime: 'function',
  formatTimestamp: 'function',
  generateId: 'function',
  isOpenableUri: 'function',
  openAttrKey: 'function',
  resolveOpenTarget: 'function',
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
  validateSyncPairs: 'function',
  validateDoctypeAttrs: 'function',
  validateInstanceAttrs: 'function',
};

describe('contract: the package exports these names', () => {

  const testGroup = (expected: Record<string, string>) => (): void => {
    const found: Record<string, string> = {};
    for (const name of Object.keys(expected)) { found[name] = actual[name]; }
    assert.deepStrictEqual(found, expected);
  };

  it('load', testGroup(LOAD));

  it('defaults', testGroup(DEFAULTS));

  it('default manifests', testGroup(MANIFESTS));

  it('resolve and ontology', testGroup(ONTOLOGY));

  it('motif', testGroup(MOTIF));

  it('templates and scaffold', testGroup(SCAFFOLD));

  it('mutate', testGroup(MUTATE));

  it('durable id', testGroup(ID));

  it('compute', testGroup(COMPUTE));

  it('affixes', testGroup(AFFIXES));

  it('placeholders', testGroup(PLACEHOLDERS));

  it('check', testGroup(CHECK));

});
