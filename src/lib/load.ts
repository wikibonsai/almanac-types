import fs from 'fs';
import path from 'path';

import toml from '@iarna/toml';
import * as yaml from 'js-yaml';

import type { DocTypeData, RelTypeData } from './types';

const DEFAULT_DOCTYPE_PATH: string = './t.doc.toml';
const DEFAULT_RELTYPE_PATH: string = './t.rel.toml';


/** Top-level manifest keys that are not doctype option trees. */
const TOP_RESERVED: Set<string> = new Set(['type_tree']);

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

function setUsesAttrResolution(data: DocTypeData): DocTypeData {
  let uses: boolean = false;
  for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
    if (TOP_RESERVED.has(key)) {
      continue;
    }
    if (subtreeHasTruthyAttr(val)) {
      uses = true;
      break;
    }
  }
  data.resAttr = uses;
  return data;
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
    return setUsesAttrResolution({} as DocTypeData);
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
      return setUsesAttrResolution(data as DocTypeData);
    }
  }
  if (ext === '.yaml' || ext === '.yml') {
    const data: any = yaml.load(content);
    if (data !== undefined && data !== null) {
      return setUsesAttrResolution(data as DocTypeData);
    }
  }
  return setUsesAttrResolution({} as DocTypeData);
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
