/** Attr-block stripping: remove CAML attr lines + YAML frontmatter. */

import { splitFrontmatter, stripFrontmatter } from './yaml';

// a CAML attr line: `: key :: value` (leading colon optional, pretty padding allowed).
const CAML_ATTR_LINE: RegExp = /^:?\s*\w+\s*::/;

// a leading `---` fence block; the raw regex is needed for the LINE-PRESERVING blank below
// (stripFrontmatter deletes the block; blankAttrs must keep the line count).
const FRONTMATTER_RE: RegExp = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

/** strip CAML attr lines. */
function stripCamlAttrs(content: string): string {
  return content.split('\n').filter((line: string) => !CAML_ATTR_LINE.test(line)).join('\n');
}

/** Strip the whole attr block, exposing the tree/body portion: compose the two per-engine
 *  strippers (YAML frontmatter, then CAML attr lines), then trim leading blank lines. */
export function strip(content: string): string {
  const stripCaml: string = stripCamlAttrs(content);
  const stripYaml: string = stripFrontmatter(stripCaml);
  const result: string = stripYaml.replace(/^\n+/, '');
  return result;
}

/** LINE-PRESERVING attr removal: blank frontmatter/attr lines instead of deleting them, so a
 *  line-numbered lint (semtree.update) stays accurate; also hides attr wikirefs from the
 *  index-closure's link-following. */
export function blankAttrs(content: string): string {
  const fmBlanked: string = content.replace(FRONTMATTER_RE,
    (m: string) => m.split('\n').map(() => '').join('\n'));
  return fmBlanked.split('\n')
                  .map((line: string) => CAML_ATTR_LINE.test(line) ? '' : line)
                  .join('\n');
}

/**
 * Split raw index-file content into the preserved metadata `prefix` (frontmatter + attr lines
 * + surrounding blank lines) and the outline `body` that tree operations may rewrite.
 * `prefix + body === raw` always holds. A metadata-only file is ALL prefix (empty-body guard,
 * so the first child-add can't clobber the title).
 */
export function splitMkdnContent(raw: string): { prefix: string; body: string } {
  let end: number = splitFrontmatter(raw)?.frontmatter.length ?? 0;
  const lines: string[] = raw.substring(end).split(/(?<=\n)/);
  for (const line of lines) {
    // an attr line past the first body line is body
    if (line.trim() !== '' && !CAML_ATTR_LINE.test(line)) break;
    end += line.length;
  }
  return { prefix: raw.substring(0, end), body: raw.substring(end) };
}
