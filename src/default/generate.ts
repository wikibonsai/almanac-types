/**
 * pre-compile step: embed default/t.doc.toml + t.attr.toml ONCE, at build time, into
 * defaults.ts as plain string constants, so runtime code never touches the filesystem for
 * defaults; run via `yarn gen:defaults`; `yarn verify:defaults` regenerates and fails on drift
 */

import fs from 'fs';
import path from 'path';

/** one line of file text as a quoted literal; double quotes only when they avoid an escape */
function quotePiece(piece: string): string {
  const quote: string = piece.includes('\'') && !piece.includes('"') ? '"' : '\'';
  const escaped: string = piece.replaceAll('\\', '\\\\')
                               .replaceAll(quote, '\\' + quote)
                               .replaceAll('\n', '\\n');
  return quote + escaped + quote;
}

/** file text as per-line concatenation, one piece per line break (a blank line is a piece) */
function concatLiteral(text: string): string {
  return text.split(/(?<=\n)/)
             .map(quotePiece)
             .join('\n+ ');
}

function main(): void {
  const docToml: string = fs.readFileSync(path.join(__dirname, 't.doc.toml'), 'utf8');
  const attrToml: string = fs.readFileSync(path.join(__dirname, 't.attr.toml'), 'utf8');
  const outPath: string = path.join(__dirname, 'defaults.ts');

  const out: string = [
    '/**',
    ' * GENERATED from default/t.doc.toml + t.attr.toml by generate.ts; do not edit',
    ' * regen: `yarn gen:defaults` (drift gate: `yarn verify:defaults`)',
    ' */',
    '',
    'import toml from \'@iarna/toml\';',
    '',
    'import type { DocTypeData, AttrTypeData } from \'../lib/types\';',
    'import { loadDocTypesFromString } from \'../lib/schema/load\';',
    '',
    '/* eslint-disable @stylistic/max-len -- embedded manifests, aligned comment columns */',
    '',
    '/** raw text of the default doctype manifest (t.doc.toml), embedded at build time */',
    'export const DEFAULT_DOC_TOML: string =',
    `  ${concatLiteral(docToml)};`,
    '',
    '/** raw text of the default attrtype manifest (t.attr.toml), embedded at build time */',
    'export const DEFAULT_ATTR_TOML: string =',
    `  ${concatLiteral(attrToml)};`,
    '',
    '/* eslint-enable @stylistic/max-len */',
    '',
    '/** the default doctype manifest, parsed through the live loader */',
    'export const DEFAULT_DOCTYPES: DocTypeData = loadDocTypesFromString(\'.toml\', DEFAULT_DOC_TOML);',
    '',
    '/** the default attrtype manifest, parsed */',
    'export const DEFAULT_ATTRTYPES: AttrTypeData =',
    '  toml.parse(DEFAULT_ATTR_TOML) as unknown as AttrTypeData;',
    '',
  ].join('\n');

  fs.writeFileSync(outPath, out);
  console.log(`generated ${path.relative(process.cwd(), outPath)} from t.doc.toml + t.attr.toml`);
}

main();
