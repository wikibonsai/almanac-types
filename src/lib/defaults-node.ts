import fs from 'fs';
import path from 'path';
import toml from '@iarna/toml';

import type { DocTypeData, RelTypeData } from './types';
import { loadDocTypesFromString } from './load';

// Default type manifests — SINGLE source of truth = the .toml files in src/default/,
// fs-read here (node-only). No inlined copy, so nothing can drift. (Kept out of the
// browser entry — nothing bundled consumes DEFAULT_*; browser code parses vault content
// via loadDocTypesFromString / loadRelTypesFromString instead.)

function findDefaultFile(filename: string): string {
  const srcPath: string = path.join(__dirname, '..', 'default', filename);
  if (fs.existsSync(srcPath)) return srcPath;
  const distPath: string = path.join(__dirname, 'default', filename);
  if (fs.existsSync(distPath)) return distPath;
  return '';
}

function readDefault(filename: string): string {
  const p: string = findDefaultFile(filename);
  return p ? fs.readFileSync(p, 'utf8') : '';
}

export const DEFAULT_DOC_TOML: string = readDefault('t.doc.toml');
export const DEFAULT_REL_TOML: string = readDefault('t.rel.toml');

export const DEFAULT_DOCTYPES: DocTypeData = DEFAULT_DOC_TOML
  ? loadDocTypesFromString(DEFAULT_DOC_TOML, '.toml')
  : ({} as DocTypeData);

export const DEFAULT_RELTYPES: RelTypeData = DEFAULT_REL_TOML
  ? (toml.parse(DEFAULT_REL_TOML) as unknown as RelTypeData)
  : ({} as RelTypeData);
