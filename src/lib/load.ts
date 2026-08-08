import toml from '@iarna/toml';
import * as yaml from 'js-yaml';

import type { DocOpts, DocOptsIndex, DocTypeData, AttrTypeData } from './types';
import { TOP_RESERVED } from './const';


function subtreeHasTruthyAttr(node: unknown): boolean {
  if (node === null || typeof node !== 'object' || Array.isArray(node)) {
    return false;
  }
  const o = node as Record<string, unknown>;
  if (Boolean(o.attr)) {
    return true;
  }
  for (const v of Object.values(o)) {
    if (subtreeHasTruthyAttr(v)) {
      return true;
    }
  }
  return false;
}

function finalizeDocTypeData(raw: Record<string, unknown>): DocTypeData {
  const result: DocTypeData = {};
  const types: DocOptsIndex = {};
  for (const [key, val] of Object.entries(raw)) {
    if (key === 'type_tree' && typeof val === 'string') {
      result.type_tree = val;
    } else if (TOP_RESERVED.has(key)) {
      continue;
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      types[key] = val as DocOpts;
    }
  }
  if (Object.keys(types).length > 0) {
    result.types = types;
  }
  let uses: boolean = false;
  if (result.types) {
    for (const val of Object.values(result.types)) {
      if (subtreeHasTruthyAttr(val)) {
        uses = true;
        break;
      }
    }
  }
  result.resAttr = uses;
  return result;
}

// doc types

/**
 * Parse a doctype string directly.
 * No filesystem dependency — safe for browser/bundled environments.
 */
export function loadDocTypesFromString(content: string, ext: string): DocTypeData {
  return parseDocTypeString(content, ext);
}

function parseDocTypeString(content: string, ext: string): DocTypeData {
  if (ext === '.toml') {
    const data: any = toml.parse(content);
    if (data !== undefined && data !== null) {
      return finalizeDocTypeData(data as Record<string, unknown>);
    }
  }
  if (ext === '.yaml' || ext === '.yml') {
    const data: any = yaml.load(content);
    if (data !== undefined && data !== null) {
      return finalizeDocTypeData(data as Record<string, unknown>);
    }
  }
  return finalizeDocTypeData({});
}

// rel types

/**
 * Parse a attrtype string directly.
 * No filesystem dependency — safe for browser/bundled environments.
 */
export function loadAttrTypesFromString(content: string, ext: string): AttrTypeData {
  return parseAttrTypeString(content, ext);
}

function parseAttrTypeString(content: string, ext: string): AttrTypeData {
  if (ext === '.toml') {
    const data: any = toml.parse(content);
    if (data !== undefined && data !== null) { return data as AttrTypeData; }
  }
  if (ext === '.yaml' || ext === '.yml') {
    const data: any = yaml.load(content);
    if (data !== undefined && data !== null) { return data as AttrTypeData; }
  }
  return {};
}
