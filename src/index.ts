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
  scaffold,
} from './lib/scaffold';

export type {
  ScaffoldResult,
} from './lib/scaffold';

export {
  applyCase,
  formatTitle,
  formatDateTime,
} from './lib/compute';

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
} from './lib/placeholder';

export type {
  DocOpts,
  DocOptsIndex,
  DocTypeData,
  AttrTypeEntry,
  AttrTypeOpts,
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
  validateTypeOverrides,
  validateTypeTree,
  validateDoctypeAttrs,
} from './lib/validate';

export type {
  CheckResult,
  CheckMessage,
  CheckOpts,
} from './lib/validate';
