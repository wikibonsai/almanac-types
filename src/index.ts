export {
  loadDocTypesFromString,
  loadAttrTypesFromString,
} from './lib/load';


export {
  DEFAULT_DOCTYPE_PATH,
  DEFAULT_ATTRTYPE_PATH,
  DEFAULT_ID_ALPHABET,
  DEFAULT_ID_SIZE,
} from './lib/const';

export {
  resolve,
} from './lib/resolve';

export {
  actualAttrs,
  project,
} from './lib/ontology';

export {
  isCreatable,
} from './lib/creatable';

export {
  resolveMotif,
  resolveRefMotif,
} from './lib/motif';
export type { Motif, Icon } from './lib/motif';

export {
  isTemplate,
} from './lib/template';

export {
  scaffold,
  splitTemplateAttrs,
} from './lib/scaffold';

export type {
  ScaffoldResult,
  ScaffoldOpts,
  CamlFormat,
} from './lib/scaffold';

export {
  getVal,
  setVal,
  updateVal,
  renameKey,
  seedAttrIfEmpty,
  initAttrs,
} from './lib/attrs';

export type {
  MutateOpts,
  AttrEngine,
} from './lib/attrs';

export {
  stripFrontmatter,
} from './lib/yaml';

export {
  isOpenableUri,
  openAttrKey,
  resolveOpenTarget,
} from './lib/open';
export type { OpenTarget } from './lib/open';

export {
  applyCase,
  formatTitle,
  formatDateTime,
  formatTimestamp,
  generateId,
  compute,
  CREATE_COMPUTES,
} from './lib/compute';
export type { ComputeContext, ComputeOpts } from './lib/compute';

export {
  prefixes,
  suffixes,
  hasAffix,
  addAffixes,
  stripAffixes,
} from './lib/affix';

export {
  padZero,
  convertPlaceholderToRegex,
  fillPlaceholderData,
  fillPlaceholderBody,
} from './lib/placeholder';

export type {
  DocOpts,
  DocOptsIndex,
  DocTypeData,
  AttrType,
  AttrTypeData,
  PlaceholderData,
  Case,
} from './lib/types';

export {
  NODE_TYPE_DEFAULT,
  CASES,
} from './lib/types';

export {
  check,
  validateSyncPairs,
  validateDoctypeAttrs,
  validateInstanceAttrs,
} from './lib/validate';

export type {
  CheckResult,
  CheckMessage,
  CheckOpts,
} from './lib/validate';
