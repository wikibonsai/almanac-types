import fs from 'fs';
import path from 'path';

import toml from '@iarna/toml';
import * as yaml from 'js-yaml';

import type { DocOpts, DocOptsIndex, DocTypeData, RelTypeData } from './types';
import { DEFAULT_DOCTYPE_PATH, DEFAULT_RELTYPE_PATH, TOP_RESERVED } from './const';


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
  // set resAttr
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
 * Load doctypes from a file path (TOML or YAML).
 */
export function loadDocTypes(uri?: string): DocTypeData {
  const useUri: string = uri || DEFAULT_DOCTYPE_PATH;
  let content: string;
  try {
    content = fs.readFileSync(useUri, 'utf8');
  } catch (e: any) {
    return finalizeDocTypeData({});
  }
  return parseDocTypeString(content, path.extname(useUri));
}

/**
 * Parse a doctype string directly.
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
 * Load reltypes from a file path (TOML or YAML).
 */
export function loadRelTypes(uri?: string): RelTypeData {
  const useUri: string = uri || DEFAULT_RELTYPE_PATH;
  let content: string;
  try {
    content = fs.readFileSync(useUri, 'utf8');
  } catch (e: any) {
    return {};
  }
  return parseRelTypeString(content, path.extname(useUri));
}

/**
 * Parse a reltype string directly.
 */
export function loadRelTypesFromString(content: string, ext: string): RelTypeData {
  return parseRelTypeString(content, ext);
}

function parseRelTypeString(content: string, ext: string): RelTypeData {
  if (ext === '.toml') {
    const data: any = toml.parse(content);
    if (data !== undefined && data !== null) { return data as RelTypeData; }
  }
  if (ext === '.yaml' || ext === '.yml') {
    const data: any = yaml.load(content);
    if (data !== undefined && data !== null) { return data as RelTypeData; }
  }
  return {};
}
