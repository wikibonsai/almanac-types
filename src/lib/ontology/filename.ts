/** doctype filename text: the characters a prefix, suffix or stem may hold */

import { PLACEHOLDER_TOKENS } from '../gen/placeholder';
import type { DocOpts } from '../types';


/** a doctype field whose text goes into a filename */
type FilenameField = 'prefix' | 'suffix' | 'stem';

/** the doctype fields whose text goes into a filename, in the order DocOpts declares them */
const FILENAME_FIELDS: readonly FilenameField[] = ['prefix', 'suffix', 'stem'];

/** a run of filename characters: none is a line break, `!`, `#`, `:`, `^`, `|`, `[` or `]` */
// copy of @wikibonsai/wikirefs RGX.VALID_CHARS.FILENAME: https://github.com/wikibonsai/wikirefs/blob/main/src/lib/var/regex.ts
export const FILENAME_CHARS: RegExp = /[^\n\r!#:^|[\]]+/i;

/**
 * why a doctype's filename text is not a filename: one reason per field (prefix, suffix, stem)
 * holding a character a filename can't, naming the field, its text and its first such character;
 * placeholder tokens are skipped, since their `:` marks the token; `type` names the doctype, and
 * without one the reason says `the doctype`
 */
export function filenameCharFaults(opts: DocOpts, type?: string): string[] {
  const faults: string[] = [];
  const subject: string = (type === undefined) ? 'the doctype\'s' : `doctype "${type}": its`;
  for (const field of FILENAME_FIELDS) {
    const text: string | undefined = opts[field];
    if (text === undefined) { continue; }
    let plain: string = text;
    for (const token of PLACEHOLDER_TOKENS) { plain = plain.split(token).join(''); }
    for (const char of plain) {
      if (!FILENAME_CHARS.test(char)) {
        faults.push(
          `${subject} ${field} ${JSON.stringify(text)} contains ${JSON.stringify(char)},`
          + ' an invalid filename character',
        );
        break;
      }
    }
  }
  return faults;
}
