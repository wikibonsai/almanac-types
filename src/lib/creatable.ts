import type { NodeState } from 'caudex';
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
 * `NodeState` comes from `caudex` (caudex owns the docstate vocabulary; it computes
 * it via `state()`) so almanac does not re-declare it — the drift this hardening
 * pass retires. `import type` erases at runtime, so no caudex engine is pulled.
 * See design--wikiref-hardening.md.
 */
export function isCreatable(state: NodeState, doctype?: DocOpts): boolean {
  void doctype; // v0: reserved for v2 doctype-aware policy
  return state === 'zombie' || state === 'void';
}
