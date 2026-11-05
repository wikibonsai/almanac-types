/**
 * Handling for `compute` attrs: attrs bound to a built-in behavior via `compute = "…"`.
 * Two kinds live here: value DERIVATION (title / timestamps / id: pure fns the caller
 * stamps) and the `open` behavior's RESOLUTION (find the bound attr, read its value, hand
 * back an OS-openable URL). Generic primitives so every face (app, cli, vscode, ssg)
 * handles compute attrs identically. The WRITE of derived values into content (caml/yaml)
 * and the event orchestration stay out of almanac (@wikibonsai/caml / tendr-core).
 */
import { customAlphabet, nanoid } from 'nanoid';

import { padZero } from './placeholder';
import { getVal } from '../attr/attrs';
import type { AttrTypeData } from '../types';

// case conversion lives in @wikibonsai/twine-utils (the one canonical Case engine);
// re-exported so almanac's compute API surface is unchanged.

// timestamps

// The VALUE function for the `compute` time attrs (ctime / mtime / vtime). Pure: the
// caller supplies the Date (create time, fs mtime, or visit time); almanac never reads
// the clock (keeps it deterministic + workflow-safe). LOCAL time. The format is a token
// string, declared per-attr in t.attr.toml (soon attr.toml), like `case` for title.

/**
 * Format a Date per a token string: emits a date, a timestamp, or both, granularity
 * chosen by the tokens present. Covers the numeric, zero-padded forms the caml/YAML
 * timestamp reader round-trips (ISO 8601 / RFC 3339 / YAML 1.1):
 *
 *   Tokens (all LOCAL time, zero-padded):
 *     YYYY  4-digit year        MM  month    DD  day
 *     HH    hour (24)           mm  minute   ss  second
 *     SSS   milliseconds (3)    Z   tz offset ±HH:MM   ZZ  tz offset ±HHMM
 *
 *   Any other characters are literal; the separator (`T`, `t`, or space) and delimiters
 *   just pass through. So:
 *     "YYYY-MM-DD"                  → 2020-01-05                (date)
 *     "YYYY-MM-DDTHH:mm:ss"         → 2020-01-05T09:03:07       (timestamp, no tz)
 *     "YYYY-MM-DD HH:mm:ss"         → 2020-01-05 09:03:07       (space-separated, YAML)
 *     "YYYY-MM-DDTHH:mm:ss.SSS"     → 2020-01-05T09:03:07.042   (fractional seconds)
 *     "YYYY-MM-DDTHH:mm:ssZ"        → 2020-01-05T09:03:07+05:00 (RFC 3339, offset)
 *     "MM/DD/YYYY"                  → 01/05/2020                (US date)
 *
 *   Out of scope (would NOT round-trip as a timestamp; the reader is numeric only):
 *   month/day NAMES, 12-hour clock, unpadded single digits, 2-digit year.
 *
 *   `Z`/`ZZ` emit the machine's LOCAL offset (the getters are local), `+00:00` on a UTC
 *   host, which pins the instant unambiguously; the literal UTC `Z` designator is not
 *   emitted (it would misrepresent a local wall-clock).
 */
export function formatDateTime(date: Date, format: string): string {
  const offMin: number = -date.getTimezoneOffset();  // minutes EAST of UTC (getTimezoneOffset is inverted)
  const offSign: string = (offMin >= 0) ? '+' : '-';
  const offAbs: number = Math.abs(offMin);
  const offHH: string = padZero(Math.floor(offAbs / 60));
  const offMM: string = padZero(offAbs % 60);
  return format
    .replace(/YYYY/g, String(date.getFullYear()))
    .replace(/SSS/g, String(date.getMilliseconds()).padStart(3, '0'))
    .replace(/MM/g, padZero(date.getMonth() + 1))
    .replace(/DD/g, padZero(date.getDate()))
    .replace(/HH/g, padZero(date.getHours()))
    .replace(/mm/g, padZero(date.getMinutes()))
    .replace(/ss/g, padZero(date.getSeconds()))
    .replace(/ZZ/g, `${offSign}${offHH}${offMM}`)  // before Z, so ZZ isn't eaten as two Z
    .replace(/Z/g, `${offSign}${offHH}:${offMM}`);
}

// id

/** the frontmatter attr key the durable node id persists under (read on scan, written on create). */
export const ID_ATTR: string = 'id';
/** default nanoid alphabet for generated content/node ids (the alphabet consumers' id settings default to). */
export const ID_ALPHABET: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
/** default nanoid size for generated content/node ids. */
export const ID_SIZE: number = 21;

// The VALUE function for the `id` attr (nanoid). UNLIKE the derivations above this is
// GENERATIVE, not a pure derivation: the id attr is write-ONCE (set on create, never
// re-derived), so its non-determinism can't cause a save-loop. `alphabet` empty → nanoid's
// default url-safe alphabet. The hook-binding (fire on `created`) lives in tendr-core; this
// is only the value. (Design: design--compute-functions.md.)

/** generate a fresh unique id: custom `alphabet` (empty → nanoid default) at `size` length. */
export function generateId(opts: { alphabet?: string; size?: number } = {}): string {
  const size: number = opts.size ?? 21;
  const alphabet: string = opts.alphabet ?? '';
  return (alphabet.length > 0) ? customAlphabet(alphabet, size)() : nanoid(size);
}

/** The canonical caml timestamp: `YYYY-MM-DD HH:mm:ss ±HH:MM` (local time +
 *  utc offset): what the computed timestamp attrs (ctime/mtime/vtime) stamp. */
export function formatTimestamp(d: Date = new Date()): string {
  function pad(n: number): string { return String(n).padStart(2, '0'); }
  const date: string = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time: string = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const offset: number = -d.getTimezoneOffset();
  const sign: string = offset >= 0 ? '+' : '-';
  const offH: string = pad(Math.floor(Math.abs(offset) / 60));
  const offM: string = pad(Math.abs(offset) % 60);
  return `${date} ${time} ${sign}${offH}:${offM}`;
}

// registry

// The compute-fn REGISTRY: `compute` names (from t.attr.toml rows) → the value fns
// above. This is the dispatch consumers drive instead of hand-wiring per-attr calls:
// the schema decides WHICH attrs get stamped; the caller decides WHEN (the create /
// save / view hooks stay consumer-side, as does writing the value into content).
// Params ride the attr's ROW as sibling keys (`id = { compute = "id", size = 21 }`);
// the row object is passed straight through as the fn's opts.

/** The computes whose value seeds at file CREATION, sharing ONE birth instant
 *  (created = modified = viewed at birth: identical stamps, not three clock reads).
 *  `id` is not listed: it seeds at create too, but through the index's durable-id
 *  channel (ensureId), not attr-line seeding. `published` is EXCLUDED: publishing
 *  is its own (future) event. The full hook-bus (which event fires which compute)
 *  is tendr-core's arc; this names just the create set so app + cli can't drift. */
export const CREATE_COMPUTES: readonly string[] = ['created', 'modified', 'viewed'];

/** runtime inputs a compute fn may need; the CALLER supplies them (almanac never
 *  reads the clock; determinism). */
export interface ComputeContext {
  /** the instant to stamp (create time, fs mtime, view time); required by the
   *  timestamp computes; absent → they return undefined. */
  date?: Date;
}

/** per-attr compute params: the sibling keys a t.attr.toml row may carry
 *  (`id = { compute = "id", size = 21, alphabet = "…" }`). All optional, so an
 *  `AttrType` row is directly assignable: the row IS the opts. */
export interface ComputeOpts {
  /** nanoid custom alphabet (id); empty/absent → nanoid's url-safe default. */
  alphabet?: string;
  /** nanoid length (id); absent → 21. */
  size?: number;
}

/**
 * Dispatch a `compute` name to its value fn. Returns the computed value, or
 * `undefined` when the name is unknown or the ctx lacks what the fn needs;
 * the caller skips stamping that attr.
 *
 * Registered: `id` (generative, write-once; `opts` = the attr row, so `size` /
 * `alphabet` sibling keys steer nanoid) · `created` / `modified` / `viewed` /
 * `published` (→ `formatTimestamp(ctx.date)`). NOT registered: `open`, which RESOLVES an
 * existing value rather than deriving one (see openAttrKey / resolveOpenTarget below).
 */
export function compute(
  name: string,
  ctx: ComputeContext,
  opts?: ComputeOpts,
): string | undefined {
  switch (name) {
    case 'id': {
      // guards stay: rows come from user TOML, so junk (`size = "12"`) is possible
      const size: number | undefined = (typeof opts?.size === 'number') ? opts.size : undefined;
      const alphabet: string | undefined = (typeof opts?.alphabet === 'string') ? opts.alphabet : undefined;
      return generateId({ alphabet, size });
    }
    case 'created':
    case 'modified':
    case 'viewed':
    case 'published':
      return ctx.date ? formatTimestamp(ctx.date) : undefined;
    default:
      return undefined;
  }
}

// open (behavior)

// `open` is a compute-bound behavior (`compute = "open"`) that, unlike the derivations above,
// RESOLVES an existing attr value rather than producing one: given the manifest + a note's raw
// content, find the attr bound to `open` and hand back its OS-openable URL. Engine-transparent
// (caml OR yaml). The render-side affordance + the actual OS-open stay consumer-side.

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
  return Object.keys(attrTypes).find((name: string): boolean => attrTypes[name]?.compute === 'open') ?? '';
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
