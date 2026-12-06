/** The `open` behavior: which attr `compute = "open"` binds, and the OS-openable URL a note's
 *  open attr holds. The consumer hands that URL to the platform opener. */

import { getVal } from '../attr/mutations';
import type { AttrTypeData } from '../types';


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
