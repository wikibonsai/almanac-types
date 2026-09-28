import * as caml from 'caml-mkdn';

import { yamlGetVal, yamlSetVal, yamlRenameKey } from './yaml';


// engine-transparent attr mutation: one verb set over BOTH attr engines
// (CAML `: key :: value` attr lines and YAML `---` frontmatter). Verbs are
// content-first `(content, key, ...)`, format-preserving, and NEVER inject a
// key — a doc's declared attrs are the write surface; adding keys is the
// scaffold/schema layer's job.
//
// engine handling: auto-detect from content by default; `opts.engine` narrows
// every read/write to that single engine (a doc holding BOTH yaml frontmatter
// and caml attrs with `engine: 'caml'` only has its caml touched).

/** which attr syntax an operation targets. */
export type AttrEngine = 'caml' | 'yaml';

export interface MutateOpts {
  /** narrow to ONE engine; absent = auto-detect from the content. */
  engine?: AttrEngine;
  /** write-once: only fill a BLANK value (create-time ctime/id seeding). */
  ifEmpty?: boolean;
}

// caml primitives (thin wrappers over caml-mkdn)

/** stringify a caml-typed value (caml.load resolves scalars to Date/number/etc.). */
function camlValToString(value: null | boolean | number | bigint | Date | string): string {
  if (value instanceof Date) { return value.toISOString(); }
  return String(value);
}

/** read a caml key's value as string(s); undefined when absent (or blank —
 *  caml resolves a valueless `: key ::` to no value). */
function camlGetVal(content: string, key: string): string | string[] | undefined {
  const value = caml.getVal(content, key);
  if (value === undefined) { return undefined; }
  return Array.isArray(value) ? value.map(camlValToString) : camlValToString(value);
}

/** write a DECLARED caml key's value; null when the key is absent
 *  (or, under `ifEmpty`, already filled). */
function camlSetVal(content: string, key: string, value: string, ifEmpty?: boolean): string | null {
  const updated: [number, number, string] | string | undefined =
    caml.update(content, key, value, { format: 'content', ifEmpty: ifEmpty === true });
  return (typeof updated === 'string') ? updated : null;
}

// public verbs

/**
 * Read `key`'s value. With `opts.engine`, read ONLY that engine; otherwise try
 * caml first, then fall back to yaml — first defined wins. Undefined when the
 * key is declared in neither (caml counts a valueless `: key ::` as undefined).
 */
export function getVal(
  content: string,
  key: string,
  opts?: MutateOpts,
): string | string[] | undefined {
  if (opts?.engine === 'caml') { return camlGetVal(content, key); }
  if (opts?.engine === 'yaml') { return yamlGetVal(content, key); }
  const fromCaml: string | string[] | undefined = camlGetVal(content, key);
  return (fromCaml !== undefined) ? fromCaml : yamlGetVal(content, key);
}

/**
 * Write a DECLARED `key`'s value, format-preserving; `opts.ifEmpty` = write-once
 * (fill only a blank value). With `opts.engine`, write ONLY that engine; otherwise
 * write EVERY engine that declares the key — a key held in BOTH caml and yaml gets
 * both updated (engine config is a generation default, never an update filter).
 * Null when the key is declared in neither engine (or, with `ifEmpty`, already
 * filled). NEVER injects a new attr line.
 */
export function setVal(
  content: string,
  key: string,
  value: string,
  opts?: MutateOpts,
): string | null {
  if (opts?.engine === 'caml') { return camlSetVal(content, key, value, opts.ifEmpty); }
  if (opts?.engine === 'yaml') { return yamlSetVal(content, key, value, { ifEmpty: opts.ifEmpty }); }
  // no engine → write both engines that declare the key (mirrors renameKey): apply
  // caml, then yaml on the accumulated content. Each writer no-ops on an absent key.
  const afterCaml: string | null = camlSetVal(content, key, value, opts?.ifEmpty);
  const base: string = afterCaml ?? content;
  const afterYaml: string | null = yamlSetVal(base, key, value, { ifEmpty: opts?.ifEmpty });
  const result: string = afterYaml ?? base;
  return (result !== content) ? result : null;
}

/** update `key` in ONE engine, only when its value actually changes; null when the
 *  key is absent in that engine OR already equal. The single-engine building block. */
function updateOneEngine(
  content: string,
  key: string,
  value: string,
  engine: AttrEngine,
): string | null {
  const current: string | string[] | undefined = getVal(content, key, { engine });
  if (current === undefined) { return null; }                       // absent — never inject
  if (!Array.isArray(current) && current === value) { return null; } // already equal
  const updated: string | null = setVal(content, key, value, { engine });
  if (updated === null || updated === content) { return null; }      // no effective change
  return updated;
}

/**
 * Write `key`'s value ONLY when it actually changes (save-loop-safe: the
 * "reflect a changed value" verb — no `ifEmpty` semantics). Null when the key
 * is absent OR the value is already equal (including byte-identical round-trips
 * of caml-typed values like datetimes). With `opts.engine`, compares + writes
 * ONLY that engine; otherwise reflects the change in EVERY declaring engine
 * independently — a key held in BOTH caml and yaml updates each one whose value
 * differs (and returns null only when nothing changed anywhere).
 */
export function updateVal(
  content: string,
  key: string,
  value: string,
  opts?: MutateOpts,
): string | null {
  if (opts?.engine) { return updateOneEngine(content, key, value, opts.engine); }
  let result: string = content;
  const afterCaml: string | null = updateOneEngine(result, key, value, 'caml');
  if (afterCaml !== null) { result = afterCaml; }
  const afterYaml: string | null = updateOneEngine(result, key, value, 'yaml');
  if (afterYaml !== null) { result = afterYaml; }
  return (result !== content) ? result : null;
}

/**
 * Rename the `oldKey` token, value preserved. With `opts.engine`, rename ONLY
 * that engine; otherwise rename in BOTH engines present. Returns content
 * (unchanged when no match — string, not null, mirroring caml.renameKey).
 */
export function renameKey(
  content: string,
  oldKey: string,
  newKey: string,
  opts?: MutateOpts,
): string {
  if (opts?.engine === 'caml') { return caml.renameKey(content, oldKey, newKey); }
  if (opts?.engine === 'yaml') { return yamlRenameKey(content, oldKey, newKey); }
  return yamlRenameKey(caml.renameKey(content, oldKey, newKey), oldKey, newKey);
}

/**
 * Format-preserving write-ONCE seed (create-time ctime/mtime/vtime): fill `key`
 * with `value` only when it's DECLARED and BLANK, in whichever engine the note
 * uses. Null when absent or already filled — so a copied file / template's
 * explicit values are never clobbered. Alias for `setVal(…, { ifEmpty: true })`.
 */
export function seedAttrIfEmpty(content: string, key: string, value: string): string | null {
  return setVal(content, key, value, { ifEmpty: true });
}

/**
 * Create-time INITIALIZATION of a note's write-once attrs (the "birth" set:
 * id/ctime/mtime/vtime…). For each DECLARED, BLANK key it fills the value via
 * setVal({ ifEmpty }) — format-preserving, in whichever engine the note already uses
 * (auto-detected per key, so it deals with whatever attrs are given). Absent or
 * already-filled keys are skipped. Returns the content with every applicable seed
 * applied (never null — it applies what it can).
 *
 * Engine is auto-detected here: `AttrEngine` is a GENERATION concern (scaffold decides
 * the format of a NEW attr block from pure data), not needed once the attrs exist.
 */
export function initAttrs(content: string, attrs: Record<string, string>): string {
  let out: string = content;
  for (const [key, value] of Object.entries(attrs)) {
    const next: string | null = setVal(out, key, value, { ifEmpty: true });
    if (next !== null) { out = next; }
  }
  return out;
}
