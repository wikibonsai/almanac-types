/** timestamp formatting: a Date as the numeric text the caml/yaml timestamp reader reads back */

import { padZero } from './placeholder';


/**
 * format a Date per a token string, all LOCAL time and zero-padded: `YYYY` `MM` `DD` `HH` `mm`
 * `ss` `SSS`, plus `Z` (±HH:MM) and `ZZ` (±HHMM) for the utc offset; other characters pass through
 *
 * `"YYYY-MM-DDTHH:mm:ssZ"` → `2020-01-05T09:03:07+05:00`; numeric forms only: they round-trip
 * through the caml/yaml timestamp reader (ISO 8601 / RFC 3339 / YAML 1.1)
 *
 * @throws Error when `date` is an invalid date
 */
export function formatDateTime(date: Date, format: string): string {
  if (isNaN(date.getTime())) {
    throw new Error('formatDateTime: invalid date');
  }
  const offMin: number = -date.getTimezoneOffset();  // minutes EAST of utc
  const offSign: string = (offMin >= 0) ? '+' : '-';
  const offAbs: number = Math.abs(offMin);
  const offHH: string = padZero(Math.floor(offAbs / 60));
  const offMM: string = padZero(offAbs % 60);
  return format.replace(/YYYY/g, String(date.getFullYear()))
               .replace(/SSS/g, String(date.getMilliseconds()).padStart(3, '0'))
               .replace(/MM/g, padZero(date.getMonth() + 1))
               .replace(/DD/g, padZero(date.getDate()))
               .replace(/HH/g, padZero(date.getHours()))
               .replace(/mm/g, padZero(date.getMinutes()))
               .replace(/ss/g, padZero(date.getSeconds()))
               .replace(/ZZ/g, `${offSign}${offHH}${offMM}`)  // before Z, so ZZ isn't eaten as two Z
               .replace(/Z/g, `${offSign}${offHH}:${offMM}`);
}

/**
 * the canonical caml timestamp, `YYYY-MM-DD HH:mm:ss ±HH:MM`, of `d` (default now): what the
 * timestamp computes (ctime / mtime / vtime) stamp
 */
export function formatTimestamp(d: Date = new Date()): string {
  return formatDateTime(d, 'YYYY-MM-DD HH:mm:ss Z');
}
