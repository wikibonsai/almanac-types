// doctypes

// precedence: prefix > attr > path
export interface DocOpts {
  path?: string;
  attr?: string;
  prefix?: string;
  suffix?: string;
  color?: string;
  template?: string;
  emoji?: string;
  root?: string;
  attrs?: string[] | string;
}

export interface DocOptsIndex {
  [key: string]: DocOpts;
}

export interface DocTypeData {
  type_tree?: string;
  resAttr?: boolean;
  types?: DocOptsIndex;
}

// attrtypes

// how a string is re-cased — for computed values (title), and later attr-key / filename
// casing. Declared per-attr in t.attr.toml via `case`.
export type Case =
  | 'UPPER CASE'
  | 'Title Case'
  | 'Train-Case'
  | 'Macro_Case'
  | 'lower case'
  | 'kabob-case'
  | 'snake_case'
  | 'camelCase'
  | 'PascalCase'
  | 'none';

/** the case options, in display order (for settings dropdowns). */
export const CASES: readonly Case[] = [
  'UPPER CASE', 'Title Case', 'Train-Case', 'Macro_Case', 'lower case',
  'kabob-case', 'snake_case', 'camelCase', 'PascalCase', 'none',
];

// An attr type — keyed by attr NAME in t.attr.toml (the map is the file). `sync` / `case`
// are behavior fields; `computed` binds a behavior; `target` / `color` / `directional`
// are schema/display props (formerly the pulled-out `[name]` override section).
export interface AttrType {
  sync?: string;
  // `true` = an auto-managed value (legacy/generic). A STRING is a behavior-id that BINDS
  // this attr (by its name/key) to a built-in behavior — e.g. `computed = "open"` makes
  // the attr's URI value OS-openable. (Design: computed → behavior-id.)
  computed?: boolean | string;
  case?: Case;
  target?: string;
  color?: string;
  directional?: boolean;
}

/** `t.attr.toml` as a map: attr name → its type. */
export type AttrTypeData = Record<string, AttrType>;

// placeholder

export interface PlaceholderData {
  id?: string;
  date?: Date;
}

export const NODE_TYPE_DEFAULT = 'default';
