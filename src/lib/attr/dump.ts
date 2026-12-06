/** dumpAttrs(): serialize an ordered attr map as the attr block a doc opens with. */

import * as caml from '@wikibonsai/caml';
import type * as trug from '@wikibonsai/trug-config';

import { yamlScalar } from './yaml';


/** one resolved attr value: a repeated given key becomes a list */
export type AttrValue = string | string[];

/** trug `[attr.caml]` attr-line shape (space / prefix) */
export interface CamlFormat {
  format: 'pretty' | 'pad' | 'none';
  prefix: boolean;
}

export interface DumpAttrsOpts {
  /** attr-block syntax: `caml` (default) → a `: key :: value` attrbox; `yaml` →
   *  a leading `---` frontmatter block. */
  engine?: trug.AttrEngine;
  /** serialize the CAML attr block through @wikibonsai/caml's dump (the canonical
   *  CAML serializer) in the vault's style; absent = the simple unaligned
   *  hand-format. Ignored under `engine: 'yaml'`. */
  camlFormat?: CamlFormat;
}

/** Serialize an ordered attr map as a `---` YAML frontmatter block. Blank values emit a bare
 *  `key:`; a value that is ambiguous as a bare scalar is double-quoted by yamlScalar (the same
 *  rule setVal writes with) so the frontmatter round-trips. */
function dumpYamlFrontmatter(attrs: Record<string, AttrValue>): string {
  const lines: string[] = Object.entries(attrs).map(([key, value]: [string, AttrValue]): string => {
    if (Array.isArray(value)) {
      const items: string[] = value.map((v: string): string => `  - ${yamlScalar(v)}`);
      return [`${key}:`, ...items].join('\n');
    }
    if (value === '') return `${key}:`;
    return `${key}: ${yamlScalar(value)}`;
  });
  return '---\n' + lines.join('\n') + '\n' + '---';
}

/** Serialize an ordered attr map as the attr block a new note opens with, without its final
 *  newline. YAML → a `---` frontmatter block; CAML → an attrbox (via @wikibonsai/caml's dump
 *  in the vault's style, or the simple hand-format). Blank values dump with a trailing space
 *  → trim line ends. No attrs → the empty string. */
export function dumpAttrs(attrs: Record<string, AttrValue>, opts?: DumpAttrsOpts): string {
  if (Object.keys(attrs).length === 0) { return ''; }
  if (opts?.engine === 'yaml') {
    return dumpYamlFrontmatter(attrs);
  }
  if (opts?.camlFormat) {
    return caml.dump(attrs, {
      format: opts.camlFormat.format,
      prefix: opts.camlFormat.prefix,
    })
      .split('\n')
      .map((line: string): string => line.trimEnd())
      .join('\n')
      .replace(/\n+$/, '');
  }
  return Object.entries(attrs)
               .map(([key, value]: [string, AttrValue]): string => {
                 const text: string = Array.isArray(value) ? value.join(', ') : value;
                 return (': ' + key + ' :: ' + text).trimEnd();
               })
               .join('\n');
}
