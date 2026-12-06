/** The attr block that opens a doc: YAML frontmatter, then a CAML attr block. */

import * as caml from '@wikibonsai/caml';

import { splitFrontmatter } from './yaml';


// caml's whole-attr patterns, sticky so each matches only at the offset it is given;
// a block scalar goes first, since RGX.CAML reads its header line alone as a single value
const CAML_ATTR_AT: RegExp[] = [
  new RegExp(caml.RGX.MLINE.SINGLE.source, 'imy'),
  new RegExp(caml.RGX.CAML.source, 'imy'),
];

/** the length of the whole caml attr that starts at `at`, a list attr's items and a block
 *  scalar's lines included; 0 when no attr starts there */
function camlAttrLength(raw: string, at: number): number {
  for (const pattern of CAML_ATTR_AT) {
    pattern.lastIndex = at;
    const match: RegExpExecArray | null = pattern.exec(raw);
    if (match !== null) { return match[0].length; }
  }
  return 0;
}

/** the offset just past the line that holds `at` (its line break included) */
function nextLineStart(raw: string, at: number): number {
  const lineBreak: number = raw.indexOf('\n', at);
  return (lineBreak === -1) ? raw.length : lineBreak + 1;
}

/**
 * Split raw content into the attr `prefix` (the frontmatter, the CAML attr block with each
 * list attr's items, and the blank lines among and after them) and the `body` below it.
 * `prefix + body === raw` always holds. An attr further down is body. An attrs-only doc is
 * all prefix, so an outline edit cannot clobber its title.
 */
export function splitAttrs(raw: string): { prefix: string; body: string } {
  let end: number = splitFrontmatter(raw)?.frontmatter.length ?? 0;
  while (end < raw.length) {
    const lineEnd: number = nextLineStart(raw, end);
    if (raw.substring(end, lineEnd).trim() === '') {
      end = lineEnd;
      continue;
    }
    const attrLength: number = camlAttrLength(raw, end);
    // the first line that opens no caml attr starts the body
    if (attrLength === 0) { break; }
    end += attrLength;
    // a single-line attr's match stops short of its line break
    if (raw[end - 1] !== '\n') { end = nextLineStart(raw, end); }
  }
  return { prefix: raw.substring(0, end), body: raw.substring(end) };
}

/** Line-preserving attr removal: the lines splitAttrs puts in the prefix go blank in place, so
 *  a line-numbered lint (semtree.update) stays accurate; also hides attr wikirefs from the
 *  index closure's link following. */
export function blankAttrs(content: string): string {
  const { prefix, body }: { prefix: string; body: string } = splitAttrs(content);
  return prefix.replace(/[^\r\n]/g, '') + body;
}
