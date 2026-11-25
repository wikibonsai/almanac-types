import type { DocOptsIndex } from '../types';
import { NODE_TYPE_DEFAULT } from '../const';
import { convertPlaceholderToRegex } from '../gen/placeholder';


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
    // attr check (second precedence): only reads attrs when this type opts in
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
