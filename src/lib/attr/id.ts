/**
 * durable id: the attr key and default format it persists under, minting one, and the write
 * side that ensures a file's content carries its node id in an attr, so the node keeps the
 * same id across rescans and sessions; the read side is loadAttrs
 */

import { customAlphabet, nanoid } from 'nanoid';

import type * as trug from '@wikibonsai/trug-config';

import { loadAttrs } from './load';
import type { AttrLoadPayload } from './load';
import type { IdFormat } from '../types';


/** the attr key the durable node id persists under */
export const ID_ATTR: string = 'id';
/** default nanoid alphabet for consumers' id settings */
export const ID_ALPHABET: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
/** default nanoid size */
export const ID_SIZE: number = 21;

/** mint a nanoid from `alphabet` (empty → nanoid's default) at `size` (default ID_SIZE) */
export function generateId(opts: IdFormat = {}): string {
  const size: number = opts.size ?? ID_SIZE;
  const alphabet: string = opts.alphabet ?? '';
  return (alphabet.length > 0) ? customAlphabet(alphabet, size)() : nanoid(size);
}

/** a non-empty string id, else undefined (a valueless `: id ::` or blank `id:` counts as absent) */
function asId(raw: unknown): string | undefined {
  return (typeof raw === 'string' && raw.length > 0) ? raw : undefined;
}

/** checkID's result: the (possibly rewritten) content, the durable id, and whether it changed */
export interface CheckIdResult {
  content: string;
  /** the durable id; on a conflict, the caml-first value the node already resolves to */
  id: string;
  changed: boolean;
  /** set (errors-as-data, NEVER thrown) when the file carries CONFLICTING ids across engines */
  error?: string;
}

/**
 * ensure content carries ONE durable id: a present id comes back untouched, else `genId` mints
 * one and injectId writes it; conflicting caml and yaml ids surface on `error`, never thrown
 */
export function checkID(
  content: string,
  engine: trug.AttrEngine,
  genId: () => string,
): CheckIdResult {
  const loaded: AttrLoadPayload = loadAttrs(content);
  const camlId: string | undefined = asId(loaded.caml[ID_ATTR]);
  const yamlId: string | undefined = asId(loaded.yaml[ID_ATTR]);
  if (camlId !== undefined && yamlId !== undefined && camlId !== yamlId) {
    return {
      content,
      id: camlId,   // caml-first: the value the node already resolves to
      changed: false,
      error: `conflicting id fields in one file — caml "${camlId}" vs yaml "${yamlId}"`,
    };
  }
  const existing: string | undefined = camlId ?? yamlId;   // caml-first; equal when both present
  if (existing !== undefined) {
    return { content, id: existing, changed: false };
  }
  const id: string = genId();
  return { content: injectId(content, id, engine), id, changed: true };
}

/**
 * write `id` into content: fill a blank caml `: id ::`, else fill or add `id:` in a leading
 * frontmatter, else prepend a new attr block in `engine`'s syntax
 */
export function injectId(content: string, id: string, engine: trug.AttrEngine): string {
  // caml blank `: id ::` (incl. prefix-less + pretty key-padding) -> fill in place
  const camlBlank: RegExp = new RegExp(`^(:? ?${ID_ATTR}[ \\t]*::)[ \\t]*$`, 'm');
  if (camlBlank.test(content)) {
    return content.replace(camlBlank, `$1 ${id}`);
  }
  // a new line joins the note with the note's own line break (a CRLF note stays CRLF)
  const eol: string = content.match(/\r?\n/)?.[0] ?? '\n';
  // leading YAML frontmatter -> fill a blank `id:`, else insert one after the opening `---`
  if (content.startsWith('---')) {
    const endIdx: number = content.indexOf('\n---', 3);
    if (endIdx !== -1) {
      const fm: string = content.slice(0, endIdx);
      const yamlBlank: RegExp = new RegExp(`^([ \\t]*${ID_ATTR}[ \\t]*:)[ \\t]*$`, 'm');
      if (yamlBlank.test(fm)) {
        return fm.replace(yamlBlank, `$1 ${id}`) + content.slice(endIdx);
      }
      const openEnd: number = 3 + eol.length; // after the opening `---` and its line break
      return content.slice(0, openEnd) + `${ID_ATTR}: ${id}${eol}` + content.slice(openEnd);
    }
  }
  // no attr block -> create one in the configured engine
  if (engine === 'yaml') return `---${eol}${ID_ATTR}: ${id}${eol}---${eol}${eol}` + content;
  return `: ${ID_ATTR} :: ${id}${eol}` + content;
}
