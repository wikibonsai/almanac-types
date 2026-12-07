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
  initAttrs: 'function',
  setAttrs: 'function',
  splitFrontmatter: 'function',
  splitAttrs: 'function',
  blankAttrs: 'function',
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

  it('load', testGroup(LOAD));

  it('defaults', testGroup(DEFAULTS));

  it('default manifests', testGroup(MANIFESTS));

  it('resolve and ontology', testGroup(ONTOLOGY));

  it('motif', testGroup(MOTIF));

  it('templates and scaffold', testGroup(SCAFFOLD));

  it('attr load and dump', testGroup(ATTR_LOAD_DUMP));

  it('mutate', testGroup(MUTATE));

  it('durable id', testGroup(ID));

  it('compute', testGroup(COMPUTE));

  it('affixes', testGroup(AFFIXES));

  it('placeholders', testGroup(PLACEHOLDERS));

  it('check', testGroup(CHECK));

  it('nothing else', () => {
    const listed: string[] = Object.keys({
      ...LOAD, ...DEFAULTS, ...MANIFESTS, ...ONTOLOGY, ...MOTIF, ...SCAFFOLD, ...ATTR_LOAD_DUMP,
      ...MUTATE, ...ID, ...COMPUTE, ...AFFIXES, ...PLACEHOLDERS, ...CHECK,
    });
    assert.deepStrictEqual(Object.keys(actual).sort(), listed.sort());
  });

});
