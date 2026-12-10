/** yaml-frontmatter attr primitives: regex over the frontmatter block ONLY */

import * as twine from '@wikibonsai/twine-utils';


/**
 * quote a value that would be ambiguous as a bare YAML scalar (the one quoting rule for
 * every frontmatter write: setVal and the scaffold's yaml block)
 */
export function yamlScalar(value: string): string {
  const ambiguous: boolean =
    value === ''
    || /^[\s>|@`"'!%&*?:,\-[\]{}#]/.test(value)   // leading indicator / whitespace
    || /\s$/.test(value)                           // trailing whitespace
    || /[\r\n]/.test(value)                        // line break
    || /: /.test(value) || /:$/.test(value)        // colon-space or trailing colon
    || / #/.test(value)                            // space-hash (inline comment)
    || /^(?:true|false|null|yes|no|on|off|~)$/i.test(value); // yaml keywords
  return ambiguous ? JSON.stringify(value) : value;
}

/**
 * strip a leading YAML frontmatter block (a closed block as twine's getFrontmatter reads it),
 * returning the body with leading line breaks (LF or CRLF) trimmed; unchanged when there's no
 * closed block; CAML (unfenced) survives
 */
export function stripFrontmatter(content: string): string {
  const fm: twine.FrontmatterMatch = twine.getFrontmatter(content);
  return (fm.fence === 'closed') ? content.slice(fm.end).replace(/^(?:\r?\n)+/, '') : content;
}

/**
 * the yaml a closed frontmatter block holds, as a parser reads it: the block's lines without the
 * line break that ends the last one, so a parse error names the line inside the block where it
 * fails (js-yaml counts a final line break as one more line)
 */
export function frontmatterYaml(fm: twine.FrontmatterMatch): string {
  return fm.text.replace(/\r?\n$/, '');
}

/**
 * a top level frontmatter `key:` line (single `:`; the `(?!:)` guard excludes caml's `::`),
 * capturing the rest of the line as the value; a CRLF line's `\r` stays outside the match, and an
 * indented `key:` belongs to a nested map, so it never matches
 */
function yamlKeyLineRegex(key: string): RegExp {
  return new RegExp(`^(${twine.escapeRegex(key)}[^\\S\\n]*:)(?!:)([^\\r\\n]*)$`, 'm');
}

/**
 * the offset where a top level key's value ends, from the end of its key line: past each line
 * below it that is indented or a `- ` item (a block scalar, list or map), and the blank lines
 * among them
 */
function valueEnd(frontmatter: string, lineEnd: number): number {
  const nextLine: RegExp = /\r?\n([^\r\n]*)/y;
  nextLine.lastIndex = lineEnd;
  let end: number = lineEnd;
  let line: RegExpExecArray | null = nextLine.exec(frontmatter);
  while (line !== null) {
    // a blank line is the value's only when more of the value follows it
    if (line[1].trim() !== '') {
      // the next key, or the closing fence, ends the value
      if (!/^(?:[ \t]|-(?:[ \t]|$))/.test(line[1])) { break; }
      end = nextLine.lastIndex;
    }
    line = nextLine.exec(frontmatter);
  }
  return end;
}

/**
 * read a frontmatter key's value; '' for a declared-but-blank `key:`;
 * undefined when absent or no frontmatter; double-quoted scalars unquote
 */
export function yamlGetVal(content: string, key: string): string | undefined {
  const fm: twine.FrontmatterMatch = twine.getFrontmatter(content);
  if (fm.fence !== 'closed') { return undefined; }
  const match: RegExpMatchArray | null = fm.text.match(yamlKeyLineRegex(key));
  if (match === null) { return undefined; }
  const raw: string = match[2].trim();
  if (raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"')) {
    try {
      return JSON.parse(raw) as string;
    } catch {
      // not valid JSON-string quoting (e.g. `"a" b"`); treat as a literal scalar
      return raw;
    }
  }
  return raw;
}

/**
 * set a DECLARED top level frontmatter key's whole value, the lines it runs on below its key line
 * included (only a blank one under `ifEmpty`), NEVER injecting a new `key:` line; null when
 * absent, no frontmatter, or (under `ifEmpty`) already filled
 */
export function yamlSetVal(
  key: string,
  value: string,
  content: string,
  opts?: { ifEmpty?: boolean },
): string | null {
  const fm: twine.FrontmatterMatch = twine.getFrontmatter(content);
  if (fm.fence !== 'closed') { return null; }
  const keyLine: RegExpExecArray | null = yamlKeyLineRegex(key).exec(fm.text);
  if (keyLine === null) { return null; }
  const lineEnd: number = keyLine.index + keyLine[0].length;
  const end: number = valueEnd(fm.text, lineEnd);
  // a blank value is ONLY whitespace after `key:`, with no lines below it; under `ifEmpty` a
  // non-blank value must be preserved → null
  const blank: boolean = (keyLine[2].trim() === '') && (end === lineEnd);
  if (opts?.ifEmpty && !blank) { return null; }
  // concatenation writes the value literally (`$&` and friends are not expanded)
  return content.slice(0, fm.start)
       + fm.text.slice(0, keyLine.index) + `${keyLine[1]} ${yamlScalar(value)}` + fm.text.slice(end)
       + content.slice(fm.start + fm.text.length);
}

/**
 * rename a top level frontmatter key token, value kept, a nested key of the same name left
 * alone; content unchanged when absent or no frontmatter
 */
export function yamlRenameKey(oldKey: string, newKey: string, content: string): string {
  const fm: twine.FrontmatterMatch = twine.getFrontmatter(content);
  if (fm.fence !== 'closed') { return content; }
  const re: RegExp = new RegExp(`^${twine.escapeRegex(oldKey)}([^\\S\\n]*:)(?!:)`, 'gm');
  // a function replacer writes the key literally (`$&` and friends are not expanded)
  const writeKey = (_m: string, colon: string): string => newKey + colon;
  const updated: string = fm.text.replace(re, writeKey);
  if (updated === fm.text) { return content; }
  return content.slice(0, fm.start) + updated + content.slice(fm.start + fm.text.length);
}
