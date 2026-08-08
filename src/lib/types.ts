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

// reltypes

// how a string is re-cased — for computed values (title), and later attr-key / filename
// casing. Declared per-attr in t.rel.toml (soon attr.toml) via `case`.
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

export interface RelTypeEntry {
  name: string;
  kind: 'attr' | 'link' | 'ref';
  sync?: string;
  // `true` = an auto-managed value (legacy/generic). A STRING is a behavior-id that BINDS
  // this attr (by its `name`, the user's chosen keyword) to a built-in behavior — e.g.
  // `computed = "open"` makes the attr's URI value OS-openable. (Design: computed → behavior-id.)
  computed?: boolean | string;
  target?: string;
  case?: Case;
}

export interface RelTypeOpts {
  color?: string;
  directional?: boolean;
}

export interface RelTypeData {
  types?: RelTypeEntry[];
  [key: string]: RelTypeEntry[] | RelTypeOpts | undefined;
}

// placeholder

export interface PlaceholderData {
  id?: string;
  date?: Date;
}

export const NODE_TYPE_DEFAULT = 'default';
