/** @wikibonsai/almanac-types: the public barrel for the type-system API (browser-safe; the /node entry adds the fs-read defaults). */

export {
  loadDocTypesFromString,
  loadAttrTypesFromString,
} from './lib/schema/load';


export {
  DOCTYPE_FILE,
  ATTRTYPE_FILE,
  DOCTYPE_FILES,
  ATTRTYPE_FILES,
  DEFAULT_DOCTYPE_PATH,
  DEFAULT_ATTRTYPE_PATH,
  DEFAULT_ID_ALPHABET,
  DEFAULT_ID_SIZE,
  NODE_TYPE_DEFAULT,
} from './lib/const';

export {
  resolve,
} from './lib/ontology/resolve';

export {
  actualAttrs,
  project,
} from './lib/ontology/ontology';

export {
  isCreatable,
} from './lib/ontology/creatable';

export {
  resolveMotif,
  resolveRefMotif,
} from './lib/ontology/motif';
export type { Motif, Icon } from './lib/ontology/motif';

export {
  isTemplate,
} from './lib/gen/template';

export {
  scaffold,
  splitTemplateAttrs,
} from './lib/gen/scaffold';

export type {
  ScaffoldResult,
  ScaffoldOpts,
  CamlFormat,
  AttrValue,
} from './lib/gen/scaffold';

export {
  getVal,
  setVal,
  updateVal,
  renameKey,
  initAttrs,
  setAttrs,
  readAttrs,
} from './lib/attr/attrs';

export type {
  MutateOpts,
  AttrPlanes,
  AttrReadError,
} from './lib/attr/attrs';

export {
  checkID,
  injectId,
} from './lib/attr/id';

export type { CheckIdResult } from './lib/attr/id';

export {
  splitFrontmatter,
  stripFrontmatter,
  frontmatterText,
} from './lib/attr/yaml';

export {
  strip,
  blankAttrs,
  splitMkdnContent,
} from './lib/attr/strip';

export {
  ID_ATTR,
  ID_ALPHABET,
  ID_SIZE,
  formatDateTime,
  formatTimestamp,
  generateId,
  compute,
  DEFAULT_COMPUTES,
  isOpenableUri,
  openAttrKey,
  resolveOpenTarget,
} from './lib/gen/compute';
export type {
  ComputeContext,
  ComputeFn,
  ComputeOpts,
  OpenTarget,
} from './lib/gen/compute';

export {
  prefixes,
  suffixes,
  hasAffix,
  addAffixes,
  stripAffixes,
} from './lib/ontology/affix';

export {
  padZero,
  convertPlaceholderToRegex,
  fillPlaceholderData,
  fillPlaceholderBody,
} from './lib/gen/placeholder';

export type {
  DocOpts,
  DocOptsIndex,
  DocTypeData,
  AttrType,
  AttrTypeData,
  PlaceholderData,
} from './lib/types';

export {
  check,
  validateSyncPairs,
  validateDoctypeAttrs,
  validateInstanceAttrs,
} from './lib/schema/validate';

export type {
  CheckResult,
  CheckMessage,
  CheckOpts,
} from './lib/schema/validate';

// default type manifests: generated from default/*.toml at build time (no runtime fs)
export {
  DEFAULT_DOC_TOML,
  DEFAULT_ATTR_TOML,
  DEFAULT_DOCTYPES,
  DEFAULT_ATTRTYPES,
} from './default/defaults';
