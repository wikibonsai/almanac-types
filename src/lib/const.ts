/** package constants: FILENAME_CHARS and CONST (manifest files, default paths, root doctype) */

/* eslint @typescript-eslint/no-namespace: 0 */

import * as kernel from '@wikibonsai/kernel-contract';
import type * as trug from '@wikibonsai/trug-config';


/** a run of filename characters: none is a line break, `!`, `#`, `:`, `^`, `|`, `[` or `]` */
// copy of @wikibonsai/wikirefs RGX.VALID_CHARS.FILENAME: https://github.com/wikibonsai/wikirefs/blob/main/src/lib/var/regex.ts
export const FILENAME_CHARS: RegExp = /[^\n\r!#:^|[\]]+/i;

/** package constants: manifest filenames, default paths, root doctype */
export namespace CONST {

  /** the manifest filename a new vault writes */
  export const FILE: { ATTRTYPE: string, DOCTYPE: string } = {
    ATTRTYPE: 't.attr.toml',
    DOCTYPE : 't.doc.toml',
  };

  /** the manifests a vault may hold, in resolution order */
  export const FILES: {
    ATTRTYPE: readonly trug.ConfigFile[],
    DOCTYPE: readonly trug.ConfigFile[],
  } = {
    ATTRTYPE: [
      { name: FILE.ATTRTYPE, format: 'toml', ext: '.toml' },
      { name: 't.attr.yaml', format: 'yaml', ext: '.yaml' },
      { name: 't.attr.yml',  format: 'yaml', ext: '.yml' },
    ],
    DOCTYPE: [
      { name: FILE.DOCTYPE, format: 'toml', ext: '.toml' },
      { name: 't.doc.yaml', format: 'yaml', ext: '.yaml' },
      { name: 't.doc.yml',  format: 'yaml', ext: '.yml' },
    ],
  };

  /** default manifest paths and root doctype name */
  export const DEFAULT: {
    PATH: { ATTRTYPE: string, DOCTYPE: string },
    NODETYPE: string,
  } = {
    /** the manifest paths, relative to the vault root */
    PATH: {
      ATTRTYPE: `./${FILE.ATTRTYPE}`,
      DOCTYPE : `./${FILE.DOCTYPE}`,
    },
    /** the root doctype name: the knowtree root and the resolve() fallback */
    NODETYPE: kernel.TERM.MODEL.DOC.$,
  };

}
