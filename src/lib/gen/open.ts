/** The `open` behavior: which attr `compute = "open"` binds. Its value is never computed;
 *  the consumer reads it and hands it to the platform opener. */

import type { AttrTypeData } from '../types';


/** The attr NAME bound to the `open` behavior (`compute = "open"`) in the manifest; '' when
 *  none binds it. The keyword is the vault's choice; there is NO default. */
export function openAttrKey(attrTypes: AttrTypeData): string {
  const isOpen: (name: string) => boolean =
    (name: string): boolean => attrTypes[name]?.compute === 'open';
  return Object.keys(attrTypes).find(isOpen) ?? '';
}
