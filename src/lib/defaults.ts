import type { DocOptsIndex } from './types';

export const DEFAULT_DOCTYPE_PATH: string = './t.doc.toml';

export const DEFAULT_KIND_OPTS: DocOptsIndex = {
  doc: {
    path: '/',
    color: '#31AF31',
  },
  zombie: {
    emoji: '🧟',
    color: '#00000000',
  },
  template: {
    emoji: '🧩',
    color: '#F8F0E3',
  },
};
