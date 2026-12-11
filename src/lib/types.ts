/** shared almanac types: doctype/attrtype manifest shapes, placeholder data, id format, findings */

import type * as twine from '@wikibonsai/twine-utils';

// doctypes

/** a doctype's settings; match precedence: prefix > attr > path */
export interface DocOpts {
  path?: string;
  attr?: string;
  prefix?: string;
  suffix?: string;
  /**
   * filename pattern between prefix and suffix (`:zettel`, `:date`, the date vocab, or a literal);
   * when set, a doc of this type needs no typed name (daily notes, zettel logs)
   */
  stem?: string;
  color?: string;
  template?: string;
  /** the doctype's display symbol: an emoji */
  icon?: string;
  root?: string;
  attrs?: string[] | string;
  /** this doctype's knowtree node, in place of project()'s `indexPrefix + name`, then bare name */
  pin?: string;
}

/** doctype name → its settings */
export interface DocOptsIndex {
  [key: string]: DocOpts;
}

/**
 * a parsed doctype manifest: flat doctype sections; the hierarchy is projected from a supplied
 * knowtree (project() + actualAttrs), not carried here
 */
export interface DocTypeData {
  /** whether any doctype sets `attr` */
  resAttr?: boolean;
  types?: DocOptsIndex;
  /**
   * what the loader dropped and reported: each doctype key DocOpts does not declare, each top
   * level key that holds no table, or the whole manifest when it is not a map
   */
  warnings?: CheckMessage[];
}

// attrtypes

/**
 * one attr's settings, keyed by attr name in t.attr.toml; `sync`, `case` and `compute` set
 * behavior, `target`, `color` and `directional` set schema and display
 */
export interface AttrType {
  /** the value type: string, wiki, date or timestamp, or a union like "string | wiki" */
  type?: string;
  sync?: string;
  /**
   * a compute fn name from DEFAULT_COMPUTES, or `open` to make the attr's URI OS-openable; params
   * ride as sibling keys, so a row is directly a ComputeOpts
   */
  compute?: string;
  case?: twine.Case;
  target?: string;
  color?: string;
  directional?: boolean;
  /** nanoid custom alphabet (`compute = "id"`); absent or empty → ID_ALPHABET */
  alphabet?: string;
  /** nanoid length (`compute = "id"`); absent → ID_SIZE */
  size?: number;
}

/** `t.attr.toml` as a map: attr name → its type */
export type AttrTypeData = Record<string, AttrType>;

// placeholder

/** values for filename placeholders: `id` fills `:id`, `date` (default now) the date vocab */
export interface PlaceholderData {
  id?: string;
  date?: Date;
}

// ids

/**
 * an id's format settings, as the id attrtype row carries them; resolveIdFormat fills what is
 * absent with ID_ALPHABET and ID_SIZE
 */
export interface IdFormat {
  /** the characters an id draws from: filename characters, at least 2 distinct; empty is absent */
  alphabet?: string;
  /** the id's length, 1 to 128 */
  size?: number;
}

/** a complete id format, as resolveIdFormat gives it: an id is `size` characters from `alphabet` */
export interface ResolvedIdFormat {
  alphabet: string;
  size: number;
}

// findings

/** one finding: the `rule` it breaks and a readable `message` */
export interface CheckMessage {
  rule: string;
  message: string;
}
