/**
 * `compute` attrs: attrs bound to a built-in behavior via `compute = "…"` in t.attr.toml.
 * Derivations (timestamps, id) produce a value the caller stamps; `open` resolves an
 * existing value. Writing values into content and deciding when to run (create / save /
 * view) stay with the caller.
 */
import { customAlphabet, nanoid } from 'nanoid';

import { padZero } from './placeholder';
import { getVal } from '../attr/attrs';
import { DEFAULT_ATTRTYPES } from '../../default/defaults';
import type { AttrTypeData } from '../types';

// types

/** runtime inputs a compute fn may need; the CALLER supplies them (almanac never
 *  reads the clock). */
export interface ComputeContext {
  /** the instant to stamp; the timestamp computes return undefined without it. */
  date?: Date;
}

/** per-attr params: the sibling keys a t.attr.toml row may carry
 *  (`id = { compute = "id", size = 21 }`). All optional, so a row IS the opts. */
export interface ComputeOpts {
  /** nanoid alphabet (id); empty/absent → nanoid's url-safe default. */
  alphabet?: string;
  /** nanoid length (id); absent → ID_SIZE. */
  size?: number;
}

/** a compute fn: ctx + the row's params → the value, or undefined when the ctx lacks
 *  what it needs. */
export type ComputeFn = (ctx: ComputeContext, opts?: ComputeOpts) => string | undefined;

// timestamps

/**
 * Format a Date per a token string, all LOCAL time and zero-padded:
 * `YYYY` `MM` `DD` `HH` `mm` `ss` `SSS`, plus `Z` (±HH:MM) and `ZZ` (±HHMM) for the
 * machine's utc offset. Other characters pass through, so `"YYYY-MM-DDTHH:mm:ssZ"` →
 * `2020-01-05T09:03:07+05:00`. Numeric forms only: they round-trip through the
 * caml/yaml timestamp reader (ISO 8601 / RFC 3339 / YAML 1.1).
 */
export function formatDateTime(date: Date, format: string): string {
  const offMin: number = -date.getTimezoneOffset();  // minutes EAST of utc
  const offSign: string = (offMin >= 0) ? '+' : '-';
  const offAbs: number = Math.abs(offMin);
  const offHH: string = padZero(Math.floor(offAbs / 60));
  const offMM: string = padZero(offAbs % 60);
  return format.replace(/YYYY/g, String(date.getFullYear()))
               .replace(/SSS/g, String(date.getMilliseconds()).padStart(3, '0'))
               .replace(/MM/g, padZero(date.getMonth() + 1))
               .replace(/DD/g, padZero(date.getDate()))
               .replace(/HH/g, padZero(date.getHours()))
               .replace(/mm/g, padZero(date.getMinutes()))
               .replace(/ss/g, padZero(date.getSeconds()))
               .replace(/ZZ/g, `${offSign}${offHH}${offMM}`)  // before Z, so ZZ isn't eaten as two Z
               .replace(/Z/g, `${offSign}${offHH}:${offMM}`);
}

/** The canonical caml timestamp, `YYYY-MM-DD HH:mm:ss ±HH:MM`: what the timestamp
 *  computes (ctime / mtime / vtime) stamp. */
export function formatTimestamp(d: Date = new Date()): string {
  return formatDateTime(d, 'YYYY-MM-DD HH:mm:ss Z');
}

// id

/** the attr key the durable node id persists under. */
export const ID_ATTR: string = 'id';
/** default nanoid alphabet for consumers' id settings. */
export const ID_ALPHABET: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
/** default nanoid size. */
export const ID_SIZE: number = 21;

/** custom `alphabet` (empty → nanoid default) at `size` length. */
export function generateId(opts: { alphabet?: string; size?: number } = {}): string {
  const size: number = opts.size ?? ID_SIZE;
  const alphabet: string = opts.alphabet ?? '';
  return (alphabet.length > 0) ? customAlphabet(alphabet, size)() : nanoid(size);
}

// open (behavior)

// `compute = "open"` RESOLVES an existing value instead of deriving one: find the attr
// bound to `open` and hand back its OS-openable URL (caml or yaml). The OS-open itself
// stays consumer-side.

const OPENABLE_URI: RegExp = /^(?:file|https?|mailto):/i;

/** whether a value is an OS-openable URI (explicit scheme: file / http(s) / mailto). */
export function isOpenableUri(value: string): boolean {
  return OPENABLE_URI.test(value.trim());
}

/** A note's resolved OPEN target: the OS-openable URL and the attr key it came from. */
export interface OpenTarget {
  key: string;
  url: string;
}

/** The attr NAME bound to the `open` behavior (`compute = "open"`) in the manifest; '' when
 *  none binds it. The keyword is the vault's choice; there is NO default. */
export function openAttrKey(attrTypes: AttrTypeData): string {
  const isOpen: (name: string) => boolean =
    (name: string): boolean => attrTypes[name]?.compute === 'open';
  return Object.keys(attrTypes).find(isOpen) ?? '';
}

/**
 * Resolve a note's OPEN target from its RAW content: find the attr bound to `open`, read its
 * value via getVal, and return { key, url } when it's an OS-openable URI (the first openable
 * one if the attr holds a list). Null when no attr binds open, the note doesn't carry it, or
 * the value isn't openable. Pure data (no DOM); the consumer hands `url` to the platform opener.
 */
export function resolveOpenTarget(content: string, attrTypes: AttrTypeData): OpenTarget | null {
  const key: string = openAttrKey(attrTypes);
  if (!key) { return null; }
  const value: string | string[] | undefined = getVal(content, key);
  const url: string | undefined = Array.isArray(value)
                                 ? value.find((v: string): boolean => isOpenableUri(v))
                                 : value;
  return (typeof url === 'string' && isOpenableUri(url)) ? { key, url } : null;
}

// registry

function computeTimestamp(ctx: ComputeContext): string | undefined {
  if (!ctx.date) { return undefined; }
  if (isNaN(ctx.date.getTime())) {
    throw new Error('compute: invalid date');
  }
  return formatTimestamp(ctx.date);
}

function computeId(_ctx: ComputeContext, opts?: ComputeOpts): string {
  // rows come from user toml, so junk params (`size = "12"`) are possible
  const size: number | undefined = (typeof opts?.size === 'number') ? opts.size : undefined;
  const alphabet: string | undefined =
    (typeof opts?.alphabet === 'string') ? opts.alphabet : undefined;
  return generateId({ alphabet, size });
}

/**
 * The built-in computes, name → fn. Register more by passing an extended map
 * (`{ ...DEFAULT_COMPUTES, name: fn }`) to `compute()`.
 */
export const DEFAULT_COMPUTES: Readonly<Record<string, ComputeFn>> = {
  created: computeTimestamp,
  modified: computeTimestamp,
  viewed: computeTimestamp,
  published: computeTimestamp,
  id: computeId,
};

/**
 * The values for every attr row whose compute is in `computes`, each computed off the
 * one `ctx`. The registry passed IS the selection: `DEFAULT_COMPUTES` runs them all, a
 * create path passes `{ created, modified, viewed }`, a save path `{ modified }`. A fn
 * that lacks what it needs (no `ctx.date`) skips its row. Empty `attrTypes` (an
 * unconfigured vault) → almanac's default attr types.
 */
export function compute(
  attrTypes: AttrTypeData,
  ctx: ComputeContext,
  computes: Readonly<Record<string, ComputeFn>> = DEFAULT_COMPUTES,
): Record<string, string> {
  const rows: AttrTypeData = (Object.keys(attrTypes).length > 0) ? attrTypes : DEFAULT_ATTRTYPES;
  const values: Record<string, string> = {};
  for (const [key, row] of Object.entries(rows)) {
    const name: string | undefined = row?.compute;
    if (!name || !Object.prototype.hasOwnProperty.call(computes, name)) { continue; }
    const value: string | undefined = computes[name](ctx, row);
    if (value !== undefined) { values[key] = value; }
  }
  return values;
}
