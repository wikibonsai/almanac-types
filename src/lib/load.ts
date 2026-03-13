import fs from 'fs';
import path from 'path';

import toml from '@iarna/toml';
import * as yaml from 'js-yaml';

import type { DocTypeData } from './types';
import { DEFAULT_DOCTYPE_PATH } from './defaults';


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
