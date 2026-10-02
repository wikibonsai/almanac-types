/** Node + reftype presentation (Motif): the color/icon/class cascade every surface applies. */

import * as kernel from '@wikibonsai/kernel-contract';

import type { DocOpts, DocOptsIndex, AttrType, AttrTypeData } from '../types';
import { NODE_TYPE_DEFAULT } from '../const';

// The doctype's display symbol: an emoji today, a custom svg/url later (discriminated
// so consumers narrow on the shape, not a magic string).
export type Icon = { emoji: string } | { url: string };

/**
 * Motif is a node's resolved presentation: the cascade classes + the config-declared
 * color/icon + the zombie dim flag. The ONE shape every surface (tree dot, editor token,
 * hover, link chips, graph) applies, so "what color/icon is this node?" is answered once
 * here instead of re-derived per surface.
 */
export interface Motif {
  classes: string[];   // state/kind/type cascade classes (wb-state-- / wb-kind-- / wb-type--)
  color?: string;      // config-declared doctype color (undefined → class/theme fallback)
  icon?: Icon;         // doctype-only display symbol
  muted: boolean;      // zombie dimming
}

/**
 * Resolve a node's Motif via the priority cascade state ⊃ kind ⊃ type:
 *   zombie → muted grey            (short-circuit; docstate precedes doctype)
 *   media  → media kind class      (short-circuit)
 *   doc    → the resolved doctype's { color, icon } from t.doc.toml
 *
 * `type` is the ALREADY-RESOLVED doctype (via `resolveDocType`: prefix > attr > path);
 * `docTypeOpts` is the t.doc.toml map so color/icon read from config. Pure; the twin of
 * `isCreatable` in almanac's node-derivation family (given a node, derive X).
 */
export function resolveMotif(
  node: { state: kernel.NODE.STATE; kind?: kernel.NODE.KIND; type?: string },
  docTypeOpts?: DocOptsIndex,
): Motif {
  if (node.state === kernel.NODE.STATE.ZOMBIE) {
    return { classes: ['wb-state--zombie'], muted: true };
  }
  if (node.kind === kernel.NODE.KIND.MEDIA) {
    return { classes: ['wb-kind--media'], muted: false };
  }
  const doctype: string = node.type || NODE_TYPE_DEFAULT;
  const cfg: DocOpts | undefined = docTypeOpts?.[doctype];
  // the base default class (`wb-type--doc`) is a guaranteed fallback (the type-tier twin
  // of the always-present `wb-state--zombie` / `wb-kind--media` classes), so an unstyled or
  // unconfigured doctype still gets the default doc appearance. A specific doctype layers
  // its own class on top (its CSS rule wins when declared).
  const base: string = `wb-type--${NODE_TYPE_DEFAULT}`;
  const classes: string[] = doctype === NODE_TYPE_DEFAULT
    ? [base]
    : [base, `wb-type--${doctype}`];
  return {
    classes,
    color: cfg?.color,
    icon: cfg?.icon ? { emoji: cfg.icon } : undefined,
    muted: false,
  };
}

/**
 * resolveRefMotif is the reftype twin of resolveMotif, for a wiki TYPE-TOKEN (`:type::`,
 * an attr key, a linktype). Color-only: a reftype carries a `color` in t.attr.toml but
 * NEVER an icon (icon is doctype-only), and there is no state/kind cascade: a type token
 * has no zombie/media tier, so it is never muted. The class carries the reftype NAME
 * (mirroring resolveMotif's raw `wb-type--<doctype>`); an uncolored reftype simply matches
 * no color rule and keeps its surface's default (syntax) color.
 */
export function resolveRefMotif(
  reftype: string,
  attrTypeOpts?: AttrTypeData,
): Motif {
  const cfg: AttrType | undefined = attrTypeOpts?.[reftype];
  return {
    classes: [`wb-reftype--${reftype}`],
    color: cfg?.color,
    muted: false,
  };
}
