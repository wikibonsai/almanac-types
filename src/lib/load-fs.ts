import fs from 'fs';
import path from 'path';

import type { DocTypeData, RelTypeData } from './types';
import { DEFAULT_DOCTYPE_PATH, DEFAULT_RELTYPE_PATH } from './const';
import { loadDocTypesFromString, loadRelTypesFromString } from './load';


/**
 * Load doctypes from a file path (TOML or YAML).
 * Requires Node.js fs — use loadDocTypesFromString() in browser contexts.
 */
export function loadDocTypes(uri?: string): DocTypeData {
  const useUri: string = uri || DEFAULT_DOCTYPE_PATH;
  let content: string;
  try {
    content = fs.readFileSync(useUri, 'utf8');
  } catch (e: any) {
    return { resAttr: false };
  }
  return loadDocTypesFromString(content, path.extname(useUri));
}

/**
 * Load reltypes from a file path (TOML or YAML).
 * Requires Node.js fs — use loadRelTypesFromString() in browser contexts.
 */
export function loadRelTypes(uri?: string): RelTypeData {
  const useUri: string = uri || DEFAULT_RELTYPE_PATH;
  let content: string;
  try {
    content = fs.readFileSync(useUri, 'utf8');
  } catch (e: any) {
    return {};
  }
  return loadRelTypesFromString(content, path.extname(useUri));
}
