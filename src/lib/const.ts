/* eslint @typescript-eslint/no-namespace: 0 */

/** Package defaults: manifest filenames, default paths, generated-id format, and the root
 *  doctype name. */

import * as kernel from '@wikibonsai/kernel-contract';
import type * as trug from '@wikibonsai/trug-config';

export namespace CONST {

  /** the manifest filename a new vault writes. */
  export const FILE: { ATTRTYPE: string, DOCTYPE: string } = {
    ATTRTYPE: 't.attr.toml',
    DOCTYPE : 't.doc.toml',
  };

  /** the manifests a vault may hold, in resolution order. */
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

  export const DEFAULT: {
    PATH: { ATTRTYPE: string, DOCTYPE: string },
    ID: { ALPHABET: string, SIZE: number },
    NODETYPE: string,
  } = {
    /** the manifest paths, relative to the vault root. */
    PATH: {
      ATTRTYPE: `./${FILE.ATTRTYPE}`,
      DOCTYPE : `./${FILE.DOCTYPE}`,
    },
    /** the alphabet and length of a generated id. */
    ID: {
      ALPHABET: 'abcdefghijklmnopqrstuvwxyz0123456789',
      SIZE    : 6,
    },
    /** the root doctype name: the semtree root and the resolve() fallback. */
    NODETYPE: kernel.TERM.BRIDGE.DOC.$,
  };

}
