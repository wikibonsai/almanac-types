/**
 * durable id: the attr key and default format it persists under, minting one, and the write
 * side that ensures a file's content carries its node id in an attr, so the node keeps the
 * same id across rescans and sessions; an id is the text written in the file, so checkID reads
 * it as written where loadAttrs (the typed read side) would type it
 */

import * as yaml from 'js-yaml';
import { customAlphabet } from 'nanoid';

import * as caml from '@wikibonsai/caml';
import type * as trug from '@wikibonsai/trug-config';
import * as twine from '@wikibonsai/twine-utils';

import { loadAttrs } from './load';
import type { AttrLoadError, AttrLoadPayload } from './load';
import { frontmatterYaml } from './yaml';
import { FILENAME_CHARS } from '../const';
import type { IdFormat, ResolvedIdFormat } from '../types';


/** the attr key the durable node id persists under */
export const ID_ATTR: string = 'id';
/** the id alphabet when the id row sets none */
export const ID_ALPHABET: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
/** the id size when the id row sets none */
export const ID_SIZE: number = 21;
/** nanoid's customAlphabet mints evenly from at most this many characters */
const MAX_ALPHABET: number = 256;
/** an alphabet with fewer distinct characters mints one id over and over */
const MIN_DISTINCT: number = 2;
/** an id at most this long leaves a filename room for a name within the 255 byte filename limit */
const MAX_SIZE: number = 128;
/** the path separators; an id lands in a filename, which can't hold them either */
const PATH_SEPARATORS: readonly string[] = ['/', '\\'];

/** one engine's id as written: its value texts (none when blank or absent, several for a list) */
interface IdTexts {
  texts: string[];
  /** set when the texts come from the typed value, with the reason the text read failed */
  error?: string;
}

/** checkID's result: the (possibly rewritten) content, the durable id, and whether it changed */
export interface CheckIdResult {
  content: string;
  /**
   * the durable id as written; on a conflict or a list, the caml-first or first value; empty when
   * the note has none and a frontmatter that can't be read as attrs keeps one from being written
   */
  id: string;
  changed: boolean;
  /**
   * set (errors-as-data, NEVER thrown) when the file's id is not one text: CONFLICTING ids across
   * engines, several values in one id attr, or a yaml id read from its typed value; or when the
   * note needs an id and its frontmatter can't be read as attrs (it does not parse, or it is a
   * yaml list), so none is written
   */
  error?: string;
}

/** why no id is written into a closed frontmatter that yields no attrs; the yaml reason follows */
const NO_ATTRS: string = 'no id is written, because the frontmatter can\'t be read as attrs';

/** the distinct characters of an alphabet a filename can't hold, in order of first appearance */
function invalidFilenameChars(alphabet: string): string[] {
  const invalid: string[] = [];
  for (const char of alphabet) {
    const valid: boolean = FILENAME_CHARS.test(char) && !PATH_SEPARATORS.includes(char);
    if (!valid && !invalid.includes(char)) { invalid.push(char); }
  }
  return invalid;
}

/**
 * why an id row's settings are not an id format, naming the setting and its value, or undefined
 * when they are; rows come from user toml, and an id lands in a filename under a `:id` affix, so
 * an alphabet that is not text, is over 256 characters, holds a character a filename can't (the
 * path separators included) or holds fewer than 2 distinct characters, and a size that is not an
 * integer above 0 or is over 128, are refused
 */
export function idFormatFault(settings: IdFormat): string | undefined {
  const alphabet: unknown = settings.alphabet;
  const size: unknown = settings.size;
  if (alphabet !== undefined && (typeof alphabet !== 'string' || alphabet.length > MAX_ALPHABET)) {
    return `id alphabet ${JSON.stringify(alphabet)}`
         + ` must be a string of 1 to ${MAX_ALPHABET} characters`;
  }
  // an empty alphabet reads as absent (resolveIdFormat)
  if (typeof alphabet === 'string' && alphabet !== '') {
    const invalid: string[] = invalidFilenameChars(alphabet);
    if (invalid.length > 0) {
      const shown: string = invalid.map((char: string): string => JSON.stringify(char))
                                   .join(', ');
      const noun: string = (invalid.length === 1)
                         ? 'an invalid filename character'
                         : 'invalid filename characters';
      return `id alphabet ${JSON.stringify(alphabet)} contains ${shown}, ${noun}`;
    }
    if (new Set(alphabet).size < MIN_DISTINCT) {
      return `id alphabet ${JSON.stringify(alphabet)}`
           + ` must hold at least ${MIN_DISTINCT} distinct characters, or every id is the same`;
    }
  }
  if (size !== undefined && (typeof size !== 'number' || !Number.isInteger(size) || size <= 0)) {
    return `id size ${JSON.stringify(size)} must be an integer above 0`;
  }
  if (typeof size === 'number' && size > MAX_SIZE) {
    return `id size ${size} must be at most ${MAX_SIZE}, so an id and a name fit in one filename`;
  }
  return undefined;
}

/**
 * the id format an id row's settings resolve to: an absent or empty `alphabet` is ID_ALPHABET
 * and an absent `size` is ID_SIZE; a setting that is not an id format (idFormatFault) throws, so
 * nothing mints or matches by a junk format
 */
export function resolveIdFormat(settings: IdFormat = {}): ResolvedIdFormat {
  const fault: string | undefined = idFormatFault(settings);
  if (fault !== undefined) {
    throw new Error(`resolveIdFormat: ${fault}`);
  }
  const alphabet: string | undefined = settings.alphabet;
  return {
    alphabet: (alphabet === undefined || alphabet === '') ? ID_ALPHABET : alphabet,
    size: (settings.size === undefined) ? ID_SIZE : settings.size,
  };
}

/** whether an id's text fits a format: exactly `size` characters, each from `alphabet` */
export function fitsIdFormat(text: string, format: ResolvedIdFormat): boolean {
  if (text.length !== format.size) { return false; }
  for (const char of text) {
    if (!format.alphabet.includes(char)) { return false; }
  }
  return true;
}

/** mint a nanoid in the format `settings` resolve to (resolveIdFormat) */
export function generateId(settings?: IdFormat): string {
  const format: ResolvedIdFormat = resolveIdFormat(settings);
  return customAlphabet(format.alphabet, format.size)();
}

/**
 * the caml id's value texts as written: caml.scan keeps `007` and `2024-01-01` as text where
 * caml.load types them; a blank `: id ::` has none, a list or a second id line several
 */
function camlIdTexts(content: string): string[] {
  return caml.scan(content)
             .filter((attr: caml.CamlScanResult): boolean => attr.key.text === ID_ATTR)
             .sort((a: caml.CamlScanResult, b: caml.CamlScanResult): number =>
                     a.key.start - b.key.start
                   )
             .flatMap((attr: caml.CamlScanResult): string[] =>
                        attr.vals.map((val: caml.CamlScanResVal): string => val.val.text)
                      )
             .filter((text: string): boolean => text.length > 0);
}

/** a yaml value's texts: a scalar is one, a list its items, a map its json; null is none */
function yamlValueTexts(value: unknown): string[] {
  if (value === null || value === undefined) { return []; }
  const items: unknown[] = Array.isArray(value) ? value : [value];
  return items.map((item: unknown): string =>
                     (typeof item === 'string') ? item : JSON.stringify(item)
                   )
              .filter((text: string): boolean => text.length > 0);
}

/**
 * the frontmatter id's value texts as written, read in yaml's failsafe schema so `007` and `true`
 * keep their text; none when blank, absent, or the block can't be read as attrs (loadAttrs reports
 * that)
 *
 * a frontmatter that resolves only through an explicit tag (`!!int 007`) has no text reading, so
 * the typed value loadAttrs read stands in and the parser's reason rides `error`
 */
function yamlIdTexts(content: string, loaded: AttrLoadPayload): IdTexts {
  const fm: twine.FrontmatterMatch = twine.getFrontmatter(content);
  const broken: boolean = loaded.errors.some((e: AttrLoadError): boolean => e.engine === 'yaml');
  if (fm.fence !== 'closed' || broken) { return { texts: [] }; }
  let data: unknown;
  try {
    data = yaml.load(frontmatterYaml(fm), { schema: yaml.FAILSAFE_SCHEMA });
  } catch (e: unknown) {
    // the typed id stands in for its text: a string is that text already, so only another type
    // (`!!int 007`) rides `error` with the parser's reason, as the text it stands for may differ
    const typed: unknown = loaded.yaml[ID_ATTR];
    const texts: string[] = yamlValueTexts((typed instanceof Date) ? typed.toISOString() : typed);
    if (typeof typed === 'string' || texts.length === 0) { return { texts }; }
    const shown: string = texts.map((text: string): string => `"${text}"`).join(', ');
    return {
      texts,
      error: `the yaml id ${shown} comes from its typed value, not its text: ${twine.errMsg(e)}`,
    };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) { return { texts: [] }; }
  return { texts: yamlValueTexts((data as Record<string, unknown>)[ID_ATTR]) };
}

/**
 * ensure content carries ONE durable id: a present id comes back untouched, as written (`007`
 * stays `007`), else `genId` mints one and injectId writes it; conflicting caml and yaml ids and
 * an id that holds several values surface on `error`, never thrown
 *
 * a note that needs an id while its (closed) frontmatter can't be read as attrs, because it does
 * not parse or because it is a yaml list, is refused: nothing is written and the reason rides
 * `error`, since a line written into such a block is not read back as an attr
 */
export function checkID(
  content: string,
  engine: trug.AttrEngine,
  genId: () => string,
): CheckIdResult {
  const loaded: AttrLoadPayload = loadAttrs(content);
  const camlTexts: string[] = camlIdTexts(content);
  const yamlRead: IdTexts = yamlIdTexts(content, loaded);
  const camlId: string | undefined = camlTexts[0];
  const yamlId: string | undefined = yamlRead.texts[0];
  if (camlId !== undefined && yamlId !== undefined && camlId !== yamlId) {
    return {
      content,
      id: camlId,   // caml-first: the value the node already resolves to
      changed: false,
      error: `conflicting id fields in one file — caml "${camlId}" vs yaml "${yamlId}"`,
    };
  }
  const texts: string[] = (camlId !== undefined) ? camlTexts : yamlRead.texts;   // caml-first
  if (texts.length === 0) {
    // an unclosed fence is text, not a block, so only a closed block's load failure refuses
    const yamlError: AttrLoadError | undefined =
      loaded.errors.find((e: AttrLoadError): boolean => e.engine === 'yaml');
    if (yamlError !== undefined && twine.getFrontmatter(content).fence === 'closed') {
      return {
        content,
        id: '',
        changed: false,
        error: `${NO_ATTRS}: ${yamlError.message}`,
      };
    }
    const id: string = genId();
    return { content: injectId(content, id, engine), id, changed: true };
  }
  const shown: string = texts.map((text: string): string => `"${text}"`).join(', ');
  const error: string | undefined = (texts.length > 1)
                                  ? `the id attr holds several values (${shown}), not one id`
                                  : yamlRead.error;
  return (error === undefined)
       ? { content, id: texts[0], changed: false }
       : { content, id: texts[0], changed: false, error };
}

/**
 * write `id` into content: fill a blank caml `: id ::`, else fill or add `id:` in a leading
 * frontmatter, else prepend a new attr block in `engine`'s syntax
 *
 * @throws Error when the leading frontmatter can't be read as attrs (its yaml does not parse, or
 * it is a yaml list), since a line written into such a block is not read back as an attr
 */
export function injectId(content: string, id: string, engine: trug.AttrEngine): string {
  // a function replacer writes the id literally (`$&` and friends are not expanded)
  const writeId = (_line: string, keyToken: string): string => `${keyToken} ${id}`;
  // caml blank `: id ::` (incl. prefix-less + pretty key-padding) -> fill in place
  const camlBlank: RegExp = new RegExp(`^(:? ?${ID_ATTR}[ \\t]*::)[ \\t]*$`, 'm');
  if (camlBlank.test(content)) {
    return content.replace(camlBlank, writeId);
  }
  // a new line joins the note with the note's own line break (a CRLF note stays CRLF)
  const eol: string = content.match(/\r?\n/)?.[0] ?? '\n';
  // a closed leading frontmatter -> fill a blank `id:`, else insert one below the opening fence
  const fm: twine.FrontmatterMatch = twine.getFrontmatter(content);
  if (fm.fence === 'closed') {
    // a closed block loadAttrs reads no attrs from (a list, or yaml that does not parse) refuses
    const yamlError: AttrLoadError | undefined =
      loadAttrs(content).errors.find((e: AttrLoadError): boolean => e.engine === 'yaml');
    if (yamlError !== undefined) {
      throw new Error(`injectId: ${NO_ATTRS}: ${yamlError.message}`);
    }
    // only a top level `id:`; an indented one belongs to a nested map
    const yamlBlank: RegExp = new RegExp(`^(${ID_ATTR}[ \\t]*:)[ \\t]*$`, 'm');
    const textEnd: number = fm.start + fm.text.length;
    if (yamlBlank.test(fm.text)) {
      return content.slice(0, fm.start)
           + fm.text.replace(yamlBlank, writeId)
           + content.slice(textEnd);
    }
    return content.slice(0, fm.start) + `${ID_ATTR}: ${id}${eol}` + content.slice(fm.start);
  }
  // no attr block -> create one in the configured engine
  if (engine === 'yaml') return `---${eol}${ID_ATTR}: ${id}${eol}---${eol}${eol}` + content;
  return `: ${ID_ATTR} :: ${id}${eol}` + content;
}
