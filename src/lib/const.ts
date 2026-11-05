/** Package defaults: manifest paths, generated-id format, and the root doctype name. */

/** doctype manifest filename. */
export const DOCTYPE_FILE         : string = 't.doc.toml';
/** attrtype manifest filename. */
export const ATTRTYPE_FILE        : string = 't.attr.toml';
/** default doctype manifest path. */
export const DEFAULT_DOCTYPE_PATH : string = `./${DOCTYPE_FILE}`;
/** default attrtype manifest path. */
export const DEFAULT_ATTRTYPE_PATH : string = `./${ATTRTYPE_FILE}`;
/** default alphabet for generated ids. */
export const DEFAULT_ID_ALPHABET  : string = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** default generated-id length. */
export const DEFAULT_ID_SIZE      : number = 6;

/** the root/default doctype name: semtree root + resolve() fallback. */
export const NODE_TYPE_DEFAULT    : string = 'doc';

// the canonical Case display-list (its Case union TYPE lives in ./types)
