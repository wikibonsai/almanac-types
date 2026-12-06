/** Manifest validation: internal-consistency checks over doctype + attrtype data. */

import type { DocTypeData, AttrTypeData, AttrType } from '../types';

export interface CheckMessage {
  rule: string;
  message: string;
}

export interface CheckResult {
  errors: CheckMessage[];
  warnings: CheckMessage[];
}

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

/**
 * For each type with `sync`, check the sync partner exists and syncs back.
 * Self-sync (synonym→synonym) is valid.
 */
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
        message: `"${name}" syncs to "${attr.sync}" but "${attr.sync}" syncs to "${target.sync ?? '(nothing)'}" instead of "${name}"`,
      });
    }
  }
  return result;
}

/**
 * Attrs listed in doctype definitions should exist as types in relData.
 */
export function validateDocTypeAttrs(docData: DocTypeData, attrData: AttrTypeData): CheckResult {
  const result: CheckResult = empty();
  const attrNames: Set<string> = new Set(Object.keys(attrData));

  if (!docData.types) return result;

  for (const [key, opts] of Object.entries(docData.types)) {
    const attrs: unknown = opts.attrs;
    if (!attrs || !Array.isArray(attrs)) continue;
    for (const attr of attrs) {
      if (typeof attr === 'string' && !attrNames.has(attr)) {
        result.warnings.push({
          rule: 'attr-unknown',
          message: `Doctype "${key}" references attr "${attr}" which is not in attrtype types`,
        });
      }
    }
  }

  return result;
}

/**
 * Validate a note INSTANCE's attrs against its doctype's effective schema (from
 * `actualAttrs`) + the attrtype definitions. An expected attr that is missing →
 * warning; a present attr whose value doesn't match the declared `type` → error.
 *
 * Value checks are basic (per-`type` format) and extensible. Wiki-REFERENCE resolution
 * (does the target actually exist) is intentionally NOT here; that needs the index and
 * is a consumer concern; almanac validates shape/format only.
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
    if (!def || !def.type) continue;              // no declared type → nothing to check
    if (!matchesType(value, def.type)) {
      result.errors.push({
        rule: 'attr-type-mismatch',
        message: `attr "${name}" (${JSON.stringify(value)}) does not match type "${def.type}"`,
      });
    }
  }
  return result;
}

// A declared `type` may be a union ("string | wiki"); match any member.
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
 * Runs all applicable sub-validators.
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
  }

  if (docData && relData) {
    if (!skip.has('doctype-attrs'))  results.push(validateDocTypeAttrs(docData, relData));
  }

  return results.length ? merge(...results) : empty();
}
