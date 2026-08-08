import type { DocTypeData, AttrTypeData, AttrTypeEntry } from './types';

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
export function validateSyncPairs(relData: AttrTypeData): CheckResult {
  const result: CheckResult = empty();
  const types: AttrTypeEntry[] = relData.types ?? [];
  const byName: Map<string, AttrTypeEntry> = new Map<string, AttrTypeEntry>();
  for (const t of types) {
    byName.set(t.name, t);
  }
  for (const t of types) {
    if (!t.sync) continue;
    const target: AttrTypeEntry | undefined = byName.get(t.sync);
    if (!target) {
      result.errors.push({
        rule: 'sync-pair-missing',
        message: `"${t.name}" syncs to "${t.sync}" but "${t.sync}" does not exist in types`,
      });
      continue;
    }
    if (target.sync !== t.name) {
      result.errors.push({
        rule: 'sync-pair-broken',
        message: `"${t.name}" syncs to "${t.sync}" but "${t.sync}" syncs to "${target.sync ?? '(nothing)'}" instead of "${t.name}"`,
      });
    }
  }
  return result;
}

/**
 * Named sections (keys other than `types`) should reference a name in the `types` array.
 */
export function validateTypeOverrides(relData: AttrTypeData): CheckResult {
  const result: CheckResult = empty();
  const typeNames: Set<string> = new Set((relData.types ?? []).map((t) => t.name));
  for (const key of Object.keys(relData)) {
    if (key === 'types') continue;
    if (!typeNames.has(key)) {
      result.warnings.push({
        rule: 'override-orphan',
        message: `Named section [${key}] does not match any type in the types array`,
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
export function validateDoctypeAttrs(docData: DocTypeData, relData: AttrTypeData): CheckResult {
  const result: CheckResult = empty();
  const relTypeNames: Set<string> = new Set((relData.types ?? []).map((t) => t.name));

  if (!docData.types) return result;

  for (const [key, opts] of Object.entries(docData.types)) {
    const attrs: unknown = opts.attrs;
    if (!attrs || !Array.isArray(attrs)) continue;
    for (const attr of attrs) {
      if (typeof attr === 'string' && !relTypeNames.has(attr)) {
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
    if (!skip.has('type-overrides')) results.push(validateTypeOverrides(relData));
  }

  if (docData) {
    if (!skip.has('type-tree'))      results.push(validateTypeTree(docData));
  }

  if (docData && relData) {
    if (!skip.has('doctype-attrs'))  results.push(validateDoctypeAttrs(docData, relData));
  }

  return results.length ? merge(...results) : empty();
}
