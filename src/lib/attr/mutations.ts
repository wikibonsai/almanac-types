/**
 * in-place attr mutations over a content string, over BOTH attr engines (CAML
 * `: key :: value` attr lines and YAML `---` frontmatter): getVal, setVal, updateVal,
 * renameKey, initAttrs, setAttrs
 */

import * as caml from '@wikibonsai/caml';
import type * as trug from '@wikibonsai/trug-config';

import { yamlGetVal, yamlSetVal, yamlRenameKey, yamlMergeKey } from './yaml';


// Writes take `content` last; reads take it first. Writes are format-preserving and
// NEVER inject a key: adding keys is the scaffold's job.
//
// engine handling: auto-detect from content by default; `opts.engine` narrows
// every read/write to that single engine (a doc holding BOTH yaml frontmatter
// and caml attrs with `engine: 'caml'` only has its caml touched).

/** options for getVal, setVal, updateVal and renameKey */
export interface MutateOpts {
  /** narrow to ONE engine; absent = auto-detect from the content */
  engine?: trug.AttrEngine;
  /** write-once: only fill a BLANK value (create-time ctime/id seeding) */
  ifEmpty?: boolean;
}

// caml primitives (thin wrappers over @wikibonsai/caml)

/** stringify a caml-typed value (caml.load resolves scalars to Date/number/etc.) */
function camlValToString(value: null | boolean | number | bigint | Date | string): string {
  if (value instanceof Date) { return value.toISOString(); }
  return String(value);
}

/** read a caml key's value as string(s); undefined when absent or blank (`: key ::`) */
function camlGetVal(key: string, content: string): string | string[] | undefined {
  const value: ReturnType<typeof caml.getVal> = caml.getVal(key, content);
  // caml loads a blank value as null
  if ((value === undefined) || (value === null)) { return undefined; }
  return Array.isArray(value) ? value.map(camlValToString) : camlValToString(value);
}

/** write a DECLARED caml key's value; null when absent or, under `ifEmpty`, already filled */
function camlSetVal(key: string, value: string, content: string, ifEmpty?: boolean): string | null {
  const updated: [number, number, string] | string | undefined =
    caml.update(key, value, content, { format: 'content', ifEmpty: ifEmpty === true });
  return (typeof updated === 'string') ? updated : null;
}

// public verbs

/**
 * read `key`'s value from `opts.engine` only, else caml first, then yaml; undefined when declared
 * in neither (caml counts a valueless `: key ::` as undefined)
 */
export function getVal(
  key: string,
  content: string,
  opts?: MutateOpts,
): string | string[] | undefined {
  if (opts?.engine === 'caml') { return camlGetVal(key, content); }
  if (opts?.engine === 'yaml') { return yamlGetVal(key, content); }
  const fromCaml: string | string[] | undefined = camlGetVal(key, content);
  return (fromCaml !== undefined) ? fromCaml : yamlGetVal(key, content);
}

/**
 * write a DECLARED `key`'s value, format-preserving, in `opts.engine` only, else in EVERY engine
 * that declares it; NEVER injects a new attr line
 *
 * @returns the new content; null when declared in neither engine or, with `ifEmpty`, already filled
 */
export function setVal(
  key: string,
  value: string,
  content: string,
  opts?: MutateOpts,
): string | null {
  if (opts?.engine === 'caml') {
    return camlSetVal(key, value, content, opts.ifEmpty);
  }
  if (opts?.engine === 'yaml') {
    return yamlSetVal(key, value, content, { ifEmpty: opts.ifEmpty });
  }
  // no engine → write both engines that declare the key (mirrors renameKey): apply
  // caml, then yaml on the accumulated content. Each writer no-ops on an absent key.
  const afterCaml: string | null = camlSetVal(key, value, content, opts?.ifEmpty);
  const base: string = afterCaml ?? content;
  const afterYaml: string | null = yamlSetVal(key, value, base, { ifEmpty: opts?.ifEmpty });
  const result: string = afterYaml ?? base;
  return (result !== content) ? result : null;
}

/** update `key` in ONE engine, only when its value changes; null when absent there OR equal */
function updateOneEngine(
  key: string,
  value: string,
  content: string,
  engine: trug.AttrEngine,
): string | null {
  const current: string | string[] | undefined = getVal(key, content, { engine });
  if (!Array.isArray(current) && current === value) { return null; } // already equal
  // setVal is null for an absent key; a blank one reads as undefined yet still fills
  const updated: string | null = setVal(key, value, content, { engine });
  if (updated === null || updated === content) { return null; }      // absent, or no change
  return updated;
}

/**
 * write `key`'s value ONLY where it changes, in `opts.engine` only, else in EVERY declaring engine
 * independently; no `ifEmpty` semantics
 *
 * equal includes byte-identical round-trips of caml-typed values like datetimes
 *
 * @returns the new content; null when nothing changed (key absent OR value already equal)
 */
export function updateVal(
  key: string,
  value: string,
  content: string,
  opts?: MutateOpts,
): string | null {
  if (opts?.engine) { return updateOneEngine(key, value, content, opts.engine); }
  let result: string = content;
  const afterCaml: string | null = updateOneEngine(key, value, result, 'caml');
  if (afterCaml !== null) { result = afterCaml; }
  const afterYaml: string | null = updateOneEngine(key, value, result, 'yaml');
  if (afterYaml !== null) { result = afterYaml; }
  return (result !== content) ? result : null;
}

/**
 * rename the `oldKey` token, value preserved, in `opts.engine` only, else in BOTH engines present;
 * no match returns the content unchanged, never null
 */
export function renameKey(
  oldKey: string,
  newKey: string,
  content: string,
  opts?: MutateOpts,
): string {
  if (opts?.engine === 'caml') { return caml.renameKey(oldKey, newKey, content); }
  if (opts?.engine === 'yaml') { return yamlRenameKey(oldKey, newKey, content); }
  return yamlRenameKey(oldKey, newKey, caml.renameKey(oldKey, newKey, content));
}

/**
 * rename the `oldKey` token onto `newKey`, keeping both values where the text already holds
 * `newKey`: caml keeps both attr lines (they load as one list); yaml folds the old value into the
 * existing key as a list in document order, scalars and lists of scalars only, and drops the old
 * key's lines; a `newKey` the text does not hold is a plain rename, so one call covers every
 * rename, and the same key leaves the text as written
 *
 * @throws Error when a yaml value is a mapping, a block scalar, a multi-line scalar or a list
 * holding a nested item, naming the key and the shape
 */
export function mergeKey(
  oldKey: string,
  newKey: string,
  content: string,
  opts?: MutateOpts,
): string {
  // a key merged onto itself has nothing to move, in either engine
  if (oldKey === newKey) { return content; }
  if (opts?.engine === 'caml') { return caml.renameKey(oldKey, newKey, content); }
  if (opts?.engine === 'yaml') { return yamlMergeKey(oldKey, newKey, content); }
  return yamlMergeKey(oldKey, newKey, caml.renameKey(oldKey, newKey, content));
}

/**
 * create-time seeding of write-once attrs (id/ctime/mtime/vtime…): fill each DECLARED, BLANK key,
 * in whichever engine holds it; absent or already-filled keys are skipped
 */
export function initAttrs(attrs: Record<string, string>, content: string): string {
  let out: string = content;
  for (const [key, value] of Object.entries(attrs)) {
    const next: string | null = setVal(key, value, out, { ifEmpty: true });
    if (next !== null) { out = next; }
  }
  return out;
}

/**
 * OVERWRITE each DECLARED key, blank or filled, in whichever engine holds it (save and focus
 * stamps: mtime, vtime…); absent keys are skipped, and null means nothing changed
 */
export function setAttrs(attrs: Record<string, string>, content: string): string | null {
  let out: string = content;
  for (const [key, value] of Object.entries(attrs)) {
    const next: string | null = setVal(key, value, out);
    if (next !== null) { out = next; }
  }
  return (out !== content) ? out : null;
}
