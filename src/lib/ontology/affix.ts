/** doctype filename affixes: prefix/suffix inspection, application, and stripping */

import type { DocOptsIndex } from '../types';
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
 * @returns `[unfixed, affixed]`: `filename` without that affix, then `filename` as given
 */
export function hasAffix(typeOpts: DocOptsIndex, filename: string): [string, string] {
  const affixedFilename: string = filename;
  let unfixedFilename: string = filename;
  for (const prefix of prefixes(typeOpts)) {
    const hasLiteralPrefix: boolean = filename.indexOf(prefix) === 0;
    const placeholderRegex: RegExp = convertPlaceholderToRegex(prefix, 'prefix');
    if (hasLiteralPrefix || placeholderRegex.test(filename)) {
      unfixedFilename = stripAffixes(filename, prefix, undefined);
      return [unfixedFilename, affixedFilename];
    }
  }
  for (const suffix of suffixes(typeOpts)) {
    const hasLiteralSuffix: boolean = filename.indexOf(suffix) === (filename.length - suffix.length);
    const placeholderRegex: RegExp = convertPlaceholderToRegex(suffix, 'suffix');
    if (hasLiteralSuffix || placeholderRegex.test(filename)) {
      unfixedFilename = stripAffixes(filename, undefined, suffix);
      return [unfixedFilename, affixedFilename];
    }
  }
  return [unfixedFilename, affixedFilename];
}

/** add `prefix` and `suffix` to a filename unless it carries them, literally or as placeholders */
export function addAffixes(
  filename: string,
  prefix: string | undefined,
  suffix: string | undefined,
): string {
  const rgxPrefix: RegExp | undefined = prefix ? convertPlaceholderToRegex(prefix, 'prefix') : undefined;
  const rgxSuffix: RegExp | undefined = suffix ? convertPlaceholderToRegex(suffix, 'suffix') : undefined;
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

/** strip affixes from a filename using placeholder-aware regexes */
export function stripAffixes(
  filename: string,
  prefix: string | undefined,
  suffix: string | undefined,
): string {
  let rgxPrefix: RegExp | undefined;
  let rgxSuffix: RegExp | undefined;
  if (prefix) { rgxPrefix = convertPlaceholderToRegex(prefix, 'prefix'); }
  if (suffix) { rgxSuffix = convertPlaceholderToRegex(suffix, 'suffix'); }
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
