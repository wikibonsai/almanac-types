import { customAlphabet, nanoid } from 'nanoid';

import type { Case } from './types';
import { padZero } from './placeholder';

/**
 * Pure value functions for `compute` attrs — whatever derives an attr's value for a given
 * setting (title, later timestamps, etc.). Generic primitives (like `addAffixes` /
 * `fillPlaceholderData`) so every face — app, cli, vscode, ssg — computes identically.
 * The WRITE of the value into content (caml/yaml) and the event orchestration stay out
 * of almanac (caml-mkdn / tendr-core); this module is value-derivation only.
 */

const up = (w: string): string => w.toUpperCase();
const low = (w: string): string => w.toLowerCase();
const cap = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1); // preserve rest (acronyms)

/** re-case a string: split on `-`, `_`, whitespace into words, then rejoin per `Case`. */
export function applyCase(str: string, c: Case): string {
  if (c === 'none') return str;
  const words: string[] = str.split(/[-_\s]+/).filter((w: string): boolean => w.length > 0);
  switch (c) {
    case 'UPPER CASE': return words.map(up).join(' ');
    case 'Title Case': return words.map(cap).join(' ');
    case 'Train-Case': return words.map(cap).join('-');
    case 'Macro_Case': return words.map(up).join('_');
    case 'lower case': return words.map(low).join(' ');
    case 'kebab-case':
    case 'kabob-case': return words.map(low).join('-');
    case 'snake_case': return words.map(low).join('_');
    case 'camelCase':  return words.map((w: string, i: number): string => (i === 0 ? low(w) : cap(w))).join('');
    case 'PascalCase': return words.map(cap).join('');
    default:           return str;
  }
}

/** compute a display `title` from a filename (strips path + `.md`), cased per `Case`. */
export function formatTitle(filename: string, c: Case): string {
  const stem: string = (filename.split('/').pop() ?? filename).replace(/\.md$/i, '');
  return applyCase(stem, c);
}

// ---------------------------------------------------------------- timestamps
// The VALUE function for the `compute` time attrs (ctime / mtime / vtime). Pure: the
// caller supplies the Date (create time, fs mtime, or visit time) — almanac never reads
// the clock (keeps it deterministic + workflow-safe). LOCAL time. The format is a token
// string — declared per-attr in t.attr.toml (soon attr.toml), like `case` for title.

/**
 * Format a Date per a token string — emits a date, a timestamp, or both, granularity
 * chosen by the tokens present. Covers the numeric, zero-padded forms the caml/YAML
 * timestamp reader round-trips (ISO 8601 / RFC 3339 / YAML 1.1):
 *
 *   Tokens (all LOCAL time, zero-padded):
 *     YYYY  4-digit year        MM  month    DD  day
 *     HH    hour (24)           mm  minute   ss  second
 *     SSS   milliseconds (3)    Z   tz offset ±HH:MM   ZZ  tz offset ±HHMM
 *
 *   Any other characters are literal — the separator (`T`, `t`, or space) and delimiters
 *   just pass through. So:
 *     "YYYY-MM-DD"                  → 2020-01-05                (date)
 *     "YYYY-MM-DDTHH:mm:ss"         → 2020-01-05T09:03:07       (timestamp, no tz)
 *     "YYYY-MM-DD HH:mm:ss"         → 2020-01-05 09:03:07       (space-separated, YAML)
 *     "YYYY-MM-DDTHH:mm:ss.SSS"     → 2020-01-05T09:03:07.042   (fractional seconds)
 *     "YYYY-MM-DDTHH:mm:ssZ"        → 2020-01-05T09:03:07+05:00 (RFC 3339, offset)
 *     "MM/DD/YYYY"                  → 01/05/2020                (US date)
 *
 *   Out of scope (would NOT round-trip as a timestamp — the reader is numeric only):
 *   month/day NAMES, 12-hour clock, unpadded single digits, 2-digit year.
 *
 *   `Z`/`ZZ` emit the machine's LOCAL offset (the getters are local) — `+00:00` on a UTC
 *   host — which pins the instant unambiguously; the literal UTC `Z` designator is not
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

// ---------------------------------------------------------------- id
// The VALUE function for the `id` attr (nanoid). UNLIKE the derivations above this is
// GENERATIVE, not a pure derivation — the id attr is write-ONCE (set on create, never
// re-derived), so its non-determinism can't cause a save-loop. `alphabet` empty → nanoid's
// default url-safe alphabet. The hook-binding (fire on `created`) lives in tendr-core; this
// is only the value. (Design: design--compute-functions.md.)

/** generate a fresh unique id — custom `alphabet` (empty → nanoid default) at `size` length. */
export function generateId(opts: { alphabet?: string; size?: number } = {}): string {
  const size: number = opts.size ?? 21;
  const alphabet: string = opts.alphabet ?? '';
  return (alphabet.length > 0) ? customAlphabet(alphabet, size)() : nanoid(size);
}

/** The canonical caml timestamp: `YYYY-MM-DD HH:mm:ss ±HH:MM` (local time +
 *  utc offset) — what the computed timestamp attrs (ctime/mtime/vtime) stamp.
 *  (Migrated from tendr-app's interim.) */
export function formatTimestamp(d: Date = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  const date: string = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time: string = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const offset: number = -d.getTimezoneOffset();
  const sign: string = offset >= 0 ? '+' : '-';
  const offH: string = pad(Math.floor(Math.abs(offset) / 60));
  const offM: string = pad(Math.abs(offset) % 60);
  return `${date} ${time} ${sign}${offH}:${offM}`;
}

// ---------------------------------------------------------------- registry
// The compute-fn REGISTRY: `compute` names (from t.attr.toml rows) → the value fns
// above. This is the dispatch consumers drive instead of hand-wiring per-attr calls —
// the schema decides WHICH attrs get stamped; the caller decides WHEN (hooks — create /
// save / view — stay consumer-side, as does writing the value into content).
// Params ride the attr's ROW as sibling keys (`id = { compute = "id", size = 21 }`) —
// the row object is passed straight through as the fn's opts.

/** The computes whose value seeds at file CREATION, sharing ONE birth instant
 *  (created = modified = viewed at birth — identical stamps, not three clock reads).
 *  `id` is not listed: it seeds at create too, but through the index's durable-id
 *  channel (ensureId), not attr-line seeding. `published` is EXCLUDED — publishing
 *  is its own (future) event. The full hook-bus (which event fires which compute)
 *  is tendr-core's arc; this names just the create set so app + cli can't drift. */
export const CREATE_COMPUTES: readonly string[] = ['created', 'modified', 'viewed'];

/** runtime inputs a compute fn may need; the CALLER supplies them (almanac never
 *  reads the clock — determinism). */
export interface ComputeContext {
  /** the instant to stamp (create time, fs mtime, view time) — required by the
   *  timestamp computes; absent → they return undefined. */
  date?: Date;
}

/** per-attr compute params — the sibling keys a t.attr.toml row may carry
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
 * `undefined` when the name is unknown or the ctx lacks what the fn needs —
 * the caller skips stamping that attr.
 *
 * Registered: `id` (generative, write-once; `opts` = the attr row, so `size` /
 * `alphabet` sibling keys steer nanoid) · `created` / `modified` / `viewed` /
 * `published` (→ `formatTimestamp(ctx.date)`). NOT registered: `open` — an
 * identity-index kind with no create-time value (see design--computed-attrs.md).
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
