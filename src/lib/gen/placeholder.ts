/** Filename/body placeholder tokens: the `:date` / `:zettel` vocab, fill + regex conversion. */

import type { PlaceholderData } from '../types';
import { DEFAULT_ID_ALPHABET, DEFAULT_ID_SIZE } from '../const';


/**
 * Pad a number with a leading zero if < 10.
 */
export function padZero(num: number): string {
  return (num < 10) ? '0' + num.toString() : num.toString();
}

/**
 * Convert a placeholder string to a regex pattern.
 * Replaces :id, :zettel, :date, :year, :month, :day, :hour, :minute, :second with patterns.
 */
export function convertPlaceholderToRegex(
  str: string,
  kind: 'prefix' | 'suffix',
  idAlphabet: string = DEFAULT_ID_ALPHABET,
  idSize: number = DEFAULT_ID_SIZE,
): RegExp {
  const idPattern: string = '[' + idAlphabet + ']' + '{' + String(idSize) + '}';
  let replacements: string = str.replace(/\./g, '\\.')
                                .replace(/(?::id)/, idPattern)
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
 * Fill placeholder data in a string.
 * Replaces :id, :zettel, :date, :year, :month, :day, :hour, :minute, :second with actual values.
 * (`:zettel` = the 14-digit zettelkasten timestamp `YYYYMMDDHHmmss`, second
 * resolution, so agent-speed note creation doesn't collide within a minute.)
 *
 * @param str - string with placeholders
 * @param data - data object with id and/or date
 */
export function fillPlaceholderData(str: string, data: PlaceholderData = {}): string {
  const now: Date = data.date || new Date();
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
 * Fill BODY placeholders: `:title` plus the date vocab (:zettel :date :year
 * :month :day :hour :minute :second), GLOBALLY: headings and repeated tokens all fill
 * (filenames use fillPlaceholderData, which replaces only the first
 * occurrence). Guards trailing letters (`:titlecase` stays literal) and
 * inserts the title via a replacer fn so `$`-sequences in titles stay
 * verbatim. `:id` is deliberately NOT filled; the durable id is stamped at
 * write-time, into the attr block only.
 */
export function fillPlaceholderBody(body: string, title: string, date: Date = new Date()): string {
  const yyyy: string = String(date.getFullYear());
  const mm: string = padZero(date.getMonth() + 1);
  const dd: string = padZero(date.getDate());
  const hh: string = padZero(date.getHours());
  const min: string = padZero(date.getMinutes());
  const ss: string = padZero(date.getSeconds());
  return body.replace(/:title(?![A-Za-z])/g, (): string => title)
             .replace(/:zettel(?![A-Za-z])/g, `${yyyy}${mm}${dd}${hh}${min}${ss}`)
             .replace(/:second(?![A-Za-z])/g, ss)
             .replace(/:minute(?![A-Za-z])/g, min)
             .replace(/:month(?![A-Za-z])/g, mm)
             .replace(/:hour(?![A-Za-z])/g, hh)
             .replace(/:date(?![A-Za-z])/g, `${yyyy}-${mm}-${dd}`)
             .replace(/:day(?![A-Za-z])/g, dd)
             .replace(/:year(?![A-Za-z])/g, yyyy);
}
