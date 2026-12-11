/** manifest validation: internal-consistency checks over doctype + attrtype data */

import { ID_ATTR, fitsIdFormat, idFormatFault, resolveIdFormat } from '../attr/id';
import { filenameCharFaults } from '../ontology/filename';
import type { DocTypeData, AttrTypeData, AttrType, ResolvedIdFormat } from '../types';

/** one finding: the `rule` it breaks and a readable `message` */
export interface CheckMessage {
  rule: string;
  message: string;
}

/** check's findings, split by severity */
export interface CheckResult {
  errors: CheckMessage[];
  warnings: CheckMessage[];
}

/**
 * check's options: `skip` lists validators to leave out (`sync-pairs`, `id-row`, `filename-char`,
 * `doctype-attrs`)
 */
export interface CheckOpts {
  skip?: string[];
}

function empty(): CheckResult {
  return { errors: [], warnings: [] };
}

function merge(...results: CheckResult[]): CheckResult {
  return {
    errors: results.flatMap((r) => r.errors),
    warnings: results.flatMap((r) => r.warnings),
  };
}

/** for each type with `sync`, check the sync partner exists and syncs back; self-sync is valid */
export function validateSyncPairs(attrData: AttrTypeData): CheckResult {
  const result: CheckResult = empty();
  for (const [name, attr] of Object.entries(attrData)) {
    if (!attr || !attr.sync) continue;
    const target: AttrType | undefined = attrData[attr.sync];
    if (!target) {
      result.errors.push({
        rule: 'sync-pair-missing',
        message: `"${name}" syncs to "${attr.sync}" but "${attr.sync}" does not exist`,
      });
      continue;
    }
    if (target.sync !== name) {
      result.errors.push({
        rule: 'sync-pair-broken',
        message: `"${name}" syncs to "${attr.sync}" `
               + `but "${attr.sync}" syncs to "${target.sync ?? '(nothing)'}" `
               + `instead of "${name}"`,
      });
    }
  }
  return result;
}

/** the keys an attrtype row takes: every AttrType field, which the type holds this map to */
const ATTRTYPE_KEYS: Record<keyof AttrType, true> = {
  type: true,
  sync: true,
  compute: true,
  case: true,
  target: true,
  color: true,
  directional: true,
  alphabet: true,
  size: true,
};

/**
 * error on an id row whose `alphabet` or `size` is not an id format: the reason resolveIdFormat
 * throws with (idFormatFault), as a finding the user can fix; and, when the row computes an id,
 * on each key an attrtype row does not take (`lenght = 4`), since resolveIdFormat reads only the
 * keys it knows and would mint by the default format in silence
 */
export function validateIdRow(attrData: AttrTypeData): CheckResult {
  const result: CheckResult = empty();
  const row: AttrType | undefined = attrData[ID_ATTR];
  if (!row) return result;
  const fault: string | undefined = idFormatFault(row);
  if (fault !== undefined) {
    result.errors.push({ rule: 'id-setting', message: fault });
  }
  if (row.compute === 'id') {
    const known: string = Object.keys(ATTRTYPE_KEYS).join(', ');
    for (const key of Object.keys(row)) {
      if (!Object.prototype.hasOwnProperty.call(ATTRTYPE_KEYS, key)) {
        result.errors.push({
          rule: 'id-row-key',
          message: `id row key ${JSON.stringify(key)} is not one an id row takes: ${known}`,
        });
      }
    }
  }
  return result;
}

/**
 * error on each doctype prefix, suffix or stem holding a character a filename can't, naming the
 * first such character (filenameCharFaults); resolve and scaffold throw on the same text
 */
export function validateFilenameChars(docData: DocTypeData): CheckResult {
  const result: CheckResult = empty();
  if (!docData.types) return result;
  for (const [key, opts] of Object.entries(docData.types)) {
    for (const fault of filenameCharFaults(opts, key)) {
      result.errors.push({ rule: 'filename-char', message: fault });
    }
  }
  return result;
}

/**
 * warn on each attr a doctype's `attrs` names that `attrData` does not define; a bare string
 * names one attr, as actualAttrs and scaffold read it
 */
export function validateDocTypeAttrs(docData: DocTypeData, attrData: AttrTypeData): CheckResult {
  const result: CheckResult = empty();
  const attrNames: Set<string> = new Set(Object.keys(attrData));

  if (!docData.types) return result;

  for (const [key, opts] of Object.entries(docData.types)) {
    const attrs: unknown[] = Array.isArray(opts.attrs)
                           ? opts.attrs
                           : ((typeof opts.attrs === 'string') ? [opts.attrs] : []);
    for (const attr of attrs) {
      // a `!name` entry excludes an inherited attr; the attr it names is the one to look up
      const name: unknown = (typeof attr === 'string' && attr.startsWith('!'))
                          ? attr.slice(1)
                          : attr;
      if (typeof name === 'string' && !attrNames.has(name)) {
        result.warnings.push({
          rule: 'attr-unknown',
          message: `Doctype "${key}" references attr "${name}" which is not in attrtype types`,
        });
      }
    }
  }

  return result;
}

/**
 * validate a note INSTANCE's attrs against its `actualAttrs` schema: a missing attr → warning, a
 * value not matching its declared `type` → error, an id text that does not fit the id row's
 * format (resolveIdFormat) → warning; wiki targets are NOT resolved (shape only)
 *
 * @throws Error when the id row's settings are not an id format (resolveIdFormat)
 */
export function validateInstanceAttrs(
  schema: string[],
  attrData: AttrTypeData,
  noteAttrs: Record<string, unknown>,
): CheckResult {
  const result: CheckResult = empty();
  for (const name of schema) {
    const value: unknown = noteAttrs[name];
    if (value === undefined || value === null || value === '') {
      result.warnings.push({
        rule: 'attr-missing',
        message: `expected attr "${name}" is missing`,
      });
      continue;
    }
    const def: AttrType | undefined = attrData[name];
    if (!def) continue;                           // no attrtype row → nothing to check
    // an id is checked by its text; a typed value is the type check's to report
    if (name === ID_ATTR && typeof value === 'string') {
      const format: ResolvedIdFormat = resolveIdFormat(def);
      if (!fitsIdFormat(value, format)) {
        result.warnings.push({
          rule: 'id-format',
          message: `id "${value}" does not fit the id format:`
                 + ` ${format.size} characters from "${format.alphabet}"`,
        });
      }
    }
    if (!def.type) continue;                      // no declared type → nothing to check
    if (!matchesType(value, def.type)) {
      result.errors.push({
        rule: 'attr-type-mismatch',
        message: `attr "${name}" (${JSON.stringify(value)}) does not match type "${def.type}"`,
      });
    }
  }
  return result;
}

/** whether `value` matches a declared `type`, which may be a union ("string | wiki") */
function matchesType(value: unknown, type: string): boolean {
  return type.split('|')
             .map((t: string): string => t.trim())
             .some((t: string): boolean => matchesOne(value, t));
}

function matchesOne(value: unknown, type: string): boolean {
  switch (type) {
    case 'string':    return typeof value === 'string';
    case 'wiki':      return typeof value === 'string';   // a ref; resolution is downstream
    case 'date':      return typeof value === 'string'
                        && (/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isNaN(Date.parse(value)));
    case 'timestamp': return typeof value === 'string' && !Number.isNaN(Date.parse(value));
    default:          return true;                          // unknown type → don't fail
  }
}

/**
 * run all applicable sub-validators: sync pairs and the id row when `relData` is given, filename
 * chars when `docData` is, doctype attrs when both are; `opts.skip` leaves any out
 */
export function check(
  docData?: DocTypeData,
  relData?: AttrTypeData,
  opts?: CheckOpts,
): CheckResult {
  const skip: Set<string> = new Set(opts?.skip ?? []);
  const results: CheckResult[] = [];

  if (relData) {
    if (!skip.has('sync-pairs'))     results.push(validateSyncPairs(relData));
    if (!skip.has('id-row'))         results.push(validateIdRow(relData));
  }

  if (docData) {
    if (!skip.has('filename-char'))  results.push(validateFilenameChars(docData));
  }

  if (docData && relData) {
    if (!skip.has('doctype-attrs'))  results.push(validateDocTypeAttrs(docData, relData));
  }

  return results.length ? merge(...results) : empty();
}
