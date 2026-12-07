/** dumpAttrs(): serialize an ordered attr map as the attr block a doc opens with */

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

/** how dumpAttrs writes the attr block */
export interface DumpAttrsOpts {
  /** `caml` (default) writes a `: key :: value` attrbox; `yaml` a leading `---` frontmatter */
  engine?: trug.AttrEngine;
  /**
   * the vault's CAML style, written through @wikibonsai/caml's dump; absent writes the simple
   * unaligned hand-format; ignored under `engine: 'yaml'`
   */
  camlFormat?: CamlFormat;
}

/**
 * an ordered attr map as a `---` YAML frontmatter block: a blank value writes a bare `key:`, and
 * yamlScalar quotes an ambiguous one (the rule setVal writes with) so the block round-trips
 */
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

/**
 * serialize an ordered attr map as the attr block a new note opens with, minus its final newline:
 * a `---` frontmatter block under `yaml`, else a CAML attrbox; no attrs gives ''
 */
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
