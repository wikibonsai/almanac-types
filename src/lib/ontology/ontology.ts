/**
 * The dynamic ontology: type inheritance derived from the garden tree. Consumers
 * flatten their tree into a plain parent-map; `project()` derives each doctype's
 * ancestry chain from it, and `actualAttrs()` folds attrs down that chain:
 *
 *   actualAttrs(opts, name, { chain: project(parents, opts)[name] })
 */

import type { DocOpts, DocOptsIndex } from '../types';
import { NODE_TYPE_DEFAULT } from '../const';

/** Candidate semtree node filenames for a doctype, most-specific first: an explicit
 *  `pin` override, else `indexPrefix + name` (the index node, e.g. `i.book`), else the
 *  bare `name` (gardens whose branch nodes aren't index-prefixed). */
function pinCandidates(doctype: string, opts: DocOpts | undefined, indexPrefix: string): string[] {
  return opts?.pin ? [opts.pin] : [indexPrefix + doctype, doctype];
}

/**
 * Project a supplied semtree onto the doctype hierarchy. `parents` is a `nodeFilename ->
 * parentFilename` map of the WHOLE garden tree (the
 * root maps to `''`), and `docTypeOpts` is the flat doctype index (t.doc.toml sections).
 *
 * For each registered doctype it resolves its node (see pinCandidates), walks the tree
 * ancestry, and returns the chain of registered-doctype ancestors (root-most first,
 * self last), walking THROUGH but never including non-doctype intermediate nodes (an
 * index/grouping node between `book` and `scifi` contributes nothing). A doctype with no
 * node in the tree resolves to just itself. The index prefix is the `[index]` doctype's
 * `prefix` (default `i.`).
 */
export function project(
  parents: Record<string, string>,
  docTypeOpts: DocOptsIndex,
): Record<string, string[]> {
  const registered: string[] = Object.keys(docTypeOpts);
  const indexPrefix: string = (docTypeOpts['index'] as { prefix?: string } | undefined)?.prefix || 'i.';

  // any candidate node filename -> its doctype (reverse map, for ancestor lookup)
  const nodeToDoctype: Record<string, string> = {};
  for (const dt of registered)
    for (const cand of pinCandidates(dt, docTypeOpts[dt], indexPrefix))
      nodeToDoctype[cand] = dt;

  const skeleton: Record<string, string[]> = {};
  for (const dt of registered) {
    // the doctype's own node: first candidate present in the tree
    let node: string | undefined;
    for (const cand of pinCandidates(dt, docTypeOpts[dt], indexPrefix)) {
      if (cand in parents) { node = cand; break; }
    }
    if (node === undefined) { skeleton[dt] = [dt]; continue; }   // no tree node → just itself

    // walk parents up, collecting registered-doctype ancestors (root-most first)
    const chain: string[] = [];
    const seen: Set<string> = new Set([node]);
    let cur: string | undefined = parents[node];
    while (cur !== undefined && cur !== '' && !seen.has(cur)) {
      seen.add(cur);
      const ancDoctype: string | undefined = nodeToDoctype[cur];
      if (ancDoctype && !chain.includes(ancDoctype)) chain.unshift(ancDoctype);
      cur = parents[cur];
    }
    chain.push(dt);                                              // self, leaf
    skeleton[dt] = chain;
  }
  return skeleton;
}

/**
 * Resolve a doctype's EFFECTIVE attr schema by additive inheritance up its doctype
 * chain. Without a projected `chain` (from `project()`) it is the root + self. The root
 * type is always first. Each doctype's list APPENDS (deduped, root-most first); a `!attr`
 * entry anywhere in the chain EXCLUDES that attr.
 *
 * @param typeOpts  - the type options index
 * @param name      - the doctype to resolve
 * @param opts.root  - the root type name (default: NODE_TYPE_DEFAULT)
 * @param opts.chain - the projected doctype ancestry (root-most first, incl. name)
 */
export function actualAttrs(
  typeOpts: DocOptsIndex,
  name: string,
  opts?: { root?: string; chain?: string[] },
): string[] {
  const root: string = opts?.root ?? NODE_TYPE_DEFAULT;
  function norm(attrs: string[] | string | undefined): string[] {
    return attrs === undefined ? [] : (Array.isArray(attrs) ? attrs : [attrs]);
  }

  // the inheritance chain, root-most first (root always applies).
  let chain: string[];
  if (opts?.chain && opts.chain.length) {
    chain = opts.chain.includes(root) ? [...opts.chain] : [root, ...opts.chain];
  } else {
    chain = (name === root) ? [name] : [root, name];
  }

  const excluded: Set<string> = new Set();
  for (const link of chain)
    for (const attr of norm(typeOpts?.[link]?.attrs))
      if (attr.startsWith('!')) excluded.add(attr.slice(1));

  const out: string[] = [];
  for (const link of chain) {
    for (const attr of norm(typeOpts?.[link]?.attrs)) {
      if (attr.startsWith('!')) continue;
      if (excluded.has(attr)) continue;
      if (out.includes(attr)) continue;
      out.push(attr);
    }
  }
  return out;
}
