import fs from 'fs';
import path from 'path';
import toml from '@iarna/toml';

import type { DocTypeData, RelTypeData } from './types';
import { loadDocTypesFromString } from './load';

export const DEFAULT_DOCTYPE_PATH: string = './t.doc.toml';
export const DEFAULT_RELTYPE_PATH: string = './t.rel.toml';

// Doc kind/status defaults (default/template/media/zombie, orphan/isolate)
// live in trug's [doc] config section, not here. almanac owns the doctype
// manifest (t.doc.toml) which defines type properties like path, prefix,
// attrs, etc. — not the kind/status categories themselves.

function findDefaultFile(filename: string): string {
  // source: __dirname = src/lib/ → ../default/filename
  const srcPath: string = path.join(__dirname, '..', 'default', filename);
  if (fs.existsSync(srcPath)) return srcPath;
  // dist: __dirname = dist/ → default/filename (copied during build)
  const distPath: string = path.join(__dirname, 'default', filename);
  if (fs.existsSync(distPath)) return distPath;
  return '';
}

const docTomlPath: string = findDefaultFile('t.doc.toml');
export const DEFAULT_DOCTYPES: DocTypeData = docTomlPath
  ? loadDocTypesFromString(fs.readFileSync(docTomlPath, 'utf8'), '.toml')
  : { resAttr: false } as DocTypeData;

const relTomlPath: string = findDefaultFile('t.rel.toml');
export const DEFAULT_RELTYPES: RelTypeData = relTomlPath
  ? toml.parse(fs.readFileSync(relTomlPath, 'utf8')) as unknown as RelTypeData
  : { types: [] };
