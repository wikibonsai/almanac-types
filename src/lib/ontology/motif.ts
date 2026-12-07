/** node + reftype presentation (Motif): the color/icon/class cascade every surface applies */

import * as kernel from '@wikibonsai/kernel-contract';

import type { DocOpts, DocOptsIndex, AttrType, AttrTypeData } from '../types';
import { CONST } from '../const';

/** the doctype's display symbol */
export type Icon = { emoji: string } | { url: string };

/** a node's resolved presentation: cascade classes + config-declared color/icon + zombie flag */
export interface Motif {
  /** state/kind/type cascade classes (wb-state-- / wb-kind-- / wb-type--) */
  classes: string[];
  /** config-declared doctype color (undefined → class/theme fallback) */
  color?: string;
  /** doctype-only display symbol */
  icon?: Icon;
  /** zombie dimming */
  muted: boolean;
}

/**
 * resolve a node's Motif via the cascade state ⊃ kind ⊃ type: zombie mutes, media gets its kind
 * class, else the doctype's color/icon from `docTypeOpts`; `type` is ALREADY resolved (`resolve`)
 */
export function resolveMotif(
  node: {
    state: kernel.Of<typeof kernel.TERM.CONCEPT.NODE.STATE>;
    kind?: kernel.Of<typeof kernel.TERM.CONCEPT.NODE.KIND>;
    type?: string;
  },
  docTypeOpts?: DocOptsIndex,
): Motif {
  if (node.state === kernel.TERM.CONCEPT.NODE.STATE.ZOMBIE) {
    return { classes: ['wb-state--zombie'], muted: true };
  }
  if (node.kind === kernel.TERM.CONCEPT.NODE.KIND.MEDIA) {
    return { classes: ['wb-kind--media'], muted: false };
  }
  const doctype: string = node.type || CONST.DEFAULT.NODETYPE;
  const cfg: DocOpts | undefined = docTypeOpts?.[doctype];
  // the base default class (`wb-type--doc`) is a guaranteed fallback (the type-tier twin
  // of the always-present `wb-state--zombie` / `wb-kind--media` classes), so an unstyled or
  // unconfigured doctype still gets the default doc appearance. A specific doctype layers
  // its own class on top (its CSS rule wins when declared).
  const base: string = `wb-type--${CONST.DEFAULT.NODETYPE}`;
  const classes: string[] = doctype === CONST.DEFAULT.NODETYPE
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
 * the Motif of a wiki TYPE-TOKEN (`:type::`, an attr key, a linktype): class `wb-reftype--<name>`
 * plus its t.attr.toml `color`; NEVER an icon, never muted
 *
 * an uncolored reftype simply matches no color rule and keeps its surface's default (syntax) color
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
