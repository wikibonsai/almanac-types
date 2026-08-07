export {
  loadDocTypesFromString,
  loadRelTypesFromString,
} from './lib/load';


export {
  DEFAULT_DOCTYPE_PATH,
  DEFAULT_RELTYPE_PATH,
  DEFAULT_ID_ALPHABET,
  DEFAULT_ID_SIZE,
} from './lib/const';

export {
  DEFAULT_DOC_TOML,
  DEFAULT_REL_TOML,
  DEFAULT_DOCTYPES,
  DEFAULT_RELTYPES,
} from './lib/defaults';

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
  RelTypeEntry,
  RelTypeOpts,
  RelTypeData,
  PlaceholderData,
} from './lib/types';

export {
  NODE_TYPE_DEFAULT,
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
