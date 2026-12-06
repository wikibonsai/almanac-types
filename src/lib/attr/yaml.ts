/** Yaml-frontmatter attr primitives: regex over the frontmatter block ONLY. */

import * as twine from '@wikibonsai/twine-utils';


/** whether content opens with a CLOSED `---` yaml frontmatter block. */
export function hasYamlFrontmatter(content: string): boolean {
  return content.startsWith('---') && content.indexOf('\n---', 3) !== -1;
}

/** Quote a value that would be ambiguous as a bare YAML scalar (the one quoting rule for
 *  every frontmatter write: setVal and the scaffold's yaml block). */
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

/** split content into its frontmatter block and body; null when no closed block. */
export function splitFrontmatter(content: string): { frontmatter: string, body: string } | null {
  if (!content.startsWith('---')) { return null; }
  const closingIdx: number = content.indexOf('\n---', 3);
  if (closingIdx === -1) { return null; }
  const fmEnd: number = closingIdx + 4;
  return { frontmatter: content.substring(0, fmEnd), body: content.substring(fmEnd) };
}

/** Strip a leading YAML frontmatter block, returning the body with leading line breaks
 *  (LF or CRLF) trimmed; unchanged when there's no closed block. CAML (unfenced) survives. */
export function stripFrontmatter(content: string): string {
  const split: { frontmatter: string, body: string } | null = splitFrontmatter(content);
  return split ? split.body.replace(/^(?:\r?\n)+/, '') : content;
}

/** The inner YAML text of a leading frontmatter block (between the fences), or null when
 *  none. Feeds the full-block parses in loadAttrs and scaffold's template read (the open/close
 *  fences would otherwise read as YAML document markers). */
export function frontmatterText(content: string): string | null {
  const split: { frontmatter: string, body: string } | null = splitFrontmatter(content);
  if (split === null) { return null; }
  return split.frontmatter.replace(/^---\r?\n/, '')
                          .replace(/\r?\n---\r?\n?$/, '');
}

/** a frontmatter `key:` line (single `:`; the `(?!:)` guard excludes caml's `::`),
 *  capturing the rest of the line as the value; a CRLF line's `\r` stays outside the match. */
export function yamlKeyLineRegex(key: string): RegExp {
  return new RegExp(`^([^\\S\\n]*${twine.escapeRegex(key)}[^\\S\\n]*:)(?!:)([^\\r\\n]*)$`, 'm');
}

/** read a frontmatter key's value; '' for a declared-but-blank `key:`;
 *  undefined when absent or no frontmatter. Double-quoted scalars unquote. */
export function yamlGetVal(content: string, key: string): string | undefined {
  const split: { frontmatter: string, body: string } | null = splitFrontmatter(content);
  if (split === null) { return undefined; }
  const match: RegExpMatchArray | null = split.frontmatter.match(yamlKeyLineRegex(key));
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

/** set a DECLARED frontmatter key's value; `ifEmpty` = only when blank.
 *  Null when absent, no frontmatter, or (under `ifEmpty`) already filled.
 *  NEVER injects a new `key:` line. Content-last, like every write verb. */
export function yamlSetVal(
  key: string,
  value: string,
  content: string,
  opts?: { ifEmpty?: boolean },
): string | null {
  const split: { frontmatter: string, body: string } | null = splitFrontmatter(content);
  if (split === null) { return null; }
  // `key:` followed by ONLY whitespace to end-of-line = a blank value; under
  // `ifEmpty` a non-blank value must be preserved → no match → null.
  const re: RegExp = opts?.ifEmpty
                   ? new RegExp(`^([^\\S\\n]*${twine.escapeRegex(key)}[^\\S\\n]*:)(?!:)[^\\S\\r\\n]*$`, 'm')
                   : yamlKeyLineRegex(key);
  if (!re.test(split.frontmatter)) { return null; }
  const safe: string = yamlScalar(value);
  // a function replacer writes the value literally (`$&` and friends are not expanded)
  const writeVal = (_line: string, keyToken: string): string => `${keyToken} ${safe}`;
  return split.frontmatter.replace(re, writeVal) + split.body;
}

/** rename a frontmatter key token, value preserved; content unchanged when
 *  absent or no frontmatter. Content-last, like every write verb. */
export function yamlRenameKey(oldKey: string, newKey: string, content: string): string {
  const split: { frontmatter: string, body: string } | null = splitFrontmatter(content);
  if (split === null) { return content; }
  const re: RegExp = new RegExp(`^([^\\S\\n]*)${twine.escapeRegex(oldKey)}([^\\S\\n]*:)(?!:)`, 'gm');
  // a function replacer writes the key literally (`$&` and friends are not expanded)
  const writeKey = (_m: string, indent: string, colon: string): string => indent + newKey + colon;
  const updated: string = split.frontmatter.replace(re, writeKey);
  if (updated === split.frontmatter) { return content; }
  return updated + split.body;
}
