import type { DocOpts, DocOptsIndex } from '../types';
import { CONST } from '../const';
import { convertPlaceholderToRegex } from '../gen/placeholder';


/**
 * resolve a filename to a type name; precedence: prefix > attr > path (the longest path wins);
 * no doctypes or no match gives CONST.DEFAULT.NODETYPE
 *
 * @param typeOpts - the type options index (not including kinds)
 * @param filename - the filename to resolve (without extension)
 * @param uri      - the file's URI/path (for path-based resolution)
 * @param wsDir    - the workspace folder (for path-based resolution)
 * @param attrs    - the file's attributes (for attr-based resolution)
 * @param attrKey  - the attribute key to check (default: 'type')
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
    return CONST.DEFAULT.NODETYPE;
  }
  const entries: [string, DocOpts][] = Object.entries(typeOpts);
  // prefix check (highest precedence): any doctype's prefix beats every attr or path match
  for (const [type, opts] of entries) {
    if (opts.prefix) {
      const prefix: string = opts.prefix;
      const filenameContainsPrefix: boolean = (filename.indexOf(prefix) === 0);
      const placeholderRegex: RegExp = convertPlaceholderToRegex(prefix, 'prefix');
      const filenameContainsPrefixWithPlaceholder: boolean = placeholderRegex.test(filename);
      if (filenameContainsPrefix || filenameContainsPrefixWithPlaceholder) {
        return type;
      }
    }
  }
  // attr check (second precedence): only reads attrs when this type opts in
  if (attrs) {
    for (const [type, opts] of entries) {
      if (opts.attr && (attrs[attrKey] === type)) {
        return type;
      }
    }
  }
  // path check (lowest precedence)
  const paths: [string, string][] = [];
  for (const [type, opts] of entries) {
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
  return CONST.DEFAULT.NODETYPE;
}
