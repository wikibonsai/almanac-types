/**
 * the dynamic ontology: type inheritance derived from the garden tree; `project()` derives each
 * doctype's chain from a parent-map, and `actualAttrs()` folds attrs down that chain:
 *
 *   actualAttrs(opts, name, { chain: project(parents, opts)[name] })
 */

import type { DocOpts, DocOptsIndex } from '../types';
import { CONST } from '../const';

/** where actualAttrs starts and which chain it folds down */
export interface ActualAttrsOpts {
  /** the root doctype, first in every chain; default CONST.DEFAULT.NODETYPE */
  root?: string;
  /** the doctype's chain from `project()`, root-most first, `name` last; default root + `name` */
  chain?: string[];
}

/**
 * candidate knowtree node filenames for a doctype, most-specific first: an explicit `pin`
 * override, else `indexPrefix + name` (the index node, e.g. `i.book`), else the bare `name`
 */
function pinCandidates(doctype: string, opts: DocOpts | undefined, indexPrefix: string): string[] {
  return opts?.pin ? [opts.pin] : [indexPrefix + doctype, doctype];
}

/**
 * project a supplied knowtree onto the doctype hierarchy: each doctype's chain of doctype
 * ancestors, root-most first and self last; a doctype with no node in the tree is just itself
 *
 * `parents` maps `nodeFilename -> parentFilename` over the WHOLE garden tree (the root maps to
 * `''`), and the `index` doctype's prefix (default `i.`) in `docTypeOpts` marks index nodes; the
 * walk goes THROUGH but never includes non-doctype intermediate nodes (an index/grouping node
 * between `book` and `scifi` contributes nothing)
 */
export function project(
  parents: Record<string, string>,
  docTypeOpts: DocOptsIndex,
): Record<string, string[]> {
  const registered: string[] = Object.keys(docTypeOpts);
  const indexOpts: DocOpts | undefined = docTypeOpts['index'];
  const indexPrefix: string = indexOpts?.prefix || 'i.';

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
 * a doctype's EFFECTIVE attr schema down its chain, root (CONST.DEFAULT.NODETYPE) first: each
 * list APPENDS, deduped, and a `!attr` entry anywhere in the chain EXCLUDES that attr
 */
export function actualAttrs(
  typeOpts: DocOptsIndex,
  name: string,
  opts?: ActualAttrsOpts,
): string[] {
  const root: string = opts?.root ?? CONST.DEFAULT.NODETYPE;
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
