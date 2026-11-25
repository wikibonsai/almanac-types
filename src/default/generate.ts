/**
 * Pre-compile step: embed default/t.doc.toml + t.attr.toml ONCE, at build time,
 * into defaults.ts as plain string constants (the parsed DEFAULT_* forms derive
 * from those strings through the live loaders, so parse logic stays
 * single-sourced). Runtime code never touches the filesystem for defaults. Run via
 * `yarn gen:defaults`; `yarn verify:defaults` regenerates and fails on drift.
 */

import fs from 'fs';
import path from 'path';

/** Escape raw file text for embedding in a TS template literal. */
function templateLiteral(text: string): string {
  const escaped: string = text.replace(/\\/g, '\\\\')
                              .replace(/`/g, '\\`')
                              .replace(/\$\{/g, '\\${');
  return '`' + escaped + '`';
}

function main(): void {
  const docToml: string = fs.readFileSync(path.join(__dirname, 't.doc.toml'), 'utf8');
  const attrToml: string = fs.readFileSync(path.join(__dirname, 't.attr.toml'), 'utf8');
  const outPath: string = path.join(__dirname, 'defaults.ts');

  const out: string = [
    '/**',
    ' * GENERATED from default/t.doc.toml + t.attr.toml by generate.ts; do not edit.',
    ' * Regen: `yarn gen:defaults` (drift gate: `yarn verify:defaults`).',
    ' */',
    '',
    'import toml from \'@iarna/toml\';',
    '',
    'import type { DocTypeData, AttrTypeData } from \'../lib/types\';',
    'import { loadDocTypesFromString } from \'../lib/schema/load\';',
    '',
    '/* eslint-disable @stylistic/max-len -- embedded manifests, aligned comment columns */',
    '',
    '/** Raw text of the default doctype manifest (t.doc.toml), embedded at build time. */',
    `export const DEFAULT_DOC_TOML: string = ${templateLiteral(docToml)};`,
    '',
    '/** Raw text of the default attrtype manifest (t.attr.toml), embedded at build time. */',
    `export const DEFAULT_ATTR_TOML: string = ${templateLiteral(attrToml)};`,
    '',
    '/* eslint-enable @stylistic/max-len */',
    '',
    '/** The default doctype manifest, parsed through the live loader. */',
    'export const DEFAULT_DOCTYPES: DocTypeData = loadDocTypesFromString(DEFAULT_DOC_TOML, \'.toml\');',
    '',
    '/** The default attrtype manifest, parsed. */',
    'export const DEFAULT_ATTRTYPES: AttrTypeData = toml.parse(DEFAULT_ATTR_TOML) as unknown as AttrTypeData;',
    '',
  ].join('\n');

  fs.writeFileSync(outPath, out);
  console.log(`generated ${path.relative(process.cwd(), outPath)} from t.doc.toml + t.attr.toml`);
}

main();
