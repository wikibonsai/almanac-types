/** Attr-block stripping: the body below a doc's opening attr block. */

import { splitAttrs } from './split';


/** Strip the leading attr block (YAML frontmatter, CAML attrs, and the blank lines that open
 *  the file), exposing the tree/body portion. An attr further down is body, so it stays; the
 *  cut is splitAttrs'. */
export function strip(content: string): string {
  return splitAttrs(content).body;
}
