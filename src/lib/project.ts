/**
 * The semtree -> doctype-ancestry projection (the almanac<-semtree contract's
 * data handoff): consumers flatten their garden tree into a plain parent-map;
 * almanac derives the type-inheritance chains from it — no semtree/caudex
 * dependency in either direction.
 */

import type { DocOpts, DocOptsIndex } from './types';

/** Candidate semtree node filenames for a doctype, most-specific first: an explicit
 *  `node` override, else `indexPrefix + name` (the index node, e.g. `i.book`), else the
 *  bare `name` (gardens whose branch nodes aren't index-prefixed). */
function nodeCandidates(doctype: string, opts: DocOpts | undefined, indexPrefix: string): string[] {
  return opts?.node ? [opts.node] : [indexPrefix + doctype, doctype];
}

/**
 * Project a supplied semtree onto the doctype hierarchy. `parents` is a `nodeFilename ->
 * parentFilename` map of the WHOLE garden tree (the core builds it from the semtree; the
 * root maps to `''`), and `docTypeOpts` is the flat doctype index (t.doc.toml sections).
 *
 * For each registered doctype it resolves its node (see nodeCandidates), walks the tree
 * ancestry, and returns the chain of registered-doctype ancestors — root-most first,
 * self last — walking THROUGH but never including non-doctype intermediate nodes (an
 * index/grouping node between `book` and `scifi` contributes nothing). A doctype with no
 * node in the tree resolves to just itself. The index prefix is the `[index]` doctype's
 * `prefix` (default `i.`).
 *
 * The almanac<-semtree contract's projection: the core supplies the tree + caches this
 * skeleton, then feeds each doctype's chain to `actualAttrs`. almanac reads only a
 * plain parent-map — no semtree-package dependency, no index/caudex dependency.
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
    for (const cand of nodeCandidates(dt, docTypeOpts[dt], indexPrefix))
      nodeToDoctype[cand] = dt;

  const skeleton: Record<string, string[]> = {};
  for (const dt of registered) {
    // the doctype's own node — first candidate present in the tree
    let node: string | undefined;
    for (const cand of nodeCandidates(dt, docTypeOpts[dt], indexPrefix)) {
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
