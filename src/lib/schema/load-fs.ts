import fs from 'fs';
import path from 'path';

import type { DocTypeData, AttrTypeData } from '../types';
import { DEFAULT_DOCTYPE_PATH, DEFAULT_ATTRTYPE_PATH } from '../const';
import { loadDocTypesFromString, loadAttrTypesFromString } from './load';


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
 * Load attrtypes from a file path (TOML or YAML).
 * Requires Node.js fs — use loadAttrTypesFromString() in browser contexts.
 */
export function loadAttrTypes(uri?: string): AttrTypeData {
  const useUri: string = uri || DEFAULT_ATTRTYPE_PATH;
  let content: string;
  try {
    content = fs.readFileSync(useUri, 'utf8');
  } catch (e: any) {
    return {};
  }
  return loadAttrTypesFromString(content, path.extname(useUri));
}
