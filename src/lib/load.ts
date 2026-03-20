import fs from 'fs';
import path from 'path';

import toml from '@iarna/toml';
import * as yaml from 'js-yaml';

import type { DocTypeData, RelTypeData } from './types';
import { DEFAULT_DOCTYPE_PATH, DEFAULT_RELTYPE_PATH } from './defaults';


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
    return {};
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
    if (data !== undefined && data !== null) { return data as DocTypeData; }
  }
  if (ext === '.yaml' || ext === '.yml') {
    const data: any = yaml.load(content);
    if (data !== undefined && data !== null) { return data as DocTypeData; }
  }
  return {};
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
