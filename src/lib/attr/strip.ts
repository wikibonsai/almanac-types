/** Attr-block stripping: remove CAML attr lines + YAML frontmatter to get the body/outline.
 *  Relocated from thresh-scan util/tree.ts (D4): the attr-strip half is attr-domain; the
 *  index-detection half stays a consumer (synthesis-core assembler) concern. */

// a leading `---` fence block; stripped along with attr lines so tree edits
// never see (or clobber) metadata, including wikilinks INSIDE frontmatter,
// which must never be mistaken for tree nodes.
const FRONTMATTER_RE: RegExp = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

/** Strip CAML attrs AND YAML frontmatter from content, returning just the tree/body portion. */
export function stripAttrs(content: string): string {
  const rest: string = content.replace(FRONTMATTER_RE, '');
  return rest.split('\n').filter((line: string) => !line.match(/^:?\s*\w+\s*::/)).join('\n').replace(/^\n+/, '');
}

/** LINE-PRESERVING attr removal: blank frontmatter/attr lines instead of
 *  deleting them. indexClosure feeds semtree.update(), whose lint/error
 *  messages report LINE NUMBERS: deleting lines (stripAttrs) made every
 *  reported number wrong by the deleted count. Blanking also still hides
 *  attr wikirefs from the closure's link-following. */
export function blankAttrs(content: string): string {
  const fmBlanked: string = content.replace(FRONTMATTER_RE,
    (m: string) => m.split('\n').map(() => '').join('\n'));
  return fmBlanked
    .split('\n')
    .map((line: string) => line.match(/^:?\s*\w+\s*::/) ? '' : line)
    .join('\n');
}

/**
 * Split raw index-file content into the preserved metadata `prefix`
 * (frontmatter + attr lines + surrounding blank lines) and the outline `body`
 * that tree operations may rewrite. `prefix + body === raw` always holds.
 *
 * Guards the empty-body case: a file that is ONLY metadata (e.g. a freshly
 * created `: title :: x index\n\n`) is ALL prefix; `indexOf('')` would
 * otherwise claim the body starts at 0 and the first child-add would clobber
 * the title.
 */
export function splitTreeContent(raw: string): { prefix: string; body: string } {
  const body: string = stripAttrs(raw);
  if (body === '') return { prefix: raw, body: '' };
  return { prefix: raw.substring(0, raw.indexOf(body)), body };
}
