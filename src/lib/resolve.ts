import type { DocOpts, DocOptsIndex } from './types';
import { NODE_TYPE_DEFAULT } from './types';
import { convertPlaceholderToRegex } from './placeholder';


/**
 * Resolve a filename to a type name.
 * Precedence: prefix > attr > path
 *
 * @param typeOpts - the type options index (not including kinds)
 * @param filename - the filename to resolve (without extension)
 * @param uri - the file's URI/path (for path-based resolution)
 * @param wsDir - the workspace directory (for path-based resolution)
 * @param attrs - the file's attributes (for attr-based resolution)
 * @param attrKey - the attribute key to check (default: 'type')
 */
export function resolve(
  typeOpts: DocOptsIndex,
  filename: string,
  uri?: string,
  wsDir?: string,
  attrs?: Record<string, any>,
  attrKey: string = 'type',
): string {
  if (!typeOpts || Object.keys(typeOpts).length === 0) {
    return NODE_TYPE_DEFAULT;
  }
  const paths: [string, string][] = [];
  for (const [type, opts] of Object.entries(typeOpts)) {
    // prefix check (highest precedence)
    if (opts.prefix) {
      const prefix: string = opts.prefix;
      const filenameContainsPrefix: boolean = (filename.indexOf(prefix) === 0);
      const placeholderRegex: RegExp = convertPlaceholderToRegex(prefix, 'prefix');
      const filenameContainsPrefixWithPlaceholder: boolean = placeholderRegex.test(filename);
      if (filenameContainsPrefix || filenameContainsPrefixWithPlaceholder) {
        return type;
      }
    }
    // attr check (second precedence) — only reads attrs when this type opts in
    if (attrs && opts.attr) {
      const value: unknown = attrs[attrKey];
      if (value === type) {
        return type;
      }
    }
    // path check (lowest precedence)
    if (uri && opts.path && wsDir) {
      const typeDirPath: string = wsDir.endsWith('/')
        ? wsDir + opts.path.replace(/^\//, '')
        : wsDir + '/' + opts.path.replace(/^\//, '');
      if (uri.indexOf(typeDirPath) === 0) {
        paths.push([type, typeDirPath]);
      }
    }
  }
  // return type with most specific path
  if (paths.length > 0) {
    return paths.reduce((a, b) => a[1].length > b[1].length ? a : b)[0];
  }
  return NODE_TYPE_DEFAULT;
}

/**
 * Resolve a doctype's EFFECTIVE attr schema by additive inheritance up its doctype
 * chain. With a projected `chain` (from `project()`) the walk follows the semtree's
 * registered-doctype ancestry; without one it falls back to the flat one-level rule
 * (root + self). The root type applies to everything, so it is always first. Each
 * doctype's list APPENDS (deduped, root-most first); a `!attr` entry anywhere in the
 * chain EXCLUDES that attr ("override by exclusion").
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
  const norm = (attrs: string[] | string | undefined): string[] =>
    attrs === undefined ? [] : (Array.isArray(attrs) ? attrs : [attrs]);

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
