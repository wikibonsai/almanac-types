/** filename/body placeholder tokens: the `:date` / `:zettel` vocab, fill + regex conversion */

import * as twine from '@wikibonsai/twine-utils';

import { resolveIdFormat } from '../attr/id';
import type { IdFormat, PlaceholderData, ResolvedIdFormat } from '../types';


/** the filename placeholder tokens; the `:` marks a token, so it is not text the filename holds */
export const PLACEHOLDER_TOKENS: readonly string[] =
  [':id', ':zettel', ':date', ':year', ':month', ':day', ':hour', ':minute', ':second'];

/** pad a number with a leading zero if < 10 */
export function padZero(num: number): string {
  return (num < 10) ? '0' + num.toString() : num.toString();
}

/**
 * convert a placeholder string to a regex: :id, :zettel, :date, :year, :month, :day, :hour,
 * :minute and :second become patterns, and `kind` anchors it at the start or the end
 *
 * `:id` matches the format `idFormat` resolves to (resolveIdFormat: ID_ALPHABET at ID_SIZE when
 * it sets neither)
 */
export function convertPlaceholderToRegex(
  str: string,
  kind: 'prefix' | 'suffix',
  idFormat?: IdFormat,
): RegExp {
  const format: ResolvedIdFormat = resolveIdFormat(idFormat);
  // inside a character class, `\`, `]`, `^` and `-` are the characters that need escaping
  const idClass: string = format.alphabet.replace(/[\\\]^-]/g, '\\$&');
  const idPattern: string = '[' + idClass + ']' + '{' + String(format.size) + '}';
  // the text around the tokens matches as written, regex characters included
  const literal: string = twine.escapeRegex(str);
  let replacements: string = literal.replace(/(?::id)/, idPattern)
                                    .replace(/(?::zettel)/, '\\d{14}(?!\\d)')
                                    .replace(/(?::date)/, '\\d{4}-\\d{2}-\\d{2}')
                                    .replace(/(?::year)/, '\\d{4}')
                                    .replace(/(?::month)/, '\\d{2}')
                                    .replace(/(?::day)/, '\\d{2}')
                                    .replace(/(?::hour)/, '\\d{2}')
                                    .replace(/(?::minute)/, '\\d{2}')
                                    .replace(/(?::second)/, '\\d{2}');
  replacements = kind === 'prefix' ? '^' + replacements : replacements;
  replacements = kind === 'suffix' ? replacements + '$' : replacements;
  return new RegExp(replacements);
}

/**
 * fill :id, :zettel, :date, :year, :month, :day, :hour, :minute and :second in `str` from `data`
 * (date default now); `:zettel` = the 14-digit zettelkasten timestamp `YYYYMMDDHHmmss`
 *
 * @throws Error when `data.date` is an invalid date
 */
export function fillPlaceholderData(str: string, data: PlaceholderData = {}): string {
  const now: Date = data.date || new Date();
  if (isNaN(now.getTime())) {
    throw new Error('fillPlaceholderData: invalid date');
  }
  const id: string = data.id || '';
  const year: number = now.getFullYear();
  const month: number = now.getMonth() + 1;
  const day: number = now.getDate();
  const hour: number = now.getHours();
  const minute: number = now.getMinutes();
  const second: number = now.getSeconds();
  const zettel: string = year.toString() + padZero(month) + padZero(day)
                       + padZero(hour) + padZero(minute) + padZero(second);
  return str.replace(/(?::id)/, id)
            .replace(/(?::zettel)/, zettel)
            .replace(/(?::date)/, year.toString() + '-' + padZero(month) + '-' + padZero(day))
            .replace(/(?::year)/, year.toString())
            .replace(/(?::month)/, padZero(month))
            .replace(/(?::day)/, padZero(day))
            .replace(/(?::hour)/, padZero(hour))
            .replace(/(?::minute)/, padZero(minute))
            .replace(/(?::second)/, padZero(second));
}

/**
 * fill BODY placeholders GLOBALLY: `:title` (verbatim, `$` included) plus the date vocab, with
 * `:titlecase` left literal; `:id` is NOT filled: the write layer stamps it in the attr block
 *
 * headings and repeated tokens all fill (filenames use fillPlaceholderData, which replaces only
 * the first occurrence)
 *
 * @throws Error when `date` is an invalid date
 */
export function fillPlaceholderBody(body: string, title: string, date: Date = new Date()): string {
  if (isNaN(date.getTime())) {
    throw new Error('fillPlaceholderBody: invalid date');
  }
  const yyyy: string = String(date.getFullYear());
  const mm: string = padZero(date.getMonth() + 1);
  const dd: string = padZero(date.getDate());
  const hh: string = padZero(date.getHours());
  const min: string = padZero(date.getMinutes());
  const ss: string = padZero(date.getSeconds());
  // the title fills last, so a token inside the title stays as written
  return body.replace(/:zettel(?![A-Za-z])/g, `${yyyy}${mm}${dd}${hh}${min}${ss}`)
             .replace(/:second(?![A-Za-z])/g, ss)
             .replace(/:minute(?![A-Za-z])/g, min)
             .replace(/:month(?![A-Za-z])/g, mm)
             .replace(/:hour(?![A-Za-z])/g, hh)
             .replace(/:date(?![A-Za-z])/g, `${yyyy}-${mm}-${dd}`)
             .replace(/:day(?![A-Za-z])/g, dd)
             .replace(/:year(?![A-Za-z])/g, yyyy)
             .replace(/:title(?![A-Za-z])/g, (): string => title);
}
