import * as kernel from '@wikibonsai/kernel-contract';

import type { DocOpts } from '../types';

/**
 * whether a wikiref target can be CREATED, offering "click to create" over open/preview: zombie
 * and void are creatable, live is not; `doctype` is accepted but ignored
 */
export function isCreatable(
  state: kernel.Of<typeof kernel.TERM.CONCEPT.NODE.STATE>,
  doctype?: DocOpts,
): boolean {
  void doctype;
  return state === kernel.TERM.CONCEPT.NODE.STATE.ZOMBIE
      || state === kernel.TERM.CONCEPT.NODE.STATE.VOID;
}
