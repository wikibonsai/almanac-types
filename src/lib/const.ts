export const DEFAULT_DOCTYPE_PATH : string = './t.doc.toml';
export const DEFAULT_ATTRTYPE_PATH : string = './t.attr.toml';
// default ID format
export const DEFAULT_ID_ALPHABET  : string = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const DEFAULT_ID_SIZE      : number = 6;

// the root/default doctype name — semtree root + resolve() fallback
export const NODE_TYPE_DEFAULT    : string = 'doc';

// the canonical Case display-list (its Case union TYPE lives in ./types)
export { CASES } from '@wikibonsai/twine-utils';
