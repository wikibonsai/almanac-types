/** doctype filename affixes: prefix/suffix inspection, application, and stripping */

import type { DocOptsIndex, IdFormat } from '../types';
import { convertPlaceholderToRegex } from '../gen/placeholder';


/** the prefixes the doctypes in `typeOpts` declare */
export function prefixes(typeOpts: DocOptsIndex): string[] {
  return Object.values(typeOpts)
               .filter((opts) => opts.prefix)
               .map((opts) => opts.prefix as string);
}

/** the suffixes the doctypes in `typeOpts` declare */
export function suffixes(typeOpts: DocOptsIndex): string[] {
  return Object.values(typeOpts)
               .filter((opts) => opts.suffix)
               .map((opts) => opts.suffix as string);
}

/**
 * check if a filename has a doctype affix: the first matching prefix, else suffix
 *
 * `idFormat` is the id row's settings a `:id` placeholder matches by (resolveIdFormat; absent,
 * the default format)
 *
 * @returns `[unfixed, affixed]`: `filename` without that affix, then `filename` as given
 */
export function hasAffix(
  typeOpts: DocOptsIndex,
  filename: string,
  idFormat?: IdFormat,
): [string, string] {
  const affixedFilename: string = filename;
  let unfixedFilename: string = filename;
  for (const prefix of prefixes(typeOpts)) {
    const hasLiteralPrefix: boolean = filename.indexOf(prefix) === 0;
    const placeholderRegex: RegExp = convertPlaceholderToRegex(prefix, 'prefix', idFormat);
    if (hasLiteralPrefix || placeholderRegex.test(filename)) {
      unfixedFilename = stripAffixes(filename, prefix, undefined, idFormat);
      return [unfixedFilename, affixedFilename];
    }
  }
  for (const suffix of suffixes(typeOpts)) {
    const suffixStart: number = filename.length - suffix.length;
    const hasLiteralSuffix: boolean = filename.indexOf(suffix) === suffixStart;
    const placeholderRegex: RegExp = convertPlaceholderToRegex(suffix, 'suffix', idFormat);
    if (hasLiteralSuffix || placeholderRegex.test(filename)) {
      unfixedFilename = stripAffixes(filename, undefined, suffix, idFormat);
      return [unfixedFilename, affixedFilename];
    }
  }
  return [unfixedFilename, affixedFilename];
}

/**
 * add `prefix` and `suffix` to a filename unless it carries them, literally or as placeholders
 *
 * `idFormat` is the id row's settings a `:id` placeholder matches by (resolveIdFormat; absent,
 * the default format)
 */
export function addAffixes(
  filename: string,
  prefix: string | undefined,
  suffix: string | undefined,
  idFormat?: IdFormat,
): string {
  const rgxPrefix: RegExp | undefined =
    prefix ? convertPlaceholderToRegex(prefix, 'prefix', idFormat) : undefined;
  const rgxSuffix: RegExp | undefined =
    suffix ? convertPlaceholderToRegex(suffix, 'suffix', idFormat) : undefined;
  const hasPrefix: boolean = ((prefix !== undefined) && (
    filename.indexOf(prefix) === 0 || (rgxPrefix !== undefined && rgxPrefix.test(filename))
  ));
  const hasSuffix: boolean = ((suffix !== undefined) && (
    (filename.indexOf(suffix) > 0 && filename.indexOf(suffix) === (filename.length - suffix.length))
    || (rgxSuffix !== undefined && rgxSuffix.test(filename))
  ));
  let affixedFilename: string = filename;
  if ((prefix !== undefined) && !hasPrefix) {
    affixedFilename = prefix + affixedFilename;
  }
  if ((suffix !== undefined) && !hasSuffix) {
    affixedFilename = affixedFilename + suffix;
  }
  return affixedFilename;
}

/**
 * strip affixes from a filename using placeholder-aware regexes
 *
 * `idFormat` is the id row's settings a `:id` placeholder matches by (resolveIdFormat; absent,
 * the default format)
 */
export function stripAffixes(
  filename: string,
  prefix: string | undefined,
  suffix: string | undefined,
  idFormat?: IdFormat,
): string {
  let rgxPrefix: RegExp | undefined;
  let rgxSuffix: RegExp | undefined;
  if (prefix) { rgxPrefix = convertPlaceholderToRegex(prefix, 'prefix', idFormat); }
  if (suffix) { rgxSuffix = convertPlaceholderToRegex(suffix, 'suffix', idFormat); }
  const hasPrefix: boolean = ((prefix !== undefined) && (
    filename.indexOf(prefix) === 0 || (rgxPrefix !== undefined && rgxPrefix.test(filename))
  ));
  const hasSuffix: boolean = ((suffix !== undefined) && (
    (filename.indexOf(suffix) > 0 && filename.indexOf(suffix) === (filename.length - suffix.length))
    || (rgxSuffix !== undefined && rgxSuffix.test(filename))
  ));
  let unfixedFilename: string = filename;
  if (rgxPrefix !== undefined && hasPrefix) {
    unfixedFilename = unfixedFilename.replace(rgxPrefix, '');
  }
  if (rgxSuffix !== undefined && hasSuffix) {
    unfixedFilename = unfixedFilename.replace(rgxSuffix, '');
  }
  return unfixedFilename;
}
