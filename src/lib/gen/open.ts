import type { AttrTypeData } from '../types';


/**
 * the attr NAME bound to the `open` behavior (`compute = "open"`), '' when none (NO default); the
 * consumer hands that attr's value, never computed, to the platform opener
 */
export function openAttrKey(attrTypes: AttrTypeData): string {
  const isOpen: (name: string) => boolean =
    (name: string): boolean => attrTypes[name]?.compute === 'open';
  return Object.keys(attrTypes).find(isOpen) ?? '';
}
