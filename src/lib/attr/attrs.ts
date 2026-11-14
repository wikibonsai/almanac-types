/** Engine-transparent attr mutation: one verb set over BOTH attr engines (CAML `: key :: value` attr lines and YAML `---` frontmatter). */

import * as caml from '@wikibonsai/caml';
import * as yaml from 'js-yaml';
import type { AttrEngine } from '@wikibonsai/trug-config';

import { frontmatterText, yamlGetVal, yamlSetVal, yamlRenameKey } from './yaml';


// Write verbs are content-LAST `(key, ..., content)` per the fleet data-last rule
// (the operation's own args lead, the document string trails; reads stay
// content-first). All verbs are format-preserving and NEVER inject a key: a doc's
// declared attrs are the write surface; adding keys is the scaffold/schema layer's job.
//
// engine handling: auto-detect from content by default; `opts.engine` narrows
// every read/write to that single engine (a doc holding BOTH yaml frontmatter
// and caml attrs with `engine: 'caml'` only has its caml touched).

export interface MutateOpts {
  /** narrow to ONE engine; absent = auto-detect from the content. */
  engine?: AttrEngine;
  /** write-once: only fill a BLANK value (create-time ctime/id seeding). */
  ifEmpty?: boolean;
}

/** One engine's read failure, surfaced as data: the engine whose plane degraded to empty
 *  and the parser's original message. The consumer (logger / UI) decides what to do with it. */
export interface AttrReadError {
  engine: AttrEngine;
  message: string;
}

/** The three attr planes a read exposes: each engine's raw parse plus the resolved merge.
 *  `resolved` is the engine-agnostic read used everywhere EXCEPT generation (both engines are
 *  read, CAML wins a key held in both: caml-first, D7). The raw `caml`/`yaml` planes stay
 *  available for callers that need one syntax specifically (e.g. yaml-wikilink promotion).
 *  `errors` carries each engine whose parse failed (empty when both planes read clean). */
export interface AttrPlanes {
  caml: Record<string, unknown>;
  yaml: Record<string, unknown>;
  resolved: Record<string, unknown>;
  errors: AttrReadError[];
}

/**
 * Read a doc's attrs from BOTH engines into a record. Never throws out of a read: a malformed
 * CAML or YAML block degrades THAT plane to empty (robust-to-malformed-vaults, as the scan
 * always was) and the failure is kept as data on `errors` (engine + original message), so the
 * consumer can report it. Only a top-level YAML map yields attrs (bare lists/scalars are not
 * attr data). Resolution is caml-first (D7): the configured engine does NOT influence read
 * precedence; it is a generation-only concern.
 */
export function readAttrs(content: string): AttrPlanes {
  const errors: AttrReadError[] = [];
  let camlData: Record<string, unknown> = {};
  try {
    const payload: caml.CamlLoadPayload = caml.load(content);
    camlData = (payload?.data ?? {}) as Record<string, unknown>;
  } catch (e: unknown) {
    // errors-as-data: a malformed CAML block degrades to no caml attrs; the failure rides on `errors`.
    errors.push({ engine: 'caml', message: e instanceof Error ? e.message : String(e) });
  }
  let yamlData: Record<string, unknown> = {};
  try {
    const inner: string | null = frontmatterText(content);
    if (inner !== null) {
      const parsed: unknown = yaml.load(inner);
      // only a top-level map yields attrs; bare lists/scalars are not attr data.
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        yamlData = parsed as Record<string, unknown>;
      }
    }
  } catch (e: unknown) {
    // errors-as-data: a malformed YAML block degrades to no yaml attrs; the failure rides on `errors`.
    errors.push({ engine: 'yaml', message: e instanceof Error ? e.message : String(e) });
  }
  // caml-first merge: a key held in both engines resolves to its CAML value.
  const resolved: Record<string, unknown> = { ...yamlData, ...camlData };
  return { caml: camlData, yaml: yamlData, resolved, errors };
}

// caml primitives (thin wrappers over @wikibonsai/caml)

/** stringify a caml-typed value (caml.load resolves scalars to Date/number/etc.). */
function camlValToString(value: null | boolean | number | bigint | Date | string): string {
  if (value instanceof Date) { return value.toISOString(); }
  return String(value);
}

/** read a caml key's value as string(s); undefined when absent, or blank
 *  (caml resolves a valueless `: key ::` to no value). */
function camlGetVal(content: string, key: string): string | string[] | undefined {
  const value: ReturnType<typeof caml.getVal> = caml.getVal(key, content);
  if (value === undefined) { return undefined; }
  return Array.isArray(value) ? value.map(camlValToString) : camlValToString(value);
}

/** write a DECLARED caml key's value; null when the key is absent
 *  (or, under `ifEmpty`, already filled). */
function camlSetVal(key: string, value: string, content: string, ifEmpty?: boolean): string | null {
  const updated: [number, number, string] | string | undefined =
    caml.update(key, value, content, { format: 'content', ifEmpty: ifEmpty === true });
  return (typeof updated === 'string') ? updated : null;
}

// public verbs

/**
 * Read `key`'s value. With `opts.engine`, read ONLY that engine; otherwise try
 * caml first, then fall back to yaml; first defined wins. Undefined when the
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
 * write EVERY engine that declares the key: a key held in BOTH caml and yaml gets
 * both updated (engine config is a generation default, never an update filter).
 * Null when the key is declared in neither engine (or, with `ifEmpty`, already
 * filled). NEVER injects a new attr line.
 */
export function setVal(
  key: string,
  value: string,
  content: string,
  opts?: MutateOpts,
): string | null {
  if (opts?.engine === 'caml') { return camlSetVal(key, value, content, opts.ifEmpty); }
  if (opts?.engine === 'yaml') { return yamlSetVal(key, value, content, { ifEmpty: opts.ifEmpty }); }
  // no engine → write both engines that declare the key (mirrors renameKey): apply
  // caml, then yaml on the accumulated content. Each writer no-ops on an absent key.
  const afterCaml: string | null = camlSetVal(key, value, content, opts?.ifEmpty);
  const base: string = afterCaml ?? content;
  const afterYaml: string | null = yamlSetVal(key, value, base, { ifEmpty: opts?.ifEmpty });
  const result: string = afterYaml ?? base;
  return (result !== content) ? result : null;
}

/** update `key` in ONE engine, only when its value actually changes; null when the
 *  key is absent in that engine OR already equal. The single-engine building block. */
function updateOneEngine(
  key: string,
  value: string,
  content: string,
  engine: AttrEngine,
): string | null {
  const current: string | string[] | undefined = getVal(content, key, { engine });
  if (current === undefined) { return null; }                       // absent; never inject
  if (!Array.isArray(current) && current === value) { return null; } // already equal
  const updated: string | null = setVal(key, value, content, { engine });
  if (updated === null || updated === content) { return null; }      // no effective change
  return updated;
}

/**
 * Write `key`'s value ONLY when it actually changes (save-loop-safe: the
 * "reflect a changed value" verb, with no `ifEmpty` semantics). Null when the key
 * is absent OR the value is already equal (including byte-identical round-trips
 * of caml-typed values like datetimes). With `opts.engine`, compares + writes
 * ONLY that engine; otherwise reflects the change in EVERY declaring engine
 * independently: a key held in BOTH caml and yaml updates each one whose value
 * differs (and returns null only when nothing changed anywhere).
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
 * Rename the `oldKey` token, value preserved. With `opts.engine`, rename ONLY
 * that engine; otherwise rename in BOTH engines present. Returns content
 * (unchanged when no match: string, not null, mirroring caml.renameKey).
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
 * Create-time INITIALIZATION of a note's write-once attrs (the "birth" set:
 * id/ctime/mtime/vtime…). For each DECLARED, BLANK key it fills the value via
 * setVal({ ifEmpty }): format-preserving, in whichever engine the note already uses
 * (auto-detected per key, so it deals with whatever attrs are given). Absent or
 * already-filled keys are skipped. Returns the content with every applicable seed
 * applied (never null; it applies what it can).
 *
 * Engine is auto-detected here: `AttrEngine` is a GENERATION concern (scaffold decides
 * the format of a NEW attr block from pure data), not needed once the attrs exist.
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
 * Change-only OVERWRITE of a note's declared attrs (the save / focus stamp set:
 * mtime, vtime…). For each DECLARED key (blank or filled) it writes the value via
 * setVal: format-preserving, in whichever engine the note already uses (auto-detected
 * per key). Absent keys are skipped (never injects). Null when nothing changed, so a
 * caller never writes a no-op (no save-loop).
 */
export function setAttrs(attrs: Record<string, string>, content: string): string | null {
  let out: string = content;
  for (const [key, value] of Object.entries(attrs)) {
    const next: string | null = setVal(key, value, out);
    if (next !== null) { out = next; }
  }
  return (out !== content) ? out : null;
}
