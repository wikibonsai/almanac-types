/** Default type manifests, fs-read from src/default/*.toml (node-only; the single source, nothing inlined to drift). */

import fs from 'fs';
import path from 'path';
import toml from '@iarna/toml';

import type { DocTypeData, AttrTypeData } from '../types';
import { loadDocTypesFromString } from './load';

// Kept out of the browser entry: nothing bundled consumes DEFAULT_*; browser code
// parses vault content via loadDocTypesFromString / loadAttrTypesFromString instead.

function findDefaultFile(filename: string): string {
  const srcPath: string = path.join(__dirname, '..', '..', 'default', filename);
  if (fs.existsSync(srcPath)) return srcPath;
  const distPath: string = path.join(__dirname, 'default', filename);
  if (fs.existsSync(distPath)) return distPath;
  return '';
}

function readDefault(filename: string): string {
  const p: string = findDefaultFile(filename);
  return p ? fs.readFileSync(p, 'utf8') : '';
}

/** raw text of the default doctype manifest (t.doc.toml; '' when unreadable). */
export const DEFAULT_DOC_TOML: string = readDefault('t.doc.toml');
/** raw text of the default attrtype manifest (t.attr.toml; '' when unreadable). */
export const DEFAULT_ATTR_TOML: string = readDefault('t.attr.toml');

/** the default doctype manifest, parsed. */
export const DEFAULT_DOCTYPES: DocTypeData = DEFAULT_DOC_TOML
  ? loadDocTypesFromString(DEFAULT_DOC_TOML, '.toml')
  : ({} as DocTypeData);

/** the default attrtype manifest, parsed. */
export const DEFAULT_ATTRTYPES: AttrTypeData = DEFAULT_ATTR_TOML
  ? (toml.parse(DEFAULT_ATTR_TOML) as unknown as AttrTypeData)
  : ({} as AttrTypeData);
