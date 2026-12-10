/** the attr block that opens a doc: YAML frontmatter, then a CAML attr block */

import * as caml from '@wikibonsai/caml';
import * as twine from '@wikibonsai/twine-utils';


/**
 * caml's whole-attr patterns, sticky so each matches only at the offset it is given;
 * a block scalar goes first, since RGX.CAML reads its header line alone as a single value
 */
const CAML_ATTR_AT: RegExp[] = [
  new RegExp(caml.RGX.MLINE.SINGLE.source, 'imy'),
  new RegExp(caml.RGX.CAML.source, 'imy'),
];

/**
 * the length of the whole caml attr that starts at `at`, a list attr's items and a block
 * scalar's lines included; 0 when no attr starts there
 */
function camlAttrLength(raw: string, at: number): number {
  for (const pattern of CAML_ATTR_AT) {
    pattern.lastIndex = at;
    const match: RegExpExecArray | null = pattern.exec(raw);
    if (match !== null) { return match[0].length; }
  }
  return 0;
}

/** the offset just past the line that contains `at` (its line break included) */
function nextLineStart(raw: string, at: number): number {
  const lineBreak: number = raw.indexOf('\n', at);
  return (lineBreak === -1) ? raw.length : lineBreak + 1;
}

/**
 * split raw content into the opening attr `prefix` (frontmatter, CAML attrs, and the blank lines
 * among and after them) and the `body`; `prefix + body === raw`, and an attr further down is body
 *
 * an attrs-only doc is all prefix, so an outline edit cannot clobber its title
 */
export function splitAttrs(raw: string): { prefix: string; body: string } {
  // a closed frontmatter block opens the prefix; `end` is 0 when there is none
  let end: number = twine.getFrontmatter(raw).end;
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

/**
 * line-preserving attr removal: the lines splitAttrs puts in the prefix go blank in place, so
 * line numbers stay accurate and attr wikirefs drop out of link scans
 */
export function blankAttrs(content: string): string {
  const { prefix, body }: { prefix: string; body: string } = splitAttrs(content);
  return prefix.replace(/[^\r\n]/g, '') + body;
}
