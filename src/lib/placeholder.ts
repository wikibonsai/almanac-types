import type { PlaceholderData } from './types';
import { DEFAULT_ID_ALPHABET, DEFAULT_ID_SIZE } from './const';



/**
 * Pad a number with a leading zero if < 10.
 */
export function padZero(num: number): string {
  return (num < 10) ? '0' + num.toString() : num.toString();
}

/**
 * Convert a placeholder string to a regex pattern.
 * Replaces :id, :date, :year, :month, :day, :hour, :minute with patterns.
 */
export function convertPlaceholderToRegex(
  str: string,
  kind: 'prefix' | 'suffix',
  idAlphabet: string = DEFAULT_ID_ALPHABET,
  idSize: number = DEFAULT_ID_SIZE,
): RegExp {
  const idPattern = '[' + idAlphabet + ']' + '{' + String(idSize) + '}';
  let replacements: string = str
    .replace(/\./g, '\\.')
    .replace(/(?::id)/, idPattern)
    .replace(/(?::date)/, '\\d{4}-\\d{2}-\\d{2}')
    .replace(/(?::year)/, '\\d{4}')
    .replace(/(?::month)/, '\\d{2}')
    .replace(/(?::day)/, '\\d{2}')
    .replace(/(?::hour)/, '\\d{2}')
    .replace(/(?::minute)/, '\\d{2}');
  replacements = kind === 'prefix' ? '^' + replacements : replacements;
  replacements = kind === 'suffix' ? replacements + '$' : replacements;
  return new RegExp(replacements);
}

/**
 * Fill placeholder data in a string.
 * Replaces :id, :date, :year, :month, :day, :hour, :minute with actual values.
 *
 * @param str - string with placeholders
 * @param data - data object with id and/or date
 */
export function fillPlaceholderData(str: string, data: PlaceholderData = {}): string {
  const now: Date = data.date || new Date();
  const id: string = data.id || '';
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const hour = now.getHours();
  const minute = now.getMinutes();
  return str
    .replace(/(?::id)/, id)
    .replace(/(?::date)/, year.toString() + '-' + padZero(month) + '-' + padZero(day))
    .replace(/(?::year)/, year.toString())
    .replace(/(?::month)/, padZero(month))
    .replace(/(?::day)/, padZero(day))
    .replace(/(?::hour)/, padZero(hour))
    .replace(/(?::minute)/, padZero(minute));
}

/**
 * Fill BODY placeholders: `:title` plus the date vocab (:date :year :month
 * :day :hour :minute), GLOBALLY — headings and repeated tokens all fill
 * (filenames use fillPlaceholderData, which replaces only the first
 * occurrence). Guards trailing letters (`:titlecase` stays literal) and
 * inserts the title via a replacer fn so `$`-sequences in titles stay
 * verbatim. `:id` is deliberately NOT filled — the durable id is stamped at
 * write-time, into the attr block only.
 */
export function fillPlaceholderBody(body: string, title: string, date: Date = new Date()): string {
  const yyyy: string = String(date.getFullYear());
  const mm: string = padZero(date.getMonth() + 1);
  const dd: string = padZero(date.getDate());
  return body
    .replace(/:title(?![A-Za-z])/g, (): string => title)
    .replace(/:minute(?![A-Za-z])/g, padZero(date.getMinutes()))
    .replace(/:month(?![A-Za-z])/g, mm)
    .replace(/:hour(?![A-Za-z])/g, padZero(date.getHours()))
    .replace(/:date(?![A-Za-z])/g, `${yyyy}-${mm}-${dd}`)
    .replace(/:day(?![A-Za-z])/g, dd)
    .replace(/:year(?![A-Za-z])/g, yyyy);
}
