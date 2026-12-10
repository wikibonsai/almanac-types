/** yaml-frontmatter attr primitives: regex over the frontmatter block ONLY */

import * as twine from '@wikibonsai/twine-utils';


/** a top level key's value as a merge reads it: its list syntax and its item texts as written */
interface YamlListValue {
  /** `scalar` is one item, or none when blank; `block` and `flow` are lists */
  shape: 'scalar' | 'block' | 'flow';
  items: string[];
  /** a block list's text before each `- ` */
  indent: string;
}

/** a top level key's lines in a frontmatter text: `[start, end)` spans the key line and value */
interface YamlEntry {
  start: number;
  end: number;
  /** the key token with its colon, as written */
  keyToken: string;
  value: YamlListValue;
}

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
 * the yaml inside a closed frontmatter block, as a parser reads it: the block's lines without the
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

/** the error for a value a merge cannot fold into a list of scalars */
function mergeShapeError(key: string, shape: string): Error {
  return new Error(`mergeKey: yaml "${key}" is a ${shape}, not a scalar or a list of scalars`);
}

/** split a flow list's inner text on the commas outside quotes, each item as written */
function splitFlowItems(key: string, inner: string): string[] {
  const items: string[] = [];
  let item: string = '';
  let quote: string = '';
  for (let i: number = 0; i < inner.length; i += 1) {
    const ch: string = inner[i];
    if (quote !== '') {
      item += ch;
      // a backslash escapes the next character inside double quotes
      if (quote === '"' && ch === '\\' && i + 1 < inner.length) {
        i += 1;
        item += inner[i];
        continue;
      }
      if (ch === quote) { quote = ''; }
      continue;
    }
    if (ch === '"' || ch === '\'') { quote = ch; item += ch; continue; }
    if (ch === '[' || ch === '{') { throw mergeShapeError(key, 'list with a nested item'); }
    if (ch === ',') {
      if (item.trim() !== '') { items.push(item.trim()); }
      item = '';
      continue;
    }
    item += ch;
  }
  if (item.trim() !== '') { items.push(item.trim()); }
  return items;
}

/** read a top level key's lines and value for a merge; throws for a shape a merge cannot fold */
function readMergeEntry(text: string, key: string, keyLine: RegExpExecArray): YamlEntry {
  const lineEnd: number = keyLine.index + keyLine[0].length;
  const end: number = valueEnd(text, lineEnd);
  const inline: string = keyLine[2].trim();
  const below: string[] = text.slice(lineEnd, end)
                              .split(/\r?\n/)
                              .filter((line: string): boolean => line.trim() !== '');
  let value: YamlListValue;
  if (inline.startsWith('|') || inline.startsWith('>')) {
    throw mergeShapeError(key, 'block scalar');
  }
  if (inline.startsWith('{')) { throw mergeShapeError(key, 'mapping'); }
  if (inline.startsWith('[')) {
    if (!inline.endsWith(']') || below.length > 0) {
      throw mergeShapeError(key, 'multi-line flow list');
    }
    value = { shape: 'flow', items: splitFlowItems(key, inline.slice(1, -1)), indent: '' };
  } else if (inline !== '') {
    if (below.length > 0) { throw mergeShapeError(key, 'multi-line scalar'); }
    value = { shape: 'scalar', items: [inline], indent: '' };
  } else if (below.length === 0) {
    value = { shape: 'scalar', items: [], indent: '' };
  } else {
    // the lines below a bare `key:` are a block list's items, else a nested mapping
    const items: string[] = [];
    let indent: string = '';
    for (const line of below) {
      const item: RegExpMatchArray | null = line.match(/^([ \t]*)-(?:[ \t]+(.*))?$/);
      if (item === null) {
        const shape: string = (items.length === 0) ? 'mapping' : 'list with a multi-line item';
        throw mergeShapeError(key, shape);
      }
      const itemText: string = item[2] ?? '';
      const quoted: boolean = itemText.startsWith('"') || itemText.startsWith('\'');
      if (/^[-[{]/.test(itemText) || (!quoted && (/: /.test(itemText) || itemText.endsWith(':')))) {
        throw mergeShapeError(key, 'list with a nested item');
      }
      if (items.length === 0) { indent = item[1]; }
      items.push(itemText);
    }
    value = { shape: 'block', items, indent };
  }
  return { start: keyLine.index, end, keyToken: keyLine[1], value };
}

/** write a key's merged items in a list syntax: a block list item per line, or one flow line */
function writeMergedValue(
  keyToken: string,
  target: YamlListValue,
  items: string[],
  eol: string,
): string {
  if (target.shape === 'flow') { return `${keyToken} [${items.join(', ')}]`; }
  return keyToken + items.map((item: string): string => `${eol}${target.indent}- ${item}`).join('');
}

/**
 * rename a top level frontmatter key onto a key the block already has, keeping both values: the
 * old value folds into the existing key as a list in document order and the old key's lines go; a
 * new key the block lacks is a plain rename; every other line stays as written
 *
 * @throws Error when either value is a mapping, a block scalar, a multi-line scalar or a list
 * with a nested item
 */
export function yamlMergeKey(oldKey: string, newKey: string, content: string): string {
  const fm: twine.FrontmatterMatch = twine.getFrontmatter(content);
  if (fm.fence !== 'closed') { return content; }
  const oldLine: RegExpExecArray | null = yamlKeyLineRegex(oldKey).exec(fm.text);
  if (oldLine === null) { return content; }
  const newLine: RegExpExecArray | null = yamlKeyLineRegex(newKey).exec(fm.text);
  if (newLine === null) { return yamlRenameKey(oldKey, newKey, content); }
  const eol: string = content.match(/\r?\n/)?.[0] ?? '\n';
  const oldEntry: YamlEntry = readMergeEntry(fm.text, oldKey, oldLine);
  const newEntry: YamlEntry = readMergeEntry(fm.text, newKey, newLine);
  const oldFirst: boolean = oldEntry.start < newEntry.start;
  // the old key's lines go with their line break (each line of `text` ends with its own)
  const oldCut: number = Math.min(oldEntry.end + eol.length, fm.text.length);
  // a blank old key has nothing to fold, so the existing key stays as written
  const items: string[] = oldFirst
                        ? [...oldEntry.value.items, ...newEntry.value.items]
                        : [...newEntry.value.items, ...oldEntry.value.items];
  // the existing key's list syntax wins, then the old key's; two scalars make a block list
  const target: YamlListValue = (newEntry.value.shape !== 'scalar') ? newEntry.value
                              : (oldEntry.value.shape !== 'scalar') ? oldEntry.value
                              : { shape: 'block', items: [], indent: '  ' };
  const merged: string = (oldEntry.value.items.length === 0)
                       ? fm.text.slice(newEntry.start, newEntry.end)
                       : writeMergedValue(newEntry.keyToken, target, items, eol);
  const text: string = oldFirst
                     ? fm.text.slice(0, oldEntry.start) + fm.text.slice(oldCut, newEntry.start)
                       + merged + fm.text.slice(newEntry.end)
                     : fm.text.slice(0, newEntry.start) + merged
                       + fm.text.slice(newEntry.end, oldEntry.start) + fm.text.slice(oldCut);
  return content.slice(0, fm.start) + text + content.slice(fm.start + fm.text.length);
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
