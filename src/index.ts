/** public surface; no filesystem dependency */

export {
  loadDocTypesFromString,
  loadAttrTypesFromString,
} from './lib/schema/load';

export {
  CONST,
} from './lib/const';

export {
  resolve,
} from './lib/ontology/resolve';
export type {
  ResolveOpts,
} from './lib/ontology/resolve';

export {
  actualAttrs,
  project,
} from './lib/ontology/inherit';
export type {
  ActualAttrsOpts,
} from './lib/ontology/inherit';

export {
  isCreatable,
} from './lib/ontology/creatable';

export {
  resolveMotif,
  resolveRefMotif,
} from './lib/ontology/motif';
export type {
  Motif,
  Icon,
} from './lib/ontology/motif';

export {
  isTemplate,
} from './lib/gen/template';

export {
  scaffold,
} from './lib/gen/scaffold';

export type {
  ScaffoldResult,
  ScaffoldOpts,
} from './lib/gen/scaffold';

export {
  loadAttrs,
} from './lib/attr/load';

export type {
  AttrLoadPayload,
  AttrLoadError,
} from './lib/attr/load';

export {
  dumpAttrs,
} from './lib/attr/dump';

export type {
  DumpAttrsOpts,
  CamlFormat,
  AttrValue,
} from './lib/attr/dump';

export {
  getVal,
  setVal,
  updateVal,
  renameKey,
  mergeKey,
  initAttrs,
  setAttrs,
} from './lib/attr/mutations';

export type {
  MutateOpts,
} from './lib/attr/mutations';

export {
  ID_ATTR,
  ID_ALPHABET,
  ID_SIZE,
  resolveIdFormat,
  fitsIdFormat,
  generateId,
  checkID,
  injectId,
} from './lib/attr/id';

export type { CheckIdResult } from './lib/attr/id';

export {
  blankAttrs,
  splitAttrs,
} from './lib/attr/split';

export {
  formatDateTime,
  formatTimestamp,
} from './lib/gen/timestamp';

export {
  compute,
  DEFAULT_COMPUTES,
} from './lib/gen/compute';
export type {
  ComputeContext,
  ComputeFn,
  ComputeOpts,
} from './lib/gen/compute';

export {
  openAttrKey,
} from './lib/gen/open';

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
  IdFormat,
  ResolvedIdFormat,
} from './lib/types';

export {
  check,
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
