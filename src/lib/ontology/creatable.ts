import * as kernel from '@wikibonsai/kernel-contract';

import type { DocOpts } from '../types';

/**
 * Whether a wikiref target can be CREATED, i.e. hovering/clicking it should offer
 * "click to create" rather than open/preview: zombie and void are creatable, live is not.
 * `doctype` is accepted but ignored.
 */
export function isCreatable(
  state: kernel.Of<typeof kernel.TERM.ABSTRACT.NODE.STATE>,
  doctype?: DocOpts,
): boolean {
  void doctype;
  return state === kernel.TERM.ABSTRACT.NODE.STATE.ZOMBIE
      || state === kernel.TERM.ABSTRACT.NODE.STATE.VOID;
}
