import type { DocTypeData, AttrTypeData, AttrType } from './types';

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
 * Types referenced in `type_tree` should have matching flat sections.
 * Flat sections that don't appear in `type_tree` → warning.
 * HTML comment nodes are skipped.
 */
export function validateTypeTree(docData: DocTypeData): CheckResult {
  const result: CheckResult = empty();
  const tree: string | undefined = docData.type_tree;
  if (!tree) return result;

  // Parse type names from the semtree string (indented lines)
  const treeNames = new Set<string>();
  for (const line of tree.split('\n')) {
    const trimmed: string = line.trim();
    if (!trimmed) continue;
    // Skip HTML comments
    if (trimmed.startsWith('<!--') || trimmed.startsWith('-->') || trimmed.includes('<!--')) continue;
    treeNames.add(trimmed);
  }

  // Type sections from the nested types object
  const sectionNames: Set<string> = new Set<string>(
    docData.types ? Object.keys(docData.types) : []
  );

  // Tree refs without flat sections
  for (const name of treeNames) {
    if (!sectionNames.has(name)) {
      result.warnings.push({
        rule: 'tree-missing-section',
        message: `"${name}" appears in type_tree but has no matching section`,
      });
    }
  }

  // Flat sections not in tree
  for (const name of sectionNames) {
    if (!treeNames.has(name)) {
      result.warnings.push({
        rule: 'section-orphan',
        message: `Section [${name}] is not referenced in type_tree`,
      });
    }
  }

  return result;
}

/**
 * Attrs listed in doctype definitions should exist as types in relData.
 */
export function validateDoctypeAttrs(docData: DocTypeData, attrData: AttrTypeData): CheckResult {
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

  if (docData) {
    if (!skip.has('type-tree'))      results.push(validateTypeTree(docData));
  }

  if (docData && relData) {
    if (!skip.has('doctype-attrs'))  results.push(validateDoctypeAttrs(docData, relData));
  }

  return results.length ? merge(...results) : empty();
}
