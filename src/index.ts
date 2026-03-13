export {
  loadDocTypes,
  loadDocTypesFromString,
} from './lib/load';

export {
  DEFAULT_DOCTYPE_PATH,
  DEFAULT_KIND_OPTS,
} from './lib/defaults';

export {
  resolve,
} from './lib/resolve';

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
  PlaceholderData,
} from './lib/types';

export {
  NODE_TYPE_DEFAULT,
} from './lib/types';
