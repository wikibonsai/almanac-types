// doctypes

// precedence: prefix > attr > path
export interface DocOpts {
  path?: string;
  attr?: string;
  prefix?: string;
  suffix?: string;
  // a name-generation pattern for the filename STEM (between prefix/suffix): `:zettel`,
  // `:date`, the date vocab, etc. (filled by scaffold's placeholder pass), or a literal.
  // When set, a doc of this type can be created with NO typed name — the whole filename is
  // generated (daily notes, zettel logs): filename = prefix + fill(stem) + suffix.
  stem?: string;
  color?: string;
  template?: string;
  // the doctype's display symbol — an emoji today, eventually custom svg
  icon?: string;
  /** @deprecated Use `icon` instead. */
  emoji?: string;
  root?: string;
  attrs?: string[] | string;
  // explicit semtree node for this doctype (overrides the default `indexPrefix + name`
  // → bare-name resolution used by project()); mirrors `template`.
  pin?: string;
}

export interface DocOptsIndex {
  [key: string]: DocOpts;
}

export interface DocTypeData {
  // flat doctype sections; the hierarchy is projected from a supplied semtree
  // (project() + actualAttrs), not carried here.
  resAttr?: boolean;
  types?: DocOptsIndex;
}

// attrtypes

// how a string is re-cased — for compute values (title), and later attr-key / filename
// casing. Declared per-attr in t.attr.toml via `case`.
export type Case =
  | 'UPPER CASE'
  | 'Title Case'
  | 'Train-Case'
  | 'Macro_Case'
  | 'lower case'
  | 'kebab-case'
  | 'kabob-case'  // deprecated misspelling — accepted as a 'kebab-case' alias
  | 'snake_case'
  | 'camelCase'
  | 'PascalCase'
  | 'none';

/** the case options, in display order (for settings dropdowns).
 *  NB: the legacy 'kabob-case' alias is accepted on input but not offered. */
export const CASES: readonly Case[] = [
  'UPPER CASE', 'Title Case', 'Train-Case', 'Macro_Case', 'lower case',
  'kebab-case', 'snake_case', 'camelCase', 'PascalCase', 'none',
];

// An attr type — keyed by attr NAME in t.attr.toml (the map is the file). `sync` / `case`
// are behavior fields; `compute` binds a behavior; `target` / `color` / `directional`
// are schema/display props (formerly the pulled-out `[name]` override section).
export interface AttrType {
  // the attr's value TYPE — string | wiki | date | timestamp (unions allowed, e.g.
  // "string | wiki"). Drives instance schema validation (validateInstanceAttrs).
  type?: string;
  sync?: string;
  // binds this attr to a compute-FUNCTION (by name) from the function index — e.g.
  // `compute = "created"` stamps a creation timestamp, `compute = "open"` makes the attr's
  // URI OS-openable. Always a function-name string; params ride as sibling keys (typed
  // below — a row is directly assignable as `compute()`'s ComputeOpts) and the function's
  // hook + kind live tendr-core-side.
  // (Design: _roadmap/design--compute-functions.md.)
  compute?: string;
  case?: Case;
  target?: string;
  color?: string;
  directional?: boolean;
  // compute params (sibling keys; mirror compute.ts ComputeOpts):
  /** nanoid custom alphabet (`compute = "id"`); empty/absent → url-safe default. */
  alphabet?: string;
  /** nanoid length (`compute = "id"`); absent → 21. */
  size?: number;
}

/** `t.attr.toml` as a map: attr name → its type. */
export type AttrTypeData = Record<string, AttrType>;

// placeholder

export interface PlaceholderData {
  id?: string;
  date?: Date;
}

export const NODE_TYPE_DEFAULT = 'doc';
