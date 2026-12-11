/** manifest parsing: doctype / attrtype definitions from TOML or YAML strings */

import toml from '@iarna/toml';
import * as yaml from 'js-yaml';

import type { CheckMessage, DocOpts, DocOptsIndex, DocTypeData, AttrTypeData } from '../types';


/** a doctype section kept to the keys DocOpts declares, with a warning per key it dropped */
interface KeptSection {
  opts: DocOpts;
  warnings: CheckMessage[];
}

/** the keys a doctype takes: every DocOpts field, which the type holds this map to */
const DOCTYPE_KEYS: Record<keyof DocOpts, true> = {
  path: true,
  attr: true,
  prefix: true,
  suffix: true,
  stem: true,
  color: true,
  template: true,
  icon: true,
  root: true,
  attrs: true,
  pin: true,
};

/** a doctype section's keys DocOpts declares, as written; each other key is one warning */
function keepDeclared(doctype: string, section: Record<string, unknown>): KeptSection {
  const opts: Record<string, unknown> = {};
  const warnings: CheckMessage[] = [];
  for (const [key, val] of Object.entries(section)) {
    if (Object.prototype.hasOwnProperty.call(DOCTYPE_KEYS, key)) {
      opts[key] = val;
    } else {
      warnings.push({
        rule: 'doctype-key',
        message: `doctype ${JSON.stringify(doctype)} drops key ${JSON.stringify(key)}, `
               + 'which a doctype does not take',
      });
    }
  }
  return { opts: opts as DocOpts, warnings };
}

/** a plain map: a parsed date, list or scalar is not one */
function isMap(val: unknown): val is Record<string, unknown> {
  return Object.prototype.toString.call(val) === '[object Object]';
}

function finalizeDocTypeData(raw: unknown): DocTypeData {
  if (!isMap(raw)) {
    return {
      resAttr: false,
      warnings: [
        {
          rule: 'toplevel-map',
          message: 'the manifest is not a map of doctypes, so it holds none',
        },
      ],
    };
  }
  const result: DocTypeData = {};
  const types: DocOptsIndex = {};
  const warnings: CheckMessage[] = [];
  let uses: boolean = false;
  for (const [key, val] of Object.entries(raw)) {
    // a map is a doctype section; any other top level value belongs to no doctype
    if (isMap(val)) {
      const kept: KeptSection = keepDeclared(key, val);
      types[key] = kept.opts;
      warnings.push(...kept.warnings);
      // resAttr reads only the keys the doctype kept
      if (kept.opts.attr) {
        uses = true;
      }
    } else {
      warnings.push({
        rule: 'toplevel-key',
        message: `the manifest drops top level key ${JSON.stringify(key)}, `
               + 'which belongs to no doctype',
      });
    }
  }
  if (Object.keys(types).length > 0) {
    result.types = types;
  }
  result.resAttr = uses;
  if (warnings.length > 0) {
    result.warnings = warnings;
  }
  return result;
}

// doc types

/**
 * parse a doctype manifest string by `ext` (`.toml`, `.yaml`, `.yml`; any other gives no
 * doctypes); no filesystem dependency, so safe for browser/bundled environments; a doctype keeps
 * the keys DocOpts declares, and each other key is dropped and reported in `warnings`, as is each
 * top level key that holds no table and a manifest that is not a map
 *
 * @throws TomlError or YAMLException when `content` does not parse
 */
export function loadDocTypesFromString(ext: string, content: string): DocTypeData {
  return parseDocTypeString(ext, content);
}

function parseDocTypeString(ext: string, content: string): DocTypeData {
  if (ext === '.toml') {
    const data: any = toml.parse(content);
    if (data !== undefined && data !== null) {
      return finalizeDocTypeData(data);
    }
  }
  if (ext === '.yaml' || ext === '.yml') {
    const data: any = yaml.load(content);
    if (data !== undefined && data !== null) {
      return finalizeDocTypeData(data);
    }
  }
  return finalizeDocTypeData({});
}

// rel types

/**
 * parse an attrtype manifest string by `ext` (`.toml`, `.yaml`, `.yml`; any other gives `{}`);
 * no filesystem dependency, so safe for browser/bundled environments
 *
 * @throws TomlError or YAMLException when `content` does not parse
 */
export function loadAttrTypesFromString(ext: string, content: string): AttrTypeData {
  return parseAttrTypeString(ext, content);
}

function parseAttrTypeString(ext: string, content: string): AttrTypeData {
  if (ext === '.toml') {
    const data: any = toml.parse(content);
    if (data !== undefined && data !== null) { return data as AttrTypeData; }
  }
  if (ext === '.yaml' || ext === '.yml') {
    const data: any = yaml.load(content);
    // only a map is attrtypes; a scalar or a list is the empty map
    if (data && typeof data === 'object' && !Array.isArray(data)) { return data as AttrTypeData; }
  }
  return {};
}
