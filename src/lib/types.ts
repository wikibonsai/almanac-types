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
  [key: string]: DocOpts | DocOptsIndex | string | string[] | boolean | undefined;
}

// rel types

export interface RelTypeEntry {
  name: string;
  kind: 'attr' | 'link' | 'ref';
  sync?: string;
  computed?: boolean;
  target?: string;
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
