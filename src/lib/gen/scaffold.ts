/**
 * Note scaffolding: a new note's filename, attr block, and body from a doctype's DocOpts
 * (+ optional template).
 */

import * as caml from '@wikibonsai/caml';
import type * as trug from '@wikibonsai/trug-config';

import { yamlScalar } from '../attr/yaml';
import { addAffixes } from '../ontology/affix';
import { fillPlaceholderData } from './placeholder';
import type { DocOpts, PlaceholderData } from '../types';


export interface ScaffoldResult {
  filename: string;              // base name with prefix/suffix applied + placeholders filled
  attrs: Record<string, AttrValue>; // resolved attr keys (schema + template + given), auto fields stamped
  body: string;                  // template body with any leading attr block STRIPPED
  content: string;               // CAML attr block + body
}

/** one resolved attr value: a repeated given key becomes a list */
export type AttrValue = string | string[];

/** trug `[attr.caml]` attr-line shape (space / prefix) */
export interface CamlFormat {
  format: 'pretty' | 'pad' | 'none';
  prefix: boolean;
}

export interface ScaffoldOpts {
  /** `id` ALWAYS in the block, BLANK unless placeholder.id, placed after `title`
   *  when present. The write layer stamps the durable id in place. */
  ensureId?: boolean;
  /** attr-block syntax: `caml` (default) → a `: key :: value` attrbox; `yaml` →
   *  a leading `---` frontmatter block. */
  engine?: trug.AttrEngine;
  /** serialize the CAML attr block through @wikibonsai/caml's dump (the canonical
   *  CAML serializer) in the vault's style; absent = the simple unaligned
   *  hand-format. Ignored under `engine: 'yaml'`. */
  camlFormat?: CamlFormat;
  /** caller attrs, merged last in input order: a given value wins, new keys append,
   *  a repeated key becomes a list. `id` is stamped at write time, so it throws. */
  attrs?: [string, string][];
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

/** a leading single-line caml attr line (`: key :: value`), composed from
 *  @wikibonsai/caml's canonical pieces (KEY_PRFX / KEY charset / COL, incl. the
 *  escaped-`\::` guard). The VALUE stays permissive (`.*`) rather than
 *  caml's VAL_LINE: wiki-valued attr lines (`: related :: [[x]]`) are still
 *  metadata here; caml's own LINE.KEY excludes bracketed values because
 *  those belong to wikirefs. */
const RGX_ATTR_LINE: RegExp = new RegExp(
  '^' + caml.RGX.MARKER.KEY_PRFX.source + '?'
      + caml.RGX.CAP_GRP.KEY.source
      + caml.RGX.MARKER.COL.source
      + '(.*)$',
);

/** Split a template's LEADING attr block (caml single-line attrs + surrounding
 *  blank lines) from its body. Attr lines past the first body line are body. */
export function splitTemplateAttrs(templateBody: string): {
  attrs: [string, string][],
  body: string,
} {
  const lines: string[] = templateBody.split('\n');
  const attrs: [string, string][] = [];
  let i: number = 0;
  for (; i < lines.length; i++) {
    const line: string = lines[i];
    if (line.trim() === '') { continue; }             // blanks inside/after the block
    const m: RegExpMatchArray | null = line.match(RGX_ATTR_LINE);
    if (!m) { break; }                                // first body line; stop
    attrs.push([m[1].trim(), (m[2] ?? '').trimEnd()]);   // caml KEY captures trailing spaces
  }
  // body starts at the first non-attr line; leading blanks between block and body drop
  return { attrs, body: lines.slice(i).join('\n') };
}

/**
 * Generate a new note's skeleton from a doctype's `DocOpts`; writes no file.
 * No inheritance is consulted here; pass the effective (inherited) list in
 * `docOpts.attrs` (see `actualAttrs`).
 *
 * @param docOpts     - the resolved doctype's config
 * @param name        - the new note's base name (caller-normalized)
 * @param placeholder - `{ id, date }` used to fill filename placeholders + the `id` attr
 * @param templateBody - optional template string; a leading attr block resolves as above
 * @param title       - optional `title` attr value (verbatim); omitted, `name` un-slugified
 */
export function scaffold(
  docOpts: DocOpts,
  name: string,
  placeholder: PlaceholderData = {},
  templateBody?: string,
  title?: string,
  scaffoldOpts?: ScaffoldOpts,
): ScaffoldResult {
  const filename: string = fillPlaceholderData(
    addAffixes(name, docOpts.prefix, docOpts.suffix),
    placeholder,
  );
  const keys: string[] = docOpts.attrs === undefined
                       ? []
                       : (Array.isArray(docOpts.attrs) ? docOpts.attrs : [docOpts.attrs]);
  const attrs: Record<string, AttrValue> = {};
  for (const key of keys) {
    if (key === 'title') {
      attrs[key] = title ?? unslugify(name);
    } else if (key === 'id') {
      attrs[key] = placeholder.id ?? '';
    } else {
      // everything else blank (discoverable)
      attrs[key] = '';
    }
  }
  // id-presence policy: id in the block regardless of schema, after title
  if (scaffoldOpts?.ensureId && !('id' in attrs)) {
    const entries: [string, AttrValue][] = Object.entries(attrs);
    const at: number = entries.length > 0 && entries[0][0] === 'title' ? 1 : 0;
    entries.splice(at, 0, ['id', placeholder.id ?? '']);
    for (const key of Object.keys(attrs)) { delete attrs[key]; }
    for (const [key, value] of entries) { attrs[key] = value; }
  }
  // template-attr resolution: leading attr block → merge, strip from body
  const split: { attrs: [string, string][], body: string } = splitTemplateAttrs(templateBody ?? '');
  for (const [key, value] of split.attrs) {
    if (key === 'id') { continue; }                   // scaffold-owned
    if (!(key in attrs)) {
      attrs[key] = value; // template-only key appends
    } else if (value !== '') {
      attrs[key] = value; // explicit value wins
    }
  }
  // caller attrs: the first occurrence of a key sets it, each repeat extends a list
  const given: Set<string> = new Set<string>();
  for (const [key, value] of scaffoldOpts?.attrs ?? []) {
    if (key === 'id') { throw new Error('scaffold: "id" is stamped at write time and can\'t be given'); }
    if (!given.has(key)) {
      given.add(key);
      attrs[key] = value;
    } else {
      const prev: AttrValue = attrs[key];
      attrs[key] = Array.isArray(prev) ? [...prev, value] : [prev, value];
    }
  }
  const body: string = split.body;
  // content: the attr block, a blank line, then the body
  const attrBlock: string = dumpAttrs(attrs, {
    engine: scaffoldOpts?.engine,
    camlFormat: scaffoldOpts?.camlFormat,
  });
  const content: string = attrBlock ? (attrBlock + '\n\n' + body) : body;
  return { filename, attrs, body, content };
}

/** turn a slugified base name back into a human title (hyphens → spaces). */
function unslugify(name: string): string {
  return name.replace(/-/g, ' ');
}
