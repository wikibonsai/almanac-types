import type { NODE } from '@wikibonsai/kernel-contract';
import type { DocOpts } from './types';

/**
 * Whether a wikiref target can be CREATED — i.e. hovering/clicking it should offer
 * "click to create" rather than open/preview. The one predicate every ref surface
 * (and the app's descriptor) branches on for zombie/void behaviour.
 *
 * v0 (hardening pass): state-only, behaviour-preserving — zombie|void are creatable,
 * live is not. The `doctype` param is accepted but IGNORED; it is the seam for later
 * doctype-aware policy (v2 dynamic-ontology: a per-doctype `creatable = false` knob,
 * DOCKIND template-prefix gates) added without a signature break.
 *
 * The state vocabulary (`NODE.STATE`) comes straight from `@wikibonsai/kernel-contract` —
 * the single, declaration-only source — so almanac neither re-declares it nor routes it
 * through caudex. `import type` erases at runtime, so no engine is pulled.
 * See design--wikiref-hardening.md.
 */
export function isCreatable(state: NODE.STATE, doctype?: DocOpts): boolean {
  void doctype; // v0: reserved for v2 doctype-aware policy
  return state === 'zombie' || state === 'void';
}
