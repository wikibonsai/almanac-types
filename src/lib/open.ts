/**
 * "Open attr" behavior — the DATA side of opening a file/URL from an attr value: the
 * value-openability predicate, which attr binds the `open` behavior, and resolving a note's
 * open target from its raw content. Engine-transparent (caml OR yaml). The render-side
 * affordance + the actual OS-open stay with the consumer.
 */

import { getVal } from './attrs';
import type { AttrTypeData } from './types';

// explicit scheme so a vault-relative href or a bare wikiref is never mistaken for an
// OS-open target. file = local/media, http(s) = web, mailto = mail.
const OPENABLE_URI: RegExp = /^(?:file|https?|mailto):/i;

/** whether a value is an OS-openable URI (explicit scheme). */
export function isOpenableUri(value: string): boolean {
  return OPENABLE_URI.test(value.trim());
}

/** A note's resolved OPEN target: the OS-openable URL and the attr key it came from. */
export interface OpenTarget {
  key: string;
  url: string;
}

/** The attr NAME bound to the `open` behavior (`compute = "open"`) in the attr-type manifest;
 *  '' when none binds it. The keyword is the vault's choice — there is NO default. */
export function openAttrKey(attrTypes: AttrTypeData): string {
  return Object.keys(attrTypes).find((name: string): boolean => attrTypes[name]?.compute === 'open') ?? '';
}

/**
 * Resolve a note's OPEN target from its RAW content, engine-transparent (caml OR yaml): find
 * the attr bound to the `open` behavior, read its value via getVal, and return { key, url }
 * when the value is an OS-openable URI (the first openable one, if the attr holds a list).
 * Null when no attr binds open, the note doesn't carry it, or the value isn't openable. Pure
 * data — no DOM, no rendered HTML; the consumer owns the click affordance and hands `url` to
 * the platform opener.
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
